// Síťová vrstva: veřejné MQTT servery přes WebSocket (HiveMQ a EMQX zároveň – zprávy jdou na oba, duplicity se zahodí).
// (ntfy.sh od prosince 2026 zakazuje odesílání z prohlížeče, proto MQTT.)
// Do zpráv se neposílají žádná jména ani osobní údaje – jen tahy a stav místnosti.
// Historie místnosti = „retained“ zprávy: každý klient má na serveru poslední zprávu každého druhu.

const BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
// Kód místnosti: 12 znaků
export const ROOM_RE = /^[a-z0-9]{12}$/;
// Verze protokolu = verze pravidel (sz2: Schizma s Inkvizicí a imunitou Kardinálů)
const APP = 'sz2';
const SETTLE = 1500; // jak dlouho po přihlášení k odběru sbíráme uloženou historii

export function newRoomId() {
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from(a, (b) => abc[b % 36]).join('');
}

export function clientId() {
  let id = null;
  try { id = sessionStorage.getItem('rc-client'); } catch (e) { /* nic */ }
  if (!id) {
    id = newRoomId().slice(0, 8);
    try { sessionStorage.setItem('rc-client', id); } catch (e) { /* nic */ }
  }
  return id;
}

// ---------- minimální MQTT 3.1.1 (QoS 0) ----------
const enc = new TextEncoder(), dec = new TextDecoder();
const str = (s) => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const packet = (head, body) => {
  const len = [];
  let n = body.length;
  do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; len.push(d); } while (n > 0);
  return new Uint8Array([head, ...len, ...body]);
};

class Link {
  constructor(url, topic, onPublish, onState) {
    this.url = url; this.topic = topic; this.onPublish = onPublish; this.onState = onState;
    this.ws = null; this.ready = false; this.buf = new Uint8Array(0); this.ping = null; this.closed = false;
  }

  open() {
    if (this.closed) return;
    if (this.ws && this.ws.readyState <= 1) return;
    this.ready = false;
    let ws;
    try { ws = new WebSocket(this.url, 'mqtt'); } catch (e) { this.retry(); return; }
    ws.binaryType = 'arraybuffer';
    this.ws = ws;
    ws.onopen = () => {
      const id = 'sz' + newRoomId().slice(0, 10);
      ws.send(packet(0x10, [...str('MQTT'), 4, 0x02, 0, 30, ...str(id)]));
    };
    ws.onmessage = (e) => this.feed(new Uint8Array(e.data));
    ws.onclose = () => {
      clearInterval(this.ping);
      if (this.ws !== ws) return;
      this.ready = false; this.onState();
      this.retry();
    };
    ws.onerror = () => { try { ws.close(); } catch (e) { /* nic */ } };
  }

  retry() {
    if (this.closed || this.retrying) return;
    this.retrying = true;
    setTimeout(() => { this.retrying = false; this.open(); }, 3000);
  }

  feed(chunk) {
    const b = new Uint8Array(this.buf.length + chunk.length);
    b.set(this.buf); b.set(chunk, this.buf.length);
    let i = 0;
    while (i < b.length) {
      let len = 0, mul = 1, j = i + 1, ok = false;
      while (j < b.length && j < i + 5) { const d = b[j++]; len += (d & 127) * mul; mul *= 128; if (!(d & 128)) { ok = true; break; } }
      if (!ok || j + len > b.length) break;
      this.packet(b[i], b.subarray(j, j + len));
      i = j + len;
    }
    this.buf = b.slice(i);
  }

  packet(head, body) {
    const type = head >> 4;
    if (type === 2) { // CONNACK
      if (body[1] !== 0) { try { this.ws.close(); } catch (e) { /* nic */ } return; }
      this.ws.send(packet(0x82, [0, 1, ...str(this.topic + '#'), 0]));
      clearInterval(this.ping);
      this.ping = setInterval(() => { try { this.ws.send(new Uint8Array([0xc0, 0])); } catch (e) { /* nic */ } }, 20000);
    } else if (type === 9) { // SUBACK
      this.ready = true; this.onState(true);
    } else if (type === 3) { // PUBLISH
      const tl = (body[0] << 8) | body[1];
      const qos = (head >> 1) & 3;
      const start = 2 + tl + (qos ? 2 : 0);
      this.onPublish(dec.decode(body.subarray(start)));
    }
  }

  publish(subtopic, text, retain) {
    if (!this.ready) return false;
    try { this.ws.send(packet(0x30 | (retain ? 1 : 0), [...str(this.topic + subtopic), ...enc.encode(text)])); return true; } catch (e) { return false; }
  }

  close() {
    this.closed = true; clearInterval(this.ping);
    if (this.ws) { try { this.ws.send(new Uint8Array([0xe0, 0])); this.ws.close(); } catch (e) { /* nic */ } }
  }
}

export class Channel {
  constructor(room, { onMessage, onStatus }) {
    this.topic = 'schizma-sachy/' + room + '/';
    this.onMessage = onMessage;
    this.onStatus = onStatus || (() => {});
    this.seen = new Set();
    this.queue = [];
    this.closed = false;
    this.status = 'idle';
    this.unsent = 0;
    this.pending = null; // historie sbíraná po přihlášení k odběru
    this.seq = 0;
    this.links = BROKERS.map((u) => new Link(u, this.topic, (t) => this.incoming(t), (sub) => this.linkState(sub)));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && !this.closed) this.catchUp();
    });
    window.addEventListener('online', () => this.catchUp());
  }

  setStatus(s) { this.status = s; this.onStatus(s, this.unsent); }

  connect() {
    this.setStatus('connecting');
    for (const l of this.links) l.open();
    // když se nepřipojí žádný server, ohlásíme výpadek (spojování dál běží na pozadí)
    setTimeout(() => { if (!this.closed && !this.links.some((l) => l.ready)) this.setStatus('offline'); }, 10000);
  }

  catchUp() {
    if (this.closed) return;
    for (const l of this.links) l.open();
  }

  // Server se (znovu) přihlásil k odběru: chvíli sbíráme uloženou historii, pak ji předáme seřazenou
  linkState(subscribed) {
    if (this.closed) return;
    if (subscribed) {
      if (!this.pending) {
        this.pending = [];
        setTimeout(() => this.settle(), SETTLE);
      }
      this.flush();
    } else if (!this.links.some((l) => l.ready)) {
      this.setStatus('reconnecting');
    }
  }

  settle() {
    const batch = this.pending || [];
    this.pending = null;
    batch.sort((a, b) => (a.ts || 0) - (b.ts || 0));
    for (const d of batch) this.deliver(d, true);
    if (this.status !== 'online') this.setStatus('online');
    try { this.onMessage({ k: '_synced' }, true); } catch (e) { console.error(e); }
  }

  incoming(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { return; }
    if (!data || typeof data !== 'object' || typeof data.k !== 'string') return;
    const mid = typeof data.mid === 'string' ? data.mid : null;
    if (!mid || this.seen.has(mid)) return;
    this.seen.add(mid);
    if (this.pending) this.pending.push(data); else this.deliver(data, false);
  }

  deliver(data, fromHistory) {
    if (data.app !== APP) {
      // zpráva z jiné verze hry (stará pravidla nebo neobnovená stránka soupeře)
      if (typeof data.app === 'string' && /^(rc|sz)\d+$/.test(data.app)) {
        try { this.onMessage({ k: '_version', app: data.app }, fromHistory); } catch (e) { /* nic */ }
      }
      return;
    }
    try { this.onMessage(data, fromHistory); } catch (e) { console.error('Chyba při zpracování zprávy', e); }
  }

  // Odešle zprávu (fronta, odešle se, jakmile je připojen aspoň jeden server). Promise se splní po odeslání.
  send(obj) {
    const ts = Number.isFinite(obj.ts) ? obj.ts : Date.now(); // čas zprávy chatu musí zůstat stejný, podle něj se pozná vlastní ozvěna
    const mid = (obj.id || 'x') + '-' + ts.toString(36) + '-' + (this.seq++).toString(36);
    const body = JSON.stringify({ app: APP, ...obj, mid, ts });
    // každý klient má na serveru uloženou poslední zprávu každého druhu; chat každou zvlášť
    const sub = `${obj.id || 'x'}/${obj.k}${obj.k === 'chat' ? '/' + ts.toString(36) : ''}`;
    return new Promise((resolve) => {
      this.queue.push({ sub, body, resolve });
      this.unsent = this.queue.length;
      this.onStatus(this.status, this.unsent);
      this.flush();
    });
  }

  flush() {
    while (this.queue.length && !this.closed) {
      const item = this.queue[0];
      let sent = false;
      for (const l of this.links) if (l.publish(item.sub, item.body, true)) sent = true;
      if (!sent) break;
      this.queue.shift();
      item.resolve(true);
    }
    this.unsent = this.queue.length;
    this.onStatus(this.status, this.unsent);
  }

  close() {
    this.closed = true;
    for (const l of this.links) l.close();
  }
}
