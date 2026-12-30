// Zvukové efekty Schizmatu – vše syntetizováno přes WebAudio (žádné nahrávky).

let ctx = null;
let master = null;
let noiseBuf = null; // bílý šum
let paperBuf = null; // praskání papíru
let hall = null; // ozvěna kamenné místnosti za dveřmi; dokud je zapnutá, jde do ní každý zvuk
let offline = false; // render() počítá zvuk do paměti
let waking = 0; // do kdy se čeká, až se zvuk po prvním doteku rozběhne
let muted = false;
try { muted = localStorage.getItem('sz-sound') === 'off'; } catch (e) { /* nic */ }

export const isMuted = () => muted;
export const audioState = () => (ctx ? ctx.state : 'none');
// Sdílený AudioContext pro hudbu (běžet smí až po gestu uživatele, viz unlock())
export const getCtx = () => ctx;

export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('sz-sound', m ? 'off' : 'on'); } catch (e) { /* nic */ }
  if (master) master.gain.value = m ? 0 : 0.85;
  if (!m) unlock();
}

function build(c) {
  ctx = c;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 14;
  comp.ratio.value = 4;
  comp.attack.value = 0.003;
  comp.release.value = 0.25;
  master = ctx.createGain();
  master.gain.value = muted && !offline ? 0 : 0.85;
  master.connect(comp);
  comp.connect(ctx.destination);
  const rate = ctx.sampleRate, n = rate * 2;
  noiseBuf = ctx.createBuffer(1, n, rate);
  paperBuf = ctx.createBuffer(1, n, rate);
  const d = noiseBuf.getChannelData(0), p = paperBuf.getChannelData(0);
  const fast = Math.exp(-1 / (0.0011 * rate)), slow = Math.exp(-1 / (0.012 * rate));
  let snap = 0, rub = 0; // papír: ostrá prasknutí a delší zašustění
  for (let i = 0; i < n; i++) {
    d[i] = Math.random() * 2 - 1;
    const r = Math.random();
    if (r < 320 / rate) snap += 1.4 * Math.random() ** 3;
    else if (r > 1 - 30 / rate) rub += 0.5 * Math.random() ** 2;
    snap *= fast; rub *= slow;
    p[i] = d[i] * (0.05 + snap + rub);
  }
}

// Chystá se už při načtení stránky: založit zvuk trvá desítky ms a o ty by se první klepnutí opozdilo
export function prepare() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!ctx && AC) build(new AC({ latencyHint: 'interactive' }));
}

// Volat při každém stisku – prohlížeče dovolí zvuk až po gestu uživatele. Kdo má zvuky vypnuté a nehraje mu hudba (forMusic),
// tomu se zvuk nezakládá vůbec: první klepnutí by se tím jen zdrželo.
export function unlock(forMusic = false) {
  if (!ctx && muted && !forMusic) return;
  prepare();
  if (!ctx || ctx.state === 'running' || ctx.state === 'closed') return;
  const ua = navigator.userActivation;
  if (!ua || ua.isActive) waking = performance.now() + 500; // co se spustí teď, zazní hned, jak se zvuk rozběhne
  const p = ctx.resume();
  if (p && p.catch) p.catch(() => {});
}

// Myší se věc stane hned při stisku, aby zvuk nečekal na puštění tlačítka; prstem až klepnutím (dotek může být začátek
// posouvání stránky) a klávesou nebo ze skriptu přes click.
export function tap(el, run) {
  let mouse = false;
  el.addEventListener('pointerdown', (e) => { mouse = e.pointerType === 'mouse'; if (mouse && e.button === 0) { unlock(); run(e); } });
  el.addEventListener('click', (e) => { if (!(e.detail && mouse)) { unlock(); run(e); } });
}

const ok = (force) => ctx && master && (offline || (!muted && (ctx.state === 'running' || performance.now() < waking) && (force || !document.hidden)));
const rnd = (a, b) => a + Math.random() * (b - a);

// Reproduktory mají zpoždění kolem 40 ms, sluchátka bez drátu i 200 ms. Zvuk, který má zaznít až za chvíli
// (dopad figurky, vzplanutí), se proto pustí o tolik dřív a sedí na obraz. O kolik, určí první tón každého efektu.
let ahead = null;
const lag = () => (offline ? 0 : Math.min(0.3, (ctx.baseLatency || 0) + (ctx.outputLatency || 0)));
function T(delay = 0) {
  if (ahead === null) ahead = Math.min(delay, lag());
  return ctx.currentTime + Math.max(0, delay - ahead);
}

function env(g, t0, peak, attack, dur) {
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + dur);
}
function out(g) {
  g.connect(master);
  if (hall) g.connect(hall);
}

function tone({ type = 'sine', f, f2, delay = 0, dur = 0.3, gain = 0.3, attack = 0.005, lp, detune = 0 }) {
  const t0 = T(delay);
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + attack + dur);
  o.detune.value = detune;
  const g = ctx.createGain();
  env(g, t0, gain, attack, dur);
  let node = o;
  if (lp) {
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = lp;
    o.connect(flt);
    node = flt;
  }
  node.connect(g);
  out(g);
  o.start(t0);
  o.stop(t0 + attack + dur + 0.05);
}

function noise({ delay = 0, dur = 0.2, gain = 0.3, attack = 0.005, type = 'bandpass', f = 1000, f2, q = 1 }) {
  const t0 = T(delay);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const flt = ctx.createBiquadFilter();
  flt.type = type;
  flt.frequency.setValueAtTime(f, t0);
  if (f2) flt.frequency.exponentialRampToValueAtTime(f2, t0 + attack + dur);
  flt.Q.value = q;
  const g = ctx.createGain();
  env(g, t0, gain, attack, dur);
  src.connect(flt);
  flt.connect(g);
  out(g);
  src.start(t0, Math.random() * 1.5);
  src.stop(t0 + attack + dur + 0.05);
}

// Průběh parametru po úsečkách: [[čas, hodnota], …]
const curve = (param, t0, pts, k = 1) => pts.forEach(([at, v], i) => (i ? param.linearRampToValueAtTime(v * k, t0 + at) : param.setValueAtTime(v * k, t0 + at)));

// Papír a pergamen: praskavý šum, který zesílí a zeslábne podle pohybu listu
function paper({ delay = 0, shape, f = 2600, f2 = f, q = 0.55, gain = 0.4 }) {
  const t0 = T(delay), end = shape[shape.length - 1][0];
  const src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = paperBuf; src.loop = true;
  flt.type = 'bandpass'; flt.Q.value = q;
  curve(flt.frequency, t0, [[0, f], [end * 0.45, f2], [end, f]]);
  curve(g.gain, t0, shape, gain);
  src.connect(flt); flt.connect(g); out(g);
  src.start(t0, Math.random() * 1.9);
  src.stop(t0 + end + 0.03);
}

// Vrzání: dřevo a kov po sobě klouzají trhaně a rozeznívají desku. Každý „vzdech“ [začátek, délka, trhnutí za vteřinu na
// začátku, uprostřed a na konci, síla] má vlastní oblouk a trhnutí jsou nepravidelná, jinak by to znělo jako motorek.
function creak({ delay = 0, sighs, bands, gain = 0.2 }) {
  const t0 = T(delay), g = ctx.createGain(), low = ctx.createBiquadFilter(), end = Math.max(...sighs.map(([at, dur]) => at + dur));
  const o = ctx.createOscillator(), rub = ctx.createBufferSource(), rg = ctx.createGain();
  o.type = 'sawtooth'; rub.buffer = noiseBuf; rub.loop = true; rg.gain.value = 0.16;
  low.type = 'highpass'; low.frequency.value = 170;
  g.gain.setValueAtTime(0, t0);
  for (const [at, dur, r0, r1, r2, v] of sighs) {
    const n = Math.max(6, Math.round(dur * 90)), t = t0 + at;
    let skip = 0;
    for (let i = 0; i <= n; i++) {
      const x = i / n, base = x < 0.5 ? r0 + (r1 - r0) * x * 2 : r1 + (r2 - r1) * (x - 0.5) * 2;
      if (Math.random() < 0.12) skip = 2; // zadrhnutí
      o.frequency.setValueAtTime(base * (skip-- > 0 ? 0.45 : rnd(0.86, 1.16)), t + dur * x);
      if (i && i < n) g.gain.linearRampToValueAtTime(gain * v * Math.sin(Math.PI * Math.min(1, x * 1.25 + 0.08)) ** 0.6 * rnd(0.55, 1) || 0, t + dur * x);
    }
    g.gain.linearRampToValueAtTime(0, t + dur);
  }
  for (const [f, q, a] of bands) {
    const flt = ctx.createBiquadFilter(), k = ctx.createGain();
    flt.type = 'bandpass'; flt.Q.value = q; k.gain.value = a;
    flt.frequency.setValueAtTime(f, t0);
    flt.frequency.linearRampToValueAtTime(f * 1.14, t0 + end * 0.6);
    flt.frequency.linearRampToValueAtTime(f * 0.94, t0 + end);
    o.connect(flt); rg.connect(flt); flt.connect(k); k.connect(low);
  }
  rub.connect(rg); low.connect(g);
  out(g);
  o.start(t0); o.stop(t0 + end + 0.03);
  rub.start(t0, Math.random()); rub.stop(t0 + end + 0.03);
}

// Zvon: neharmonické alikvoty s exponenciálním doznějím
function bell(f, { delay = 0, dur = 2, gain = 0.3 } = {}) {
  const parts = [[1, 1], [2.0, 0.55], [2.76, 0.42], [4.07, 0.26], [5.43, 0.16], [0.5, 0.35]];
  for (const [r, a] of parts) tone({ f: f * r, delay, dur: dur / Math.sqrt(Math.max(r, 0.6)), gain: gain * a, attack: 0.004 });
}

// Akord (varhany / sbor): dvojice lehce rozladěných oscilátorů na tón
function chord(freqs, { delay = 0, dur = 2, gain = 0.1, attack = 0.15, type = 'sawtooth', lp = 1400 } = {}) {
  for (const f of freqs) {
    tone({ type, f, delay, dur, gain, attack, lp, detune: -7 });
    tone({ type, f, delay, dur, gain, attack, lp, detune: 7 });
  }
}

// Sbor na „á“: každý hlas zpívají dva zpěváci, kteří se o kousek rozcházejí v ladění i v rozechvění; barvu samohlásky dělají čtyři formanty
const VOWEL = [[820, 6, 1], [1220, 8, 0.62], [2850, 10, 0.3], [3900, 11, 0.14]];
function choir(notes, bus, { delay = 0, attack = 0.32, hold = 0.7, fade = 1.7, gain = 0.1 } = {}) {
  const t0 = T(delay), end = t0 + attack + hold + fade, mix = ctx.createGain(), body = ctx.createBiquadFilter(), thin = ctx.createGain();
  mix.gain.setValueAtTime(0.0001, t0);
  mix.gain.linearRampToValueAtTime(gain, t0 + attack);
  mix.gain.setValueAtTime(gain, t0 + attack + hold);
  mix.gain.exponentialRampToValueAtTime(0.0001, end);
  const into = ctx.createGain();
  body.type = 'lowpass'; body.frequency.value = 760; thin.gain.value = 0.34; into.connect(body); body.connect(thin); thin.connect(mix); // základ hlasu, aby nezněl jen nosem
  for (const [f, q, a] of VOWEL) {
    const b = ctx.createBiquadFilter(), g = ctx.createGain();
    b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = a * 2.2;
    into.connect(b); b.connect(g); g.connect(mix);
  }
  for (const [rate, side] of [[4.9, -1], [5.6, 1]]) {
    const lfo = ctx.createOscillator(), deep = ctx.createGain();
    lfo.frequency.value = rate;
    deep.gain.setValueAtTime(1.5, t0); deep.gain.linearRampToValueAtTime(11, t0 + attack + 0.5); // chvění přijde až v drženém tónu
    lfo.connect(deep); lfo.start(t0); lfo.stop(end);
    for (const [k, f] of notes.entries()) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = side * (6 + (k % 3) * 2); deep.connect(o.detune);
      g.gain.value = 1 / notes.length; o.connect(g); g.connect(into);
      o.start(t0 + (k * 0.031 + (side > 0 ? 0.02 : 0)) % 0.09); o.stop(end); // nikdo nenasadí úplně přesně
    }
  }
  mix.connect(bus);
}
// Struna harfy
function pluck(f, delay, gain = 0.1) {
  tone({ type: 'triangle', f, delay, dur: 1.5, gain, attack: 0.003, lp: 4600 });
  tone({ f: f * 2, delay, dur: 0.6, gain: gain * 0.4, attack: 0.002 });
  tone({ f: f * 3.01, delay, dur: 0.22, gain: gain * 0.16, attack: 0.002 });
}
let glory = null; // sbor, který právě zní

function knock(delay = 0, pitch = 1, gain = 0.5) {
  tone({ type: 'triangle', f: 230 * pitch, f2: 95 * pitch, delay, dur: 0.07, gain, attack: 0.002 });
  noise({ delay, dur: 0.025, gain: gain * 0.5, f: 1900 * pitch, q: 2.5, attack: 0.001 });
}

// Těžká deska dosedne: rána dřeva a závan vzduchu (střední tóny kvůli malým reproduktorům, které hluboké nezahrají)
function thud(delay, gain = 0.4, pitch = 1) {
  tone({ f: 118 * pitch, f2: 52 * pitch, delay, dur: 0.2, gain: gain * 0.8, attack: 0.003 });
  tone({ type: 'triangle', f: 330 * pitch, f2: 170 * pitch, delay, dur: 0.1, gain: gain * 0.7, attack: 0.002 });
  noise({ delay, dur: 0.1, gain: gain * 0.9, type: 'lowpass', f: 900 * pitch, f2: 240, attack: 0.002 });
}
// Kov o kov: klika, západka, klíč v zámku
function clack(delay, gain = 0.2, pitch = 1) {
  for (const [f, a, d] of [[1480, 1, 0.05], [2310, 0.7, 0.035], [3720, 0.45, 0.022]]) tone({ type: 'triangle', f: f * pitch, delay, dur: d, gain: gain * a, attack: 0.001 });
  noise({ delay, dur: 0.018, gain: gain * 1.3, type: 'highpass', f: 2400, q: 0.7, attack: 0.001 });
}

export const sfx = {
  // ---------- ovládání ----------
  // stisk tlačítka: dřevěná západka; velká tlačítka znějí hlouběji
  press(pitch = 1) {
    if (!ok()) return;
    const p = pitch * rnd(0.96, 1.04);
    noise({ dur: 0.014, gain: 0.34, f: 3200 * p, q: 1, attack: 0.001 });
    tone({ type: 'triangle', f: 640 * p, f2: 430 * p, dur: 0.05, gain: 0.26, attack: 0.001 });
    tone({ f: 215 * p, f2: 150 * p, dur: 0.06, gain: 0.2, attack: 0.002 });
  },
  // posuvník přeskočil o zub
  notch(step = 0) {
    if (!ok()) return;
    noise({ dur: 0.012, gain: 0.22, f: 4200, q: 1.4, attack: 0.001 });
    tone({ type: 'triangle', f: 760 * 1.12 ** step, dur: 0.045, gain: 0.19, attack: 0.001 });
  },
  // Kodex a jiné svitky: pergamen se rozvine nebo sroluje a válečky ťuknou (časy podle animací v scroll.css)
  scroll(open = true, calm = false) {
    if (!ok()) return;
    if (calm) { paper({ shape: [[0, 0.8], [0.05, 1], [0.24, 0]], f2: 3400, gain: 0.3 }); knock(0.17, 1.5, 0.22); return; }
    if (open) {
      knock(0, 1.3, 0.25);
      paper({ delay: 0.02, shape: [[0, 0.25], [0.2, 0.4], [0.4, 1], [0.58, 0.6], [0.88, 0]], f: 1700, f2: 3700, gain: 0.27 });
      knock(0.82, 1.5, 0.25); knock(0.9, 1.32, 0.17);
    } else {
      paper({ shape: [[0, 0.5], [0.16, 0.75], [0.34, 1], [0.45, 0]], f: 1900, f2: 3300, gain: 0.27 });
      knock(0.4, 1.4, 0.32); knock(0.47, 1.2, 0.2);
    }
  },
  // Kronika: desky zavržou, listy zašustí a kniha dosedne na stůl
  book(open = true, calm = false) {
    if (!ok()) return;
    if (calm) { paper({ shape: [[0, 0.7], [0.06, 1], [0.2, 0]], f: 1500, gain: 0.26 }); thud(0.12, 0.2); return; }
    if (open) {
      thud(0, 0.14, 1.4);
      creak({ delay: 0.34, sighs: [[0, 0.2, 40, 90, 70, 0.8], [0.24, 0.22, 60, 120, 60, 1]], bands: [[430, 7, 1], [890, 9, 0.8], [1500, 10, 0.5]], gain: 0.3 });
      paper({ delay: 0.5, shape: [[0, 0], [0.14, 0.8], [0.32, 1], [0.6, 0]], f: 1300, f2: 2600, gain: 0.24 });
      thud(1.05, 0.27);
    } else {
      paper({ shape: [[0, 0.5], [0.2, 0.9], [0.42, 1], [0.54, 0]], f: 1400, f2: 2800, gain: 0.23 });
      thud(0.52, 0.36, 0.92);
    }
  },
  // otočení listu
  page() {
    if (!ok()) return;
    paper({ shape: [[0, 0.6], [0.08, 0.8], [0.3, 1], [0.44, 0.35], [0.62, 0]], f: 1600, f2: 4300, gain: 0.24 });
    noise({ delay: 0.46, dur: 0.07, gain: 0.16, type: 'lowpass', f: 1300, f2: 400, attack: 0.004 });
  },
  // svíčka: sfouknutí a škrtnutí
  snuff() {
    if (!ok()) return;
    noise({ dur: 0.13, gain: 1.1, f: 1500, f2: 420, q: 0.7, attack: 0.002 });
    noise({ dur: 0.55, gain: 0.08, type: 'highpass', f: 5200, f2: 3000, q: 0.5, attack: 0.004 });
  },
  kindle() {
    if (!ok()) return;
    noise({ dur: 0.08, gain: 0.32, type: 'highpass', f: 2600, f2: 5400, q: 0.7, attack: 0.002 });
    noise({ delay: 0.05, dur: 0.36, gain: 0.5, f: 380, f2: 1050, q: 0.8, attack: 0.03 });
    for (let i = 0; i < 5; i++) noise({ delay: rnd(0.08, 0.4), dur: 0.01, gain: rnd(0.06, 0.14), type: 'highpass', f: 2600, q: 0.7, attack: 0.001 });
  },
  // ---------- dveře a místnost za nimi (js/door.js) ----------
  // zamčeno: klika cvakne, dveře třikrát narazí na závoru a klika se vrátí (časy podle animace v door.css)
  rattle() {
    if (!ok()) return;
    clack(0, 0.26, 0.8);
    [[0.12, 0.3], [0.27, 0.36], [0.43, 0.22]].forEach(([d, g]) => {
      thud(d, g, 1.25);
      for (let i = 0; i < 4; i++) clack(d + 0.012 + i * rnd(0.018, 0.03), g * rnd(0.35, 0.6), rnd(0.55, 1));
    });
    clack(0.66, 0.18, 0.95);
  },
  // odemčení: klíč zajede do zámku, dvakrát se otočí a závora odskočí
  bolt() {
    if (!ok()) return;
    clack(0, 0.24, 1.2); clack(0.09, 0.16, 1.35);
    for (const at of [0.32, 0.72]) for (let i = 0; i < 5; i++) clack(at + i * 0.055, 0.11 + 0.02 * i, rnd(0.68, 0.88));
    clack(1.06, 0.24, 0.55); thud(1.07, 0.27, 1.1);
  },
  // cinknutí svazku klíčů
  jingle(delay = 0) {
    if (!ok()) return;
    for (let i = 0; i < 6; i++) {
      const at = delay + i * 0.045 + (i ? rnd(0, 0.02) : 0), f = rnd(2300, 3900), g = rnd(0.05, 0.1);
      tone({ type: 'triangle', f, delay: at, dur: rnd(0.1, 0.22), gain: g, attack: 0.001 });
      tone({ f: f * 2.76, delay: at, dur: 0.07, gain: g * 0.5, attack: 0.001 });
    }
  },
  // těžké dveře se otevřou, nebo zavřou a zapadnou
  door(open = true) {
    if (!ok()) return;
    const bands = [[290, 5, 0.7], [470, 7, 1], [830, 9, 0.9], [1340, 11, 0.7], [2150, 12, 0.35]];
    if (open) {
      creak({ sighs: [[0, 0.3, 34, 80, 62, 0.8], [0.36, 0.56, 70, 175, 120, 1], [0.97, 0.36, 130, 90, 38, 0.65]], bands, gain: 0.42 });
      noise({ dur: 1.2, gain: 0.12, type: 'lowpass', f: 300, f2: 620, q: 0.5, attack: 0.4 });
      thud(1.4, 0.13, 0.9);
    } else {
      creak({ sighs: [[0, 0.32, 60, 120, 150, 0.8], [0.35, 0.3, 150, 100, 60, 0.7]], bands, gain: 0.4 });
      thud(0.7, 0.42, 0.85); clack(0.73, 0.26, 0.6);
    }
  },
  // tlukot srdce: dvojice hlubokých úderů; vyšší tóny jsou kvůli malým reproduktorům
  heart(n = 1, delay = 0) {
    if (!ok()) return;
    for (let i = 0; i < n; i++) for (const [d, g, p] of [[0, 1, 1], [0.27, 0.72, 1.16]]) {
      const at = delay + i * 1.05 + d;
      tone({ f: 74 * p, f2: 41 * p, delay: at, dur: 0.24, gain: 0.62 * g, attack: 0.008 });
      tone({ type: 'triangle', f: 172 * p, f2: 92 * p, delay: at, dur: 0.12, gain: 0.3 * g, attack: 0.006 });
      noise({ delay: at, dur: 0.07, gain: 0.16 * g, type: 'lowpass', f: 420, f2: 160, attack: 0.004 });
    }
  },
  // hvězda padá z nebe: klesající hvizd a sílící hukot, dopad už patří ohni
  fall(delay = 0) {
    if (!ok()) return;
    noise({ delay, dur: 0.56, gain: 0.34, f: 3600, f2: 520, q: 1.1, attack: 0.3 });
    tone({ type: 'triangle', f: 1900, f2: 330, delay, dur: 0.6, gain: 0.07, attack: 0.18 });
    for (let i = 0; i < 8; i++) noise({ delay: delay + rnd(0.1, 0.7), dur: 0.01, gain: rnd(0.05, 0.14), type: 'highpass', f: 2600, q: 0.7, attack: 0.001 });
  },
  // kadidelnice na řetězech: články cinknou a závěs tiše zavrže
  chain(delay = 0) {
    if (!ok()) return;
    creak({ delay, sighs: [[0, 0.34, 60, 130, 80, 0.7], [0.5, 0.3, 90, 70, 44, 0.45]], bands: [[1240, 12, 0.8], [2050, 14, 0.7], [3100, 14, 0.4]], gain: 0.2 });
    for (let i = 0; i < 9; i++) {
      const at = delay + i * 0.07 + rnd(0, 0.03), f = rnd(1500, 2900);
      tone({ type: 'triangle', f, delay: at, dur: rnd(0.06, 0.16), gain: rnd(0.04, 0.1), attack: 0.001 });
      noise({ delay: at, dur: 0.016, gain: 0.08, type: 'highpass', f: 3400, q: 0.7, attack: 0.001 });
    }
  },
  // víko kadidelnice dosedne
  lid(delay = 0) {
    if (!ok()) return;
    clack(delay, 0.22, 0.7); clack(delay + 0.035, 0.12, 0.9);
    for (const [f, a] of [[640, 1], [1370, 0.6], [2240, 0.35]]) tone({ f, delay, dur: 0.7, gain: 0.07 * a, attack: 0.002 });
  },
  // kámen, který se odsouvá po kameni, a nakonec dosedne
  stone(delay = 0) {
    if (!ok()) return;
    for (let i = 0; i < 19; i++) noise({ delay: delay + i * 0.092 + rnd(0, 0.03), dur: 0.15, gain: rnd(0.3, 0.5) * Math.min(1, 0.35 + i / 8), f: rnd(170, 330), q: 1.5, attack: 0.03 });
    noise({ delay, dur: 1.85, gain: 0.3, type: 'lowpass', f: 190, f2: 130, q: 0.6, attack: 0.35 });
    thud(delay + 1.86, 0.34, 0.7);
  },
  // lebka na točně: kámen krátce zaskřípe a zapadne
  grind(delay = 0) {
    if (!ok()) return;
    for (let i = 0; i < 6; i++) noise({ delay: delay + i * 0.085 + rnd(0, 0.02), dur: 0.12, gain: rnd(0.16, 0.26), f: rnd(260, 520), q: 1.8, attack: 0.02 });
    clack(delay + 0.56, 0.16, 0.6);
  },
  // trnová koruna: suché proutí zašustí a zapraská
  twigs(delay = 0) {
    if (!ok()) return;
    noise({ delay, dur: 0.36, gain: 0.1, f: 1500, f2: 2600, q: 0.7, attack: 0.08 });
    for (let i = 0; i < 9; i++) noise({ delay: delay + 0.03 + i * 0.045 + rnd(0, 0.03), dur: 0.012, gain: rnd(0.1, 0.26), f: rnd(1500, 3200), q: 2.2, attack: 0.001 });
    knock(delay + 0.38, 1.7, 0.1);
  },
  // jiskra v očích lebky, každá další o kousek výš
  spark(k = 0, delay = 0) {
    if (!ok()) return;
    noise({ delay, dur: 0.16, gain: 0.2, f: 420 + k * 40, f2: 1200 + k * 60, q: 0.8, attack: 0.01 });
    tone({ f: 164.810 * 2 ** (k / 12), delay, dur: 0.5, gain: 0.07, attack: 0.02 });
  },
  // vrátek: řetěz se navíjí `t` vteřin, článek po článku
  winch(t = 3, delay = 0) {
    if (!ok()) return;
    for (let at = 0; at < t; at += 0.115) { clack(delay + at + rnd(0, 0.015), rnd(0.1, 0.17), rnd(0.75, 1)); tone({ type: 'triangle', f: rnd(1300, 2300), delay: delay + at, dur: 0.07, gain: 0.03, attack: 0.001 }); }
    noise({ delay, dur: t, gain: 0.1, type: 'lowpass', f: 240, f2: 320, q: 0.6, attack: 0.3 });
  },
  // díl kamene dosedl jako stupeň; čím hlouběji, tím temněji
  slab(k = 0, delay = 0) {
    if (!ok()) return;
    thud(delay, 0.3, 0.95 - k * 0.025);
    noise({ delay, dur: 0.2, gain: 0.16, type: 'lowpass', f: 420 - k * 14, f2: 160, q: 0.6, attack: 0.004 });
  },
  // hrom: prasknutí a dlouhé vzdálené dunění
  thunder(delay = 0) {
    if (!ok()) return;
    noise({ delay, dur: 0.16, gain: 0.5, f: 1500, f2: 380, q: 0.5, attack: 0.004 });
    for (const [d, dur, g, f] of [[0.02, 0.9, 0.8, 420], [0.34, 1.1, 0.62, 260], [0.86, 1.5, 0.46, 190], [1.6, 1.7, 0.26, 150]]) noise({ delay: delay + d, dur, gain: g, type: 'lowpass', f, f2: f * 0.4, q: 0.6, attack: 0.05 });
    tone({ f: 62, f2: 33, delay: delay + 0.03, dur: 1.6, gain: 0.42, attack: 0.03 });
  },
  // kroky po kamenné podlaze
  steps(n = 3, gap = 0.52) {
    if (!ok()) return;
    for (let i = 0; i < n; i++) {
      const d = i * gap + (i ? rnd(0, 0.03) : 0), g = 1 - i * 0.16;
      tone({ type: 'triangle', f: 190, f2: 105, delay: d, dur: 0.06, gain: 0.3 * g, attack: 0.002 });
      noise({ delay: d, dur: 0.03, gain: 0.34 * g, f: 1250, q: 1.1, attack: 0.002 });
      noise({ delay: d + 0.07, dur: 0.05, gain: 0.13 * g, f: 2300, q: 0.9, attack: 0.006 });
    }
  },
  // ---------- hra ----------
  // trhání látky: krátké praskavé záchvěvy šumu a pod nimi táhlé zašustění
  tear(delay = 0) {
    if (!ok()) return;
    noise({ delay, dur: 0.42, gain: 0.05, f: 2400, q: 0.7, attack: 0.01 });
    for (let i = 0; i < 11; i++) noise({ delay: delay + i * 0.034 + rnd(0, 0.014), dur: 0.045, gain: 0.1 * rnd(0.55, 1), f: rnd(1700, 4200), q: 1.4, attack: 0.002 });
  },
  select() { if (ok()) { noise({ dur: 0.02, gain: 0.24, f: 2900, q: 1.6, attack: 0.001 }); tone({ type: 'triangle', f: 520, f2: 420, dur: 0.035, gain: 0.09, attack: 0.001 }); } },
  error() { if (ok()) tone({ type: 'square', f: 95, dur: 0.12, gain: 0.08, lp: 450 }); },
  move(delay = 0.2) { if (ok()) knock(delay, rnd(0.92, 1.08)); },
  hop(delay = 0.05) { if (ok()) { knock(delay, 1.15, 0.28); knock(delay + 0.24, rnd(0.95, 1.05), 0.5); } },
  // Hranice se přenese skokem: praskot polen, dopad
  leap(delay = 0.05) {
    if (!ok()) return;
    for (let i = 0; i < 6; i++) noise({ delay: delay + rnd(0, 0.35), dur: 0.015, gain: rnd(0.05, 0.16), type: 'highpass', f: 2400, q: 0.7, attack: 0.001 });
    knock(delay + 0.45, 0.8, 0.55);
    tone({ f: 95, f2: 50, delay: delay + 0.45, dur: 0.3, gain: 0.35 });
  },
  // Žár Hranic roste: hukot ohně a stoupající tón
  heat(delay = 0.65, level = 2) {
    if (!ok()) return;
    noise({ delay, dur: 1.4, gain: 0.32, f: 220, f2: 1800, q: 0.7, attack: 0.35 });
    tone({ type: 'sawtooth', f: 98, f2: level >= 3 ? 196 : 147, delay, dur: 1.3, gain: 0.12, attack: 0.3, lp: 700 });
    for (let i = 0; i < 16; i++) noise({ delay: delay + rnd(0.2, 1.5), dur: 0.012, gain: rnd(0.05, 0.18), type: 'highpass', f: 2600, q: 0.7, attack: 0.001 });
  },
  // Žár uhasne: syčení páry
  extinguish(delay = 0.7) {
    if (!ok()) return;
    noise({ delay, dur: 1.1, gain: 0.3, type: 'highpass', f: 3500, f2: 1200, q: 0.5, attack: 0.02 });
    tone({ f: 160, f2: 70, delay, dur: 0.7, gain: 0.2 });
  },
  // Zajetí: řinčení řetězu a cvaknutí okovů
  clank(delay = 0.5) {
    if (!ok()) return;
    for (let i = 0; i < 9; i++) {
      const d = delay + i * 0.045 + rnd(0, 0.02);
      tone({ type: 'triangle', f: rnd(1800, 3200), delay: d, dur: 0.09, gain: 0.05, attack: 0.001 });
      noise({ delay: d, dur: 0.03, gain: 0.08, type: 'highpass', f: 3000, q: 0.7, attack: 0.001 });
    }
    knock(delay + 0.5, 1.4, 0.6);
    tone({ type: 'square', f: 420, f2: 380, delay: delay + 0.5, dur: 0.12, gain: 0.06, lp: 2000 });
  },
  // Zajetí pomine: řetěz praskne
  unchain(delay = 0.4) {
    if (!ok()) return;
    noise({ delay, dur: 0.12, gain: 0.3, type: 'highpass', f: 2500, q: 0.6, attack: 0.001 });
    for (let i = 0; i < 6; i++) tone({ type: 'triangle', f: rnd(2000, 3600), delay: delay + 0.05 + i * 0.07, dur: 0.12, gain: 0.04, attack: 0.001 });
  },
  // Monitum: dvojí varovný úder zvonu
  monitum(delay = 0.7) {
    if (!ok()) return;
    bell(311.13, { delay, dur: 1.2, gain: 0.16 });
    bell(311.13, { delay: delay + 0.32, dur: 1.6, gain: 0.2 });
  },
  penance(delay = 0.18) {
    if (!ok()) return;
    noise({ delay, dur: 0.28, gain: 0.55, type: 'lowpass', f: 900, f2: 160, q: 0.8 });
    tone({ f: 140, f2: 48, delay, dur: 0.3, gain: 0.5 });
    bell(196, { delay: delay + 0.18, dur: 1.6, gain: 0.16 });
  },
  burn(delay = 0.05, execute = false) {
    if (!ok()) return;
    noise({ delay, dur: 0.9, gain: 0.45, f: 300, f2: 2600, q: 0.9, attack: 0.12 });
    noise({ delay: delay + 0.1, dur: 1.1, gain: 0.18, type: 'lowpass', f: 500, q: 0.5, attack: 0.2 });
    for (let i = 0; i < 22; i++) noise({ delay: delay + rnd(0.1, 1.4), dur: 0.012, gain: rnd(0.05, 0.22), type: 'highpass', f: 2200, q: 0.7, attack: 0.001 });
    if (execute) {
      tone({ f: 80, f2: 42, delay: delay + 0.05, dur: 0.45, gain: 0.75 });
      noise({ delay: delay + 0.05, dur: 0.15, gain: 0.4, type: 'lowpass', f: 220 });
      tone({ f: 80, f2: 42, delay: delay + 0.42, dur: 0.5, gain: 0.6 });
    }
  },
  crusade(delay = 0.12) {
    if (!ok()) return;
    noise({ delay, dur: 0.13, gain: 0.5, type: 'highpass', f: 1800, f2: 6000, q: 0.8, attack: 0.01 });
    for (const [r, a] of [[1, 1], [1.48, 0.7], [2.13, 0.5], [2.93, 0.35]]) tone({ f: 1230 * r, delay: delay + 0.1, dur: 0.55, gain: 0.16 * a, attack: 0.002 });
    tone({ f: 120, f2: 60, delay: delay + 0.12, dur: 0.2, gain: 0.35 });
  },
  secret(delay = 0.1) {
    if (!ok()) return;
    noise({ delay, dur: 0.6, gain: 0.12, f: 4200, q: 0.6, attack: 0.08 });
    noise({ delay: delay + 0.15, dur: 0.5, gain: 0.08, f: 2600, q: 0.6, attack: 0.1 });
  },
  absolve(delay = 0.4) {
    if (!ok()) return;
    chord([440, 554.37, 659.25, 880], { delay, dur: 1.6, gain: 0.05, attack: 0.3, lp: 1500 });
    bell(1318.5, { delay: delay + 0.15, dur: 1.4, gain: 0.07 });
  },
  promote(delay = 0.25) {
    if (!ok()) return;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone({ type: 'triangle', f, delay: delay + i * 0.09, dur: 0.6, gain: 0.16, attack: 0.01 }));
    noise({ delay: delay + 0.2, dur: 0.8, gain: 0.05, type: 'highpass', f: 6000, attack: 0.2 });
  },
  popeFall(delay = 0.25) {
    if (!ok()) return;
    bell(73.4, { delay, dur: 4.5, gain: 0.55 });
    noise({ delay, dur: 1.6, gain: 0.25, type: 'lowpass', f: 140, q: 0.5, attack: 0.05 });
  },
  conclave(delay = 1.2) {
    if (!ok()) return;
    const peal = [784, 659.25, 587.33, 523.25, 440, 392];
    for (let k = 0; k < 2; k++) peal.forEach((f, i) => bell(f, { delay: delay + k * 1.25 + i * 0.19, dur: 1.4, gain: 0.11 }));
    chord([392, 493.88, 587.33], { delay: delay + 0.2, dur: 2.4, gain: 0.035, attack: 0.5, lp: 1800 });
  },
  crusadeCall(delay = 0.3) {
    if (!ok()) return;
    for (const [f, d0, len] of [[146.83, 0, 0.75], [220, 0.62, 1.1]]) {
      tone({ type: 'sawtooth', f: f * 0.94, f2: f, delay: delay + d0, dur: len, gain: 0.2, attack: 0.06, lp: 950 });
      tone({ type: 'sawtooth', f: f * 0.94, f2: f, delay: delay + d0, dur: len, gain: 0.12, attack: 0.08, lp: 950, detune: 9 });
    }
    tone({ f: 60, f2: 40, delay: delay + 1.2, dur: 0.5, gain: 0.5 });
  },
  // Ignis!: dvojí varovný zvon a vyšlehnutí plamene
  ignis(delay = 0) {
    if (!ok()) return;
    noise({ delay, dur: 0.7, gain: 0.32, f: 400, f2: 2400, q: 0.8, attack: 0.08 });
    bell(311.13, { delay: delay + 0.05, dur: 1.2, gain: 0.17 });
    bell(311.13, { delay: delay + 0.37, dur: 1.6, gain: 0.21 });
    for (let i = 0; i < 12; i++) noise({ delay: delay + rnd(0.1, 0.9), dur: 0.012, gain: rnd(0.05, 0.16), type: 'highpass', f: 2200, q: 0.7, attack: 0.001 });
  },
  // Sede vacante: tlumený úder a hluboký tón
  sede(delay = 0) {
    if (!ok()) return;
    bell(98, { delay, dur: 3, gain: 0.3 });
    chord([98, 116.54, 146.83], { delay: delay + 0.1, dur: 2.2, gain: 0.03, attack: 0.6, lp: 700 });
  },
  // Deus vult: válečné bubny a roh
  deusVult(delay = 0) {
    if (!ok()) return;
    for (const d of [0, 0.22, 0.44, 0.9]) {
      tone({ f: 95, f2: 45, delay: delay + d, dur: 0.35, gain: 0.55 });
      noise({ delay: delay + d, dur: 0.12, gain: 0.22, type: 'lowpass', f: 300, attack: 0.002 });
    }
    sfx.crusadeCall(delay + 0.35);
  },
  // Exstirpatio: třikrát umíráček
  anathema(delay = 0) {
    if (!ok()) return;
    for (let i = 0; i < 3; i++) bell(65.4, { delay: delay + i * 0.85, dur: 3, gain: 0.4 });
  },
  // Abjuratio: těžká pečeť dopadne a zarachotí řetězy
  interdict(delay = 0) {
    if (!ok()) return;
    knock(delay + 0.38, 0.6, 0.9);
    tone({ f: 70, f2: 35, delay: delay + 0.38, dur: 0.6, gain: 0.7 });
    sfx.clank(delay + 0.6);
  },
  // Kampaň: světlo se rozlije; úloha splněna (dva klidné zvony)
  light(delay = 0) {
    if (!ok()) return;
    chord([261.63, 392, 523.25, 783.99], { delay, dur: 2.2, gain: 0.035, attack: 0.9, lp: 1300 });
  },
  // Anděl, na kterého hráč klepl: sbor, harfa a zvonky v ozvěně baziliky. Čím vyšší kůr, tím plnější; cherubín a serafín zpívají „amen“ (dva akordy).
  // Všichni jsou ve stejné tónině, a když hráč klepe rychle po sobě, předchozí sbor ustoupí.
  holy(rank = 1) {
    if (!ok()) return;
    const was = hall, t = T(0), bus = ctx.createGain(), I = [587.33, 739.99, 880], two = rank > 2, at = two ? 0.72 : 0;
    if (!hall && stone && stone[0] === ctx) hall = stone[1];
    if (glory && glory.context === ctx) glory.gain.setTargetAtTime(0, t, 0.14);
    glory = bus; out(bus);
    if (two) choir([293.66, 392, 493.88, 587.33, ...(rank > 3 ? [783.99, 987.77] : [783.99])], bus, { attack: 0.24, hold: 0.3, fade: 0.55, gain: 0.14 });
    choir([...(rank > 1 ? [293.66, 440] : []), ...I, ...(rank > 3 ? [1174.66] : [])], bus, { delay: at, attack: two ? 0.3 : 0.34, hold: 0.45 + rank * 0.12, fade: 1.7 + rank * 0.15, gain: rank > 1 ? 0.17 : 0.145 });
    if (rank === 2) for (const f of [146.83, 220, 293.66]) tone({ type: 'sawtooth', f, dur: 1.5, gain: 0.022, attack: 0.09, lp: 1300 }); // pozoun
    if (rank === 4) for (const f of [73.42, 146.83, 220]) tone({ type: 'triangle', f, dur: 3.2, gain: 0.055, attack: 0.3, lp: 900 }); // varhanní pedál
    const harp = [[587.33, 880, 1174.66, 1479.98], [293.66, 440, 587.33, 739.99, 880, 1174.66], [392, 493.88, 587.33, 783.99, 587.33, 739.99, 880, 1174.66, 1479.98], [392, 493.88, 587.33, 783.99, 987.77, 587.33, 739.99, 880, 1174.66, 1479.98, 1760]][rank - 1], half = two ? rank + 1 : 0;
    harp.forEach((f, i) => pluck(f, i < half ? i * 0.1 : at + (i - half) * 0.085, 0.055));
    bell(2349.32, { delay: at + 0.42, dur: 2.2, gain: 0.014 });
    if (rank > 1) bell(1760, { delay: at + 0.6, dur: 2, gain: 0.012 });
    if (rank === 4) for (let i = 0; i < 9; i++) tone({ f: [2349.32, 2959.96, 3520, 4698.64][i % 4], delay: at + 0.3 + i * 0.09 + rnd(0, 0.05), dur: 0.5, gain: rnd(0.006, 0.013), attack: 0.004 }); // jiskření
    hall = was;
  },
  amen(delay = 0) {
    if (!ok()) return;
    bell(587.33, { delay, dur: 1.5, gain: 0.1 });
    bell(783.99, { delay: delay + 0.22, dur: 2, gain: 0.09 });
  },
  // Zásluha: pečetidlo dopadne do vosku a zazní zvonek
  seal(delay = 0.32) {
    if (!ok()) return;
    tone({ f: 150, f2: 60, delay, dur: 0.18, gain: 0.45 });
    noise({ delay, dur: 0.09, gain: 0.22, type: 'lowpass', f: 700, attack: 0.002 });
    bell(1174.66, { delay: delay + 0.14, dur: 1.4, gain: 0.06 });
    bell(1567.98, { delay: delay + 0.28, dur: 1.7, gain: 0.05 });
  },
  win() { if (ok()) { chord([261.63, 329.63, 392, 523.25], { dur: 2.8, gain: 0.07, attack: 0.08, type: 'square', lp: 2200 }); bell(523.25, { delay: 0.1, dur: 2, gain: 0.08 }); } },
  lose() { if (ok()) { chord([130.81, 261.63, 311.13, 392], { dur: 3.2, gain: 0.07, attack: 0.1, type: 'square', lp: 1300 }); bell(65.4, { delay: 0.2, dur: 4, gain: 0.35 }); } },
  draw() { if (ok()) chord([196, 293.66, 392], { dur: 2.4, gain: 0.06, attack: 0.12, type: 'square', lp: 1500 }); },
  notify() { if (ok(true)) bell(880, { dur: 1.2, gain: 0.1 }); },
  chat() { if (ok(true)) { tone({ type: 'triangle', f: 988, dur: 0.12, gain: 0.07 }); tone({ type: 'triangle', f: 1319, delay: 0.09, dur: 0.18, gain: 0.07 }); } },
};

// Předstih (viz T) se počítá pro každý efekt zvlášť; efekt volaný zevnitř jiného ho přebírá
let deep = 0;
for (const k of Object.keys(sfx)) {
  const run = sfx[k];
  sfx[k] = (...a) => {
    if (!deep) ahead = null;
    deep++;
    try { run(...a); } finally { deep--; }
  };
}

// Ozvěna kamenné místnosti: doznívající šum, který postupně temní. Spočítat ho trvá skoro desetinu vteřiny, a tak se chystá předem.
let stone = null; // [zvuk, pro který je spočítaná, její vstup]
export function prepareEcho() {
  if (!ctx || (muted && !offline) || (stone && stone[0] === ctx)) return;
  const n = Math.ceil(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, n, ctx.sampleRate), wet = ctx.createGain(), conv = ctx.createConvolver(), into = ctx.createGain();
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    let low = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n, k = 0.75 * (1 - t) ** 2 + 0.05;
      low += k * ((Math.random() * 2 - 1) * Math.exp(-6.2 * t) - low);
      d[i] = i < ctx.sampleRate * 0.012 ? 0 : low;
    }
  }
  conv.buffer = ir;
  wet.gain.value = 0.55;
  into.connect(conv); conv.connect(wet); wet.connect(master);
  stone = [ctx, into];
}
export function echo(on) {
  if (on) prepareEcho();
  hall = on && stone && stone[0] === ctx ? stone[1] : null; // co už zní, doznívá samo
}

// Pro zkoušky: efekt spočítaný do paměti, nic nezazní
export async function render(name, args = [], seconds = 3, rate = 48000, stone = false) {
  const keep = [ctx, master, noiseBuf, paperBuf, hall], c = new OfflineAudioContext(1, Math.ceil(seconds * rate), rate);
  offline = true; hall = null;
  try { build(c); if (stone) echo(true); sfx[name](...args); } finally { offline = false; [ctx, master, noiseBuf, paperBuf, hall] = keep; }
  return c.startRendering();
}

// Zvuky pro události jednoho tahu (časování odpovídá animacím).
// Zvuky ohlášení (Ignis, Konkláve, Deus vult, Žár, Zajetí, konec) spouští fronta ohlášení v app.js.
// Přetaženou figurku (dropped) už drží ruka na cílovém poli: ťukne hned, nečeká na konec přesunu.
export function playEvents(evs, dropped = false) {
  if (!ok()) return;
  const mv = evs.find((e) => e.type === 'move');
  const cap = evs.find((e) => e.type === 'capture');
  const popeFell = evs.some((e) => e.type === 'popeFall');
  if (cap) {
    if (cap.kind === 'penance') sfx.penance();
    else if (cap.kind === 'burn') sfx.burn(cap.rooks && cap.rooks.length ? 0.05 : 0.1);
    else if (cap.kind === 'execute') sfx.burn(0.05, true);
    else if (cap.kind === 'crusade') sfx.crusade();
    else if (cap.kind === 'ambush') sfx.crusade();
    else if (cap.kind === 'inquisition') sfx.clank(0.12);
    else if (cap.kind === 'ep') sfx.secret();
  } else if (mv) {
    if (mv.piece.t === 'R') sfx.leap();
    else if (dropped) sfx.move(0);
    else if (mv.piece.t === 'N' || mv.piece.t === 'C') sfx.hop();
    else sfx.move();
  }
  for (const e of evs) {
    if (e.type === 'absolve') sfx.absolve(evs.some((x) => x.type === 'penance' && x.id === e.id) ? 1.0 : 0.4);
    if (e.type === 'promote') sfx.promote();
    if (e.type === 'popeFall') sfx.popeFall();
    if (e.type === 'heatLost' || e.type === 'inqFoiled') sfx.extinguish();
    if (e.type === 'freed') sfx.unchain(0.4);
  }
}
