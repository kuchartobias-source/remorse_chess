// Síťová vrstva: veřejné MQTT servery přes WebSocket (HiveMQ a EMQX zároveň – zprávy jdou na oba, duplicity se zahodí).
// (ntfy.sh od prosince 2026 zakazuje odesílání z prohlížeče, proto MQTT.)
// Do zpráv se neposílají žádná jména ani osobní údaje – jen tahy a stav místnosti.
// Historie místnosti = „retained“ zprávy: každý klient má na serveru poslední zprávu každého druhu.
// Nesmí na ní stát nic, co může říct soupeř sám: EMQX zprávy (prosinec 2026) neukládá a HiveMQ se občas připojuje
// i pět vteřin. Kdo je ve hře, proto odpoví příchozímu celým stavem partie i s výsledkem (hereAmI v app.js).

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
  constructor(url, topic, onPublish, onState, will = null) {
    this.url = url; this.topic = topic; this.onPublish = onPublish; this.onState = onState;
    this.will = will; // poslední vůle { sub, body }: rozešle ji server, když spojení spadne nebo hráč zavře stránku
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
      const id = 'sz' + newRoomId().slice(0, 10), w = this.will && this.will();
      // 90 s bez zprávy server snese: stránce na pozadí prohlížeč pouští časovače (a tedy ohlášení níž) jen jednou za minutu
      ws.send(packet(0x10, [...str('MQTT'), 4, w ? 0x06 : 0x02, 0, 90, ...str(id), ...(w ? [...str(this.topic + w.sub), ...str(w.body)] : [])]));
    };
    ws.onmessage = (e) => this.feed(new Uint8Array(e.data));
    ws.onclose = () => {
      clearInterval(this.ping);
      if (this.ws !== ws) return;
      const was = this.ready;
      this.ready = false; this.onState(false, was);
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
      this.onPublish(dec.decode(body.subarray(start)), !!(head & 1)); // příznak RETAIN: uložená zpráva, ne živá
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
  constructor(room, { onMessage, onStatus, id = null, links = null }) {
    this.topic = 'schizma-sachy/' + room + '/';
    this.onMessage = onMessage;
    this.onStatus = onStatus || (() => {});
    this.seen = new Set();
    this.queue = [];
    this.closed = false;
    this.status = 'idle';
    this.unsent = 0;
    this.pending = null; // historie sbíraná po přihlášení k odběru
    this.settled = false; // první historie už je předaná
    this.subAt = 0; // kdy se naposledy přihlásil některý server
    this.seq = 0;
    const will = id ? () => ({ sub: id + '/gone', body: JSON.stringify({ app: APP, k: 'gone', id, mid: id + '-g' + newRoomId().slice(0, 6) }) }) : null;
    this.links = links ? links(this) : BROKERS.map((u) => new Link(u, this.topic, (t, stored) => this.incoming(t, stored), (sub, was) => this.linkState(sub, was), will));
    this.life = new AbortController(); const till = { signal: this.life.signal };
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && !this.closed) this.catchUp();
    }, till);
    window.addEventListener('online', () => this.catchUp(), till);
    // odchod ze stránky: spojení se zavře hned, aby server poslední vůli rozeslal bez čekání (při návratu se otevře znovu)
    window.addEventListener('pagehide', () => { for (const l of this.links) if (l.ws) l.ws.close(); }, till);
  }

  // Hráč odešel od desky, ale stránka zůstala: spojení se zavře stejně jako při odchodu ze stránky (bez rozloučení, takže server rozešle poslední vůli)
  leave() {
    this.closed = true; this.life.abort(); this.onMessage = this.onStatus = () => {};
    for (const l of this.links) { l.closed = true; clearInterval(l.ping); if (l.ws) l.ws.close(); }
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
  linkState(subscribed, was) {
    if (this.closed) return;
    if (subscribed) {
      this.subAt = Date.now();
      this.joined = true;
      this.gather(SETTLE);
      this.flush();
    } else if (!this.links.some((l) => l.ready)) {
      this.setStatus('reconnecting');
    } else if (was) {
      // spadlo jen jedno spojení, jeho server mě ale soupeři ohlásil jako ztraceného: chvíli nato se ozvu druhým
      setTimeout(() => { if (!this.closed) this.onMessage({ k: '_alive' }, true); }, 1500);
    }
  }

  gather(ms) { if (!this.pending) { this.pending = []; setTimeout(() => this.settle(), ms); } }

  settle() {
    const batch = this.pending || [], first = !this.settled, joined = this.joined;
    this.pending = null; this.settled = true; this.joined = false;
    batch.sort((a, b) => (a.data.ts || 0) - (b.data.ts || 0));
    for (const { data, stored } of batch) this.deliver(data, first || stored);
    if (this.status !== 'online') this.setStatus('online');
    // all = odpověděly všechny servery, joined = od minula některý přibyl
    try { this.onMessage({ k: '_synced', all: this.links.every((l) => l.ready), joined }, true); } catch (e) { console.error(e); }
  }

  incoming(text, stored = false) {
    let data;
    try { data = JSON.parse(text); } catch (e) { return; }
    if (!data || typeof data !== 'object' || typeof data.k !== 'string') return;
    const mid = typeof data.mid === 'string' ? data.mid : null;
    if (!mid || this.seen.has(mid)) return;
    this.seen.add(mid);
    if (stored && Date.now() - this.subAt < 10000) this.gather(400); else stored = false; // opozdilá část historie; příznak platí jen chvíli po přihlášení
    if (this.pending) this.pending.push({ data, stored }); else this.deliver(data, false);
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
      this.queue.push({ sub, body, resolve, own: obj.k !== 'hi' && obj.k !== 'here' }); // hlášení o přítomnosti se mezi neodeslané nepočítá
      this.count();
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
    this.count();
  }

  count() {
    this.unsent = this.queue.filter((x) => x.own).length;
    this.onStatus(this.status, this.unsent);
  }

  close() {
    this.closed = true;
    for (const l of this.links) l.close();
  }
}

// ---------- náhodný soupeř ----------
// Kdo hledá, hlásí se ve společném kanálu; tyhle zprávy server neukládá, takže po nikom nezůstane stopa.
// Z dvojice nabízí vždy ten s nižším číslem: nabídka (místnost a barva) → přijetí → potvrzení. Do hry se odchází až
// po potvrzení a každé čekání má svůj čas, po kterém se hledá dál. Stáří ohlášení se měří podle vlastních hodin.
const POOL = 'schizma-sachy/nahodny-' + APP + (/^(localhost|127\.|\[::1\])/.test(location.hostname) ? '-zkouska' : '') + '/';
// beat = jak často se hlásím, again = po jaké době opakovat přijetí, na které nepřišlo potvrzení, wait = nejdelší čekání na odpověď,
// fresh = jak starému ohlášení ještě věřit, snub = jak dlouho vynechat toho, kdo neodpověděl
const TIMES = { beat: 2500, again: 600, wait: 4000, fresh: 9000, snub: 6000 };

export class Matchmaker {
  // onMatch({ room, color }) se zavolá jednou; onStatus('connecting' | 'online' | 'offline')
  constructor({ onMatch, onStatus = () => {}, links = null, times = TIMES }) {
    this.id = newRoomId(); this.T = times;
    this.onMatch = onMatch; this.onStatus = onStatus;
    this.state = 'seek'; // seek → offer (nabízím) nebo answer (přijal jsem nabídku) → done
    this.peers = new Map(); this.snub = new Map(); this.seen = new Set();
    this.peer = this.room = this.color = null; this.until = 0; this.seq = 0; this.said = 0; this.closed = false;
    this.links = links ? links(this) : BROKERS.map((u) => new Link(u, POOL, (t) => this.incoming(t), () => this.linkState()));
    this.wake = () => { if (document.visibilityState === 'visible') this.reopen(); };
    this.leave = () => { if (this.state !== 'done') this.say('bye'); }; // zavřená stránka nemá zdržovat ostatní
  }

  start() {
    this.onStatus('connecting');
    this.reopen();
    this.timer = setInterval(() => this.beat(), this.T.beat);
    this.late = setTimeout(() => { if (!this.closed && !this.links.some((l) => l.ready)) this.onStatus('offline'); }, 10000);
    document.addEventListener('visibilitychange', this.wake);
    window.addEventListener('online', this.wake);
    window.addEventListener('pagehide', this.leave);
  }

  stop() {
    if (this.closed) return;
    this.leave();
    this.closed = true;
    clearInterval(this.timer); clearTimeout(this.late); clearTimeout(this.waiting); clearInterval(this.again);
    document.removeEventListener('visibilitychange', this.wake);
    window.removeEventListener('online', this.wake);
    window.removeEventListener('pagehide', this.leave);
    for (const l of this.links) l.close();
  }

  reopen() { if (!this.closed) for (const l of this.links) l.open(); }

  linkState() {
    if (this.closed) return;
    const on = this.links.some((l) => l.ready);
    this.onStatus(on ? 'online' : 'connecting');
    if (on) this.beat();
  }

  say(k, to = null, more = {}) {
    if (k === 'seek') this.said = Date.now();
    const body = JSON.stringify({ app: APP, k, id: this.id, ...(to ? { to } : {}), ...more, mid: this.id + '-' + (this.seq++).toString(36) });
    for (const l of this.links) l.publish(k, body, false);
  }

  beat() {
    if (this.closed || this.state === 'done') return;
    this.expire();
    const now = Date.now();
    for (const m of [this.peers, this.snub]) for (const [id, t] of m) if (now - t > 30000) m.delete(id);
    if (this.state !== 'seek') return;
    this.say('seek');
    this.offer();
  }

  // čekání, kterému vypršel čas (kontroluje se i při každé zprávě: časovače stránky na pozadí se opožďují)
  expire() {
    if (this.until && Date.now() >= this.until) { this.snub.set(this.peer, Date.now()); this.free(); }
  }

  engage(state, peer, room, color) {
    Object.assign(this, { state, peer, room, color, until: Date.now() + this.T.wait });
    clearTimeout(this.waiting);
    this.waiting = setTimeout(() => { if (!this.closed) { this.expire(); this.offer(); } }, this.T.wait + 30);
  }

  free() {
    clearTimeout(this.waiting); clearInterval(this.again);
    Object.assign(this, { state: 'seek', peer: null, room: null, color: null, until: 0 });
  }

  offer() {
    if (this.closed || this.state !== 'seek') return;
    const now = Date.now(), who = [...this.peers].filter(([id, t]) => id > this.id && now - t < this.T.fresh && now - (this.snub.get(id) || 0) > this.T.snub).map(([id]) => id);
    if (!who.length) return;
    const to = who[Math.floor(Math.random() * who.length)], c = Math.random() < 0.5 ? 'w' : 'b';
    this.engage('offer', to, newRoomId(), c);
    this.say('offer', to, { room: this.room, c: c === 'w' ? 'b' : 'w' });
  }

  done() {
    clearTimeout(this.waiting); clearInterval(this.again); clearInterval(this.timer);
    this.state = 'done'; this.until = 0;
    this.onMatch({ room: this.room, color: this.color });
  }

  incoming(text) {
    if (this.closed) return;
    let m;
    try { m = JSON.parse(text); } catch (e) { return; }
    if (!m || typeof m !== 'object' || m.app !== APP || !ROOM_RE.test(m.id) || m.id === this.id || typeof m.mid !== 'string' || this.seen.has(m.mid)) return;
    if (this.seen.size > 5000) this.seen.clear(); // hledat se dá i hodiny
    this.seen.add(m.mid);
    this.expire();
    const { k, id } = m, busy = () => this.say('busy', id, { room: m.room });
    if (k === 'bye') {
      this.peers.delete(id);
      if (this.peer === id && this.state !== 'done') { this.free(); this.offer(); }
      return;
    }
    if (k === 'seek') {
      this.peers.set(id, Date.now());
      if (this.state !== 'seek') return;
      if (id > this.id) this.offer(); else if (Date.now() - this.said > this.T.beat * 0.3) this.say('seek'); // ať o mně nabízející ví hned
      return;
    }
    if (m.to !== this.id || !ROOM_RE.test(m.room)) return;
    const same = this.peer === id && this.room === m.room;
    if (k === 'offer') {
      if (this.state !== 'seek' || (m.c !== 'w' && m.c !== 'b')) { busy(); return; }
      this.engage('answer', id, m.room, m.c);
      this.say('accept', id, { room: m.room });
      clearInterval(this.again);
      this.again = setInterval(() => this.say('accept', id, { room: m.room }), this.T.again);
    } else if (k === 'accept') {
      if (!same || (this.state !== 'offer' && this.state !== 'done')) { busy(); return; }
      this.say('confirm', id, { room: m.room });
      if (this.state === 'offer') this.done();
    } else if (k === 'confirm') {
      if (same && this.state === 'answer') this.done();
    } else if (k === 'busy') {
      if (same && (this.state === 'offer' || this.state === 'answer')) { this.snub.set(id, Date.now()); this.free(); this.offer(); }
    }
  }
}
