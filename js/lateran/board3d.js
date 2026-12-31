// Šachovnice v prostoru. Pravidla, pořadí událostí i ohlášení má dál BoardView v app.js; tady se mění jen to, čím se kreslí.
import { sqX, sqZ, ease } from './stage.js?v=80';
import { HEIGHT } from './men.js?v=80';

const lin = (hex) => [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
const PENANCE = lin('#7a2fa8'), CROSS = lin('#c79a3c'), rnd = (a, b) => a + Math.random() * (b - a), PI = Math.PI;
const BLOOD = [0.42, 0.012, 0.01], FIRE = [1, 0.44, 0.1], GOLD = [1, 0.8, 0.4], ASH = [0.12, 0.11, 0.1], SMOKE = [0.36, 0.34, 0.32];
const P = (sq, y = 0, dx = 0, dz = 0) => [sqX(sq) + dx, y, sqZ(sq) + dz];

// ---------- figura ----------
// Hra na figurce mění jen třídy (kaje se, je v řetězech, umírá…); tady každá třída něco udělá s modelem.
class Man {
  constructor(view, p, sq) {
    Object.assign(this, { view, id: p.id, side: p.c, type: p.t, sq, _sq: sq, _t: p.t, _pen: p.pen, _heat: 0, x: sqX(sq), y: 0, z: sqZ(sq), tilt: 0, spin: 0, glow: 0, alpha: 1, grey: 0, cls: new Set(), style: { setProperty() {} }, dataset: {} });
    const m = this, C = this.cls;
    this.classList = { add: (...a) => a.forEach((c) => { if (!C.has(c)) { C.add(c); m.on(c, true); } }), remove: (...a) => a.forEach((c) => { if (C.delete(c)) m.on(c, false); }), contains: (c) => C.has(c), toggle: (c, v = !C.has(c)) => { m.classList[v ? 'add' : 'remove'](c); return v; } };
  }
  get S() { return this.view.stage; }
  querySelector() { return null; }
  remove() { this.S.pieces.delete(this.key); this.S.fires.delete(this.key); this.gone = true; this.S.shadowDirty = true; this.S.need(); }
  anim(k, dur, fn, e = ease.io, delay = 0) { const w = this.w ||= {}, my = w[k] = (w[k] || 0) + 1; return this.S.tween(dur, (q, t) => { if (w[k] === my) fn(q, t); }, e, delay).then(() => w[k] === my); }
  on(c, v) {
    const S = this.S, inq = this.type === 'Q';
    if (c === 'pen' || c === 'cru') this.dress();
    else if (c === 'chained') { this.chain = v; if (v) this.anim('jolt', 300, (q, t) => { this.spin = Math.sin(t * 26) * 0.12 * (1 - t); }); }
    else if (c === 'glow') { const a = this.glow, b = v ? 0.7 : 0; this.anim('glow', v ? 260 : 700, (k) => { this.glow = a + (b - a) * k; }); }
    else if (c === 'chip-in' && v) this.anim('chip', 600, (k, t) => { this.chipS = this.sealS = 1 + (1 - k) * 0.7; this.chipY = Math.sin(t * PI) * 0.12; }, ease.out).then(() => { this.chipS = this.sealS = 1; this.chipY = 0; });
    else if (c === 'chip-out' && v) this.anim('chip', 520, (k) => { this.chipS = this.sealS = Math.max(0.02, 1 - k); }, ease.in).then(() => { this.chipS = this.sealS = 1; });
    else if (c === 'morph' && v) this.anim('morph', 640, (k, t) => { this.spin = (1 - k) * PI * 2; this.scale = 1 + Math.sin(t * PI) * 0.22; this.glow = Math.sin(t * PI) * 0.9; }, ease.out).then(() => { this.spin = 0; this.scale = 1; this.glow = 0; });
    else if (c === 'shed' && v) this.anim('jolt', 380, (k, t) => { this.y = k * 0.7; this.glow = k * 0.8; this.spin = Math.sin(t * 40) * 0.08; });
    else if (c === 'slam' && v) this.anim('jolt', 420, (k, t) => { this.y = t < 0.45 ? 0.7 * (1 - (t / 0.45) ** 2) : 0; this.sx = t < 0.45 ? 0 : Math.sin((t - 0.45) / 0.55 * PI) * 0.12; this.glow = 0.8 * (1 - k); }, ease.lin).then(() => { this.y = this.sx = this.glow = 0; });
    else if (c === 'recoil' && v) this.anim('jolt', 360, (k, t) => { this.tilt0 = Math.sin(t * PI) * 0.22; this.lean(); }).then(() => { this.tilt0 = 0; this.lean(); });
    else if (c === 'jolt' && v) this.anim('jolt', 480, (k, t) => { this.spin = Math.sin(t * 34) * 0.2 * (1 - t); this.y = Math.abs(Math.sin(t * 17)) * 0.05 * (1 - t); }).then(() => { this.spin = this.y = 0; });
    else if (c === 'heat-in' && v) this.anim('heat', 900, (k, t) => { this.heat = Math.sin(t * PI); this.scale = 1 + Math.sin(t * PI) * 0.1; }).then(() => { this.heat = 0; this.scale = 1; });
    else if (c === 'heat-out' && v) this.view.flames(this, 0.4);
    if (inq) S.need(); S.need();
  }
  lean() { // kajícník se kloní nad svůj žeton
    const pen = this.cls.has('pen') && this.type !== 'Q' ? 0.17 : 0; this.tilt = (this.tilt0 || 0) + pen + (this.tiltD || 0); this.tiltAxis = [Math.cos(this.S.spin), 0, Math.sin(this.S.spin)];
  }
  dress() { // žetony podle stavu: fialový = Pokání, rudá pečeť = Inkvizice, zlatý = Křižák
    const pen = this.cls.has('pen'), q = this.type === 'Q'; this.seal = pen && q; this.chip = pen && !q ? PENANCE : this.type === 'C' ? CROSS : null; const a = this.tiltD ?? 0, t0 = this.tilt; this.lean(); const t1 = this.tilt; if (t0 !== t1) this.anim('lean', 420, (k) => { this.tiltD = (t0 - t1) * (1 - k); this.lean(); }).then(() => { this.tiltD = 0; this.lean(); }); this.S.shadowDirty = true; this.S.need();
  }
}

export function make3D(BoardView, FX, stage) {
  // ---------- jevy na desce ----------
  // Ohlášení, závoje a velké znaky zůstávají na stránce (vrstva #fx), všechno, co se děje na poli, hoří a kouří ve scéně.
  class FX3D extends FX {
    get S() { return stage; }
    cell(sq, ms, under) { const c = super.cell(sq, ms, under), q = this.view.cellAt(sq); Object.assign(c.style, { left: q.x + 'px', top: q.y + 'px', width: q.s + 'px', height: q.s + 'px' }); return c; }
    burst(sq, n, o, y = 0.35) { if (this.off) return; for (let i = 0; i < n; i++) { const a = rnd(0, PI * 2), v = rnd(0.4, 1); stage.puff(P(sq, y), { life: rnd(0.5, 0.9), rise: 1.5, g: 2.2, ...o, drift: [Math.cos(a) * v * (o.r || 0.8), 0, Math.sin(a) * v * (o.r || 0.8)], delay: rnd(0, o.late || 0.08) + (o.delay || 0) }); } }
    sparkle(sq, n, col, o = {}) { if (this.off) return; for (let i = 0; i < n; i++) stage.puff(P(sq, rnd(0.1, 0.9), rnd(-0.4, 0.4), rnd(-0.4, 0.4)), { kind: 5, col, a: 0.9, life: rnd(0.6, 1.2), s0: 0.05, s1: 0.13, rise: rnd(0.3, 0.9), delay: rnd(0, 0.5), ...o }); }
    ring(sq, col, s1 = 0.75, o = {}) { if (!this.off) stage.puff(P(sq, 0.02), { kind: 2, flat: true, col, a: 0.9, life: 0.8, s0: 0.12, s1, rise: 0, ...o }); }
    shine(sq, col, s1 = 1.4, o = {}) { if (!this.off) stage.puff(P(sq, 0.5), { kind: 1, col, a: 0.55, life: 0.9, s0: s1 * 0.7, s1, rise: 0, ...o }); }
    shaft(sq, col = GOLD, o = {}) { if (!this.off) stage.puff(P(sq, 4.6), { kind: 4, up: true, col, a: 0.5, life: 1.5, s0: 0.5, s1: 0.6, sy: 9, rise: 0, ...o }); }
    cloud(sq, n, col, o = {}) { if (this.off) return; for (let i = 0; i < n; i++) stage.puff(P(sq, rnd(0.1, 0.6), rnd(-0.2, 0.2), rnd(-0.2, 0.2)), { col, a: 0.45, life: rnd(1.1, 2.1), s0: 0.14, s1: rnd(0.4, 0.7), rise: rnd(0.8, 1.7), delay: rnd(0, 0.5), ...o }); }
    blaze(sq, s, ms, h = 1.2) { if (this.off) return; const k = {}, f = { p: P(sq), s, a: 0, h, seed: rnd(0, 9) }; stage.fires.set(k, f); stage.tween(ms, (q, t) => { f.a = Math.min(1, t * 6, (1 - t) * 3); }, ease.lin).then(() => { stage.fires.delete(k); stage.need(); }); }
    blood(sq) { this.burst(sq, 18, { kind: 7, col: BLOOD, a: 1, s0: 0.05, s1: 0.035, r: 0.85, fade: 0.4 }, 0.55); if (!this.off) stage.puff(P(sq, 0.015), { kind: 0, flat: true, col: BLOOD, a: 0.85, life: 1.6, s0: 0.12, s1: 0.5, rise: 0, delay: 0.25, spin: 0 }); }
    bloodDrop(sq) { if (this.off) return; stage.puff(P(sq, 1.5), { kind: 7, up: true, col: BLOOD, a: 1, life: 0.4, s0: 0.06, s1: 0.07, sy: 1.5, rise: 0, g: 1.4, fade: 0.1 }); this.ring(sq, [0.6, 0.03, 0.02], 0.5, { delay: 0.38 }); }
    fire(sq, strong = true) { if (this.off) return; this.blaze(sq, strong ? 1.15 : 0.8, strong ? 1500 : 1000); this.shine(sq, FIRE, 1.9, { life: 1.3 }); this.sparkle(sq, strong ? 12 : 6, FIRE, { rise: 1.4 }); this.cloud(sq, 4, SMOKE, { delay: 0.5 }); }
    fireLine(a, b, ms = 380) { if (this.off) return; const A = P(a, 0.25), B = P(b, 0.25), n = Math.max(3, Math.round(Math.hypot(B[0] - A[0], B[2] - A[2]) * 5)); this.shine(a, FIRE, 1.2, { life: 0.6 }); for (let i = 1; i <= n; i++) { const t = i / n, q = A.map((v, j) => v + (B[j] - v) * t); q[1] += Math.sin(t * PI) * 0.35; stage.puff(q, { kind: 1, col: FIRE, a: 0.9, life: 0.5, s0: 0.34, s1: 0.1, rise: 0.3, delay: t * ms / 1000 }); stage.puff(q, { kind: 5, col: [1, 0.8, 0.4], a: 0.8, life: 0.7, s0: 0.05, s1: 0.1, rise: 0.8, delay: t * ms / 1000 }); } }
    scorch(sq) { if (this.off) return; this.view.burnt.add(sq); this.view.paint(); setTimeout(() => { this.view.burnt.delete(sq); this.view.paint(); }, 2600); }
    ash(sq) { if (this.off) return; for (let i = 0; i < 16; i++) stage.puff(P(sq, rnd(0.3, 0.9), rnd(-0.3, 0.3), rnd(-0.3, 0.3)), { kind: 7, col: ASH, a: 0.9, life: rnd(1.4, 2.4), s0: 0.025, s1: 0.018, rise: rnd(0.4, 1.1), g: rnd(0.3, 0.8), drift: [rnd(-0.7, 0.7), 0, rnd(-0.4, 0.4)], delay: rnd(0.1, 0.8), fade: 0.5 }); this.cloud(sq, 5, [0.16, 0.15, 0.14]); }
    slash(sq) { if (this.off) return; for (const [s, d] of [[1, 0], [-1, 0.09]]) for (let i = 0; i < 9; i++) { const t = i / 8 - 0.5; stage.puff(P(sq, 0.55 + t * 0.9, t * 0.9 * s, 0.2), { kind: 5, col: [0.9, 0.95, 1], a: 1, life: 0.3, s0: 0.16, s1: 0.05, rise: 0, delay: d + i * 0.012 }); } }
    logs(sq) { this.dust(sq); } shadow(sq) { this.cloud(sq, 6, [0.05, 0.03, 0.07]); }
    dust(sq) { if (this.off) return; for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2 + rnd(0, 0.6); stage.puff(P(sq, 0.05, Math.cos(a) * 0.26, Math.sin(a) * 0.26), { col: [0.62, 0.55, 0.45], a: 0.26, life: rnd(0.4, 0.7), s0: 0.08, s1: 0.24, rise: 0.12, drift: [Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25] }); } }
    halo(sq) { this.shine(sq, GOLD, 1.7, { life: 1.4 }); if (!this.off) stage.puff(P(sq, 1.25), { kind: 2, flat: true, col: [1, 0.78, 0.3], a: 1, life: 1.6, s0: 0.2, s1: 0.32, rise: 0.12, fade: 0.6 }); this.sparkle(sq, 8, GOLD); }
    beam(a, b) { if (this.off) return; const A = P(a, 0.85), B = P(b, 0.6), n = 14; for (let i = 0; i <= n; i++) { const t = i / n; stage.puff(A.map((v, j) => v + (B[j] - v) * t), { kind: 1, col: GOLD, a: 0.75, life: 0.7, s0: 0.2, s1: 0.28, rise: 0, delay: t * 0.22 }); } this.shaft(b, GOLD, { life: 1.1, a: 0.35 }); }
    shards(sq) { this.burst(sq, 12, { kind: 7, col: PENANCE, a: 1, s0: 0.05, s1: 0.03, r: 0.6, rise: 2.0, fade: 0.5 }, 0.05); }
    pillar(sq) { this.shaft(sq, GOLD, { life: 1.3, a: 0.75 }); this.halo(sq); }
    smoke(sq, black) { this.cloud(sq, 12, black ? [0.05, 0.05, 0.05] : [0.85, 0.83, 0.8], { a: 0.4 }); }
    tiaraDrop(sq) { if (this.off) return; const el = this.view.pieceAt(sq); this.shine(sq, GOLD, 1.6, { delay: 0.35 }); if (el) el.anim('glow', 1400, (k, t) => { el.glow = Math.sin(t * PI) * 0.8; }).then(() => { el.glow = 0; }); super.tiaraDrop(sq); }
    embers(sq) { this.shine(sq, FIRE, 1.1, { life: 0.7 }); this.sparkle(sq, 10, FIRE, { rise: 1.3 }); this.ring(sq, FIRE, 0.7); }
    sparks(sq) { this.burst(sq, 16, { kind: 5, col: FIRE, a: 1, s0: 0.07, s1: 0.03, r: 0.9, rise: 2 }, 0.12); }
    heatUp(sq, level = 2) { if (this.off) return; this.blaze(sq, 1.5, 1700, 1.5); this.shine(sq, FIRE, 2.6, { life: 1.5 }); this.sparkle(sq, 16, FIRE, { rise: 2 }); this.ring(sq, FIRE, level + 0.55, { life: 1.3, delay: 0.2 }); }
    extinguish(sq) { this.cloud(sq, 10, [0.75, 0.75, 0.78], { a: 0.35 }); this.ring(sq, [0.5, 0.55, 0.6], 0.6); }
    chipFly(a, b) { if (this.off) return; const A = P(a, 0.12), B = P(b, 0.12); for (let i = 0; i < 16; i++) { const t = i / 15, q = A.map((v, j) => v + (B[j] - v) * t); q[1] += Math.sin(t * PI) * 0.8; stage.puff(q, { kind: 1, col: [1, 0.12, 0.05], a: 0.9, life: 0.32, s0: 0.2, s1: 0.08, rise: 0, delay: t * 0.5 }); } }
    seize(sq) { this.cloud(sq, 9, [0.03, 0.02, 0.04], { a: 0.7, life: 1.2 }); this.shackle(sq); }
    chainLine(a, b, ms = 420) { if (this.off) return; const A = P(a, 0.4), B = P(b, 0.4), n = Math.max(5, Math.round(Math.hypot(B[0] - A[0], B[2] - A[2]) * 6)); for (let i = 1; i < n; i++) { const t = i / n, q = A.map((v, j) => v + (B[j] - v) * t); q[1] -= Math.sin(t * PI) * 0.12; stage.puff(q, { kind: 2, up: true, col: [0.62, 0.63, 0.66], a: 1, life: 1.3, s0: 0.075, s1: 0.075, sy: i % 2 ? 0.55 : 1, rise: 0, fade: 0.35, delay: t * ms / 1000 }); } }
    shackle(sq) { if (this.off) return; for (const y of [0.3, 0.5]) stage.puff(P(sq, y), { kind: 2, flat: true, col: [0.7, 0.71, 0.74], a: 1, life: 0.9, s0: 0.75, s1: 0.32, rise: 0, fade: 0.4 }); this.burst(sq, 8, { kind: 5, col: [1, 0.95, 0.8], a: 1, s0: 0.06, s1: 0.02, r: 0.5, delay: 0.3 }, 0.4); }
    breakChains(sq) { this.burst(sq, 16, { kind: 7, col: [0.5, 0.51, 0.54], a: 1, s0: 0.05, s1: 0.04, r: 1, rise: 2.2, fade: 0.4 }, 0.4); this.shine(sq, GOLD, 1.3); }
    freed(sq) { this.ring(sq, GOLD, 0.85, { life: 1.1 }); }
    warn(sq) { for (const d of [0, 0.45, 0.9]) this.ring(sq, [1, 0.12, 0.04], 1.15, { life: 1, delay: d }); }
    ignite(sq) { if (this.off) return; for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2, k = {}, f = { p: P(sq, 0, Math.cos(a) * 0.45, Math.sin(a) * 0.45), s: 0.42, a: 0, h: 1.1, seed: i * 1.7 }; stage.fires.set(k, f); stage.tween(1700, (q, t) => { f.a = Math.min(1, t * 5, (1 - t) * 3); }, ease.lin, i * 40).then(() => { stage.fires.delete(k); stage.need(); }); } }
    astray(sq, dir = 1) { this.cloud(sq, 6, [0.4, 0.34, 0.5], { a: 0.3 }); if (!this.off) for (let i = 0; i < 6; i++) stage.puff(P(sq, 0.02, dir * i * 0.14, (i % 2) * 0.12 - 0.06), { kind: 7, flat: true, col: [0.25, 0.16, 0.1], a: 0.7, life: 1.3, s0: 0.05, s1: 0.05, rise: 0, delay: 0.12 + i * 0.12, spin: 0 }); }
    sealBreak(sq) { this.burst(sq, 14, { kind: 7, col: [0.5, 0.02, 0.02], a: 1, s0: 0.07, s1: 0.05, r: 0.8, fade: 0.4 }, 0.1); }
    heaven(sq) { this.shaft(sq, GOLD, { life: 2.4, a: 0.9, s0: 0.55, s1: 0.8 }); this.halo(sq); this.sparkle(sq, 14, GOLD, { rise: -0.3, delay: 0.3 }); }
    snuff(sqs) { if (!this.off) sqs.forEach((sq, i) => setTimeout(() => this.cloud(sq, 4, [0.4, 0.4, 0.42], { a: 0.35 }), i * 90)); }
    clear() { super.clear(); stage.fx.length = 0; for (const k of [...stage.fires.keys()]) if (typeof k === 'object') stage.fires.delete(k); stage.need(); }
  }

  // ---------- deska ----------
  return class View3D extends BoardView {
    constructor() {
      super(); this.stage = stage; this.fx = new FX3D(this.fx.layer, this.fx.posOf, this.fx.under); this.fx.view = this; this.burnt = new Set(); this.map = {}; this.hintList = []; this.arrows = [];
      for (const k of [...stage.pieces.keys()]) stage.pieces.delete(k); stage.fires.clear(); stage.fx.length = 0; stage.spin = 0; stage.shadowDirty = true; this.paint();
      stage.onfit = () => this.redraw(); this.life = new AbortController(); addEventListener('scroll', () => this.redraw(), { passive: true, signal: this.life.signal });
    }
    // Partie skončila a deska se vrací lodi: co se ještě hýbalo, doběhne naráz a figury, ohně i značky zmizí
    close() { this.life.abort(); this.flush(); stage.hurry(); stage.onfit = null; stage.pieces.clear(); stage.fires.clear(); stage.fx.length = 0; Object.assign(stage, { dim: 1, dusk: 0, pulse: 0 }); stage.spots.fill(0); stage.cam.shake = 0; stage.marks(new Uint8Array(256)); }
    buildSquares() {}
    // místo na stránce (vůči #board), kde leží bod desky u, v (osminy desky z pohledu hráče) ve výšce y
    spot(u, v, y = 0) { const p = stage.screen([u - 4, y, v - 4]), r = this.box(); return [p.x - r.left, p.y - r.top]; }
    box() { const r = this.el.getBoundingClientRect(), c = stage.cv.getBoundingClientRect(); return { left: r.left - c.left, top: r.top - c.top, width: r.width, height: r.height }; }
    cellAt(sq, y = 0) { const { x, y: v } = this.posOf(sq), [cx, cy] = this.spot(x + 0.5, v + 0.5, y), a = this.spot(x, v + 0.5, y), b = this.spot(x + 1, v + 0.5, y), s = b[0] - a[0]; return { x: cx - s / 2, y: cy - s / 2, s }; }
    at(sq) { const m = this.pieceAt(sq), c = this.cellAt(sq, m ? HEIGHT[m.type] * 0.7 : 0), r = this.el.getBoundingClientRect(); return [r.left + c.x + c.s / 2, r.top + c.y + c.s / 2]; } // střed pole v okně (pro zkoušky)
    sqFromPoint(cx, cy) { const r = stage.cv.getBoundingClientRect(), q = stage.pick(cx - r.left, cy - r.top, this.holding, new Set(this.hintList.map((h) => h.sq))); return q ?? -1; }
    setOrient(o) {
      if (o === this.orient) return; this.orient = o; this.fx.clear(); const el = this.el; el.classList.add('toci'); const done = () => { el.classList.remove('toci'); this.redraw(); };
      stage.turnBoard(o === 'b' ? PI : 0, this.els.size ? 640 : 0).then(done); for (const m of this.els.values()) m.lean();
    }
    createPiece(p, sq) { const m = new Man(this, p, sq); m.key = p.id; this.els.set(p.id, m); const old = stage.pieces.get(p.id); if (old) old.remove?.(); stage.pieces.set(p.id, m); m._heat = m._shownHeat = p.t === 'R' ? p.heat || 1 : 0; this.applyLook(m); if (p.t === 'R') this.flames(m, 0); return m; }
    place(m, sq) {
      m._sq = m.sq = sq; if (m.queued) return; m.queued = true; const X = m.x, Z = m.z;
      queueMicrotask(() => { m.queued = false; const x = sqX(m.sq), z = sqZ(m.sq), hop = m.cls.has('hop'), leap = m.cls.has('leap'), moving = m.cls.has('moving'), y0 = m.y, far = Math.hypot(x - X, z - Z), held = m.held; m.held = false; const dur = held ? 130 : leap ? 520 : hop ? 420 : Math.min(420, 210 + far * 34), arc = held ? 0 : leap ? 1.25 : hop ? 0.85 : 0.1;
        m.anim('go', moving || held ? dur : 240, (k, t) => { m.x = X + (x - X) * k; m.z = Z + (z - Z) * k; m.y = y0 * (1 - k) + Math.sin(t * PI) * arc; if (hop || leap) { m.tilt0 = Math.sin(t * PI * 2) * 0.12; m.lean(); } this.fireAt(m); }).then((ok) => { if (ok) { m.x = x; m.z = z; m.y = m.tilt0 = 0; m.lean(); this.fireAt(m); stage.shadowDirty = true; stage.need(); } }); });
    }
    applyLook(m) { if (m.type !== m._t) { m.type = m._t; m._shownT = m._t; } m.classList.toggle('pen', !!m._pen); m.classList.toggle('cru', m._t === 'C'); m.classList.toggle('inq', m._t === 'Q'); m.dress(); if (m._t === 'R' && m._shownHeat !== m._heat) { m._shownHeat = m._heat; this.flames(m, m._heat); } }
    flames(m, h = m._heat) { h = h || m._heat || 1; let f = stage.fires.get(m.key); const to = h >= 2 ? 1.18 : h >= 1 ? 0.8 : 0.45; if (!f) { f = { p: [m.x, 0.3, m.z], s: 0.1, a: 1, h: 1, seed: rnd(0, 9) }; stage.fires.set(m.key, f); } const s0 = f.s; m.anim('fl', 700, (k) => { f.s = s0 + (to - s0) * k; }); }
    fireAt(m) { const f = stage.fires.get(m.key); if (f) f.p = [m.x, m.y + 0.3, m.z]; }
    // ---- figurka v ruce ----
    lift(m, cx, cy) { const r = stage.cv.getBoundingClientRect(), p = stage.plane(cx - r.left, cy - r.top, 0); this.holding = true; if (!m.cls.has('dragging')) { m.cls.add('dragging'); m.anim('go', 1, () => {}); } m.x = Math.max(-5, Math.min(5, p[0])); m.z = Math.max(-5, Math.min(5, p[2])); m.y = 0.34; this.fireAt(m); stage.shadowDirty = true; stage.need(); }
    putBack(m) { this.holding = false; if (!m.cls.delete('dragging') && !m.put) return; m.put = false; m.held = true; this.place(m, m._sq); }
    putOn(m, sq) { const s = m._sq; m.held = true; this.place(m, sq); m._sq = s; m.put = true; }
    // ---- odchod z desky ----
    kill(m, kind, pope, rooks, sq) {
      m.gone = true; m.chain = false; const from = m.side === 'w' ? 1 : -1, end = () => m.remove(), S = stage, key = 'mrtvy' + m.key + performance.now(); S.pieces.delete(m.key); S.pieces.set(key, m); const f = S.fires.get(m.key); if (f) S.fires.delete(m.key); m.key = key;
      if (S.reduced) { end(); return; }
      if ((kind === 'burn' || kind === 'execute') && rooks && rooks.length && sq >= 0) { // upálená figurka letí do Hranice, která ji upálila
        const d = (r) => Math.max(Math.abs((r & 7) - (sq & 7)), Math.abs((r >> 3) - (sq >> 3))), rook = rooks.reduce((a, b) => (d(b) < d(a) ? b : a)), X = m.x, Z = m.z, tx = sqX(rook), tz = sqZ(rook);
        m.tiltAxis = [Math.sign(tz - Z) || 0.3, 0, -Math.sign(tx - X) || 0.3]; m.anim('go', 980, (k, t) => { m.x = X + (tx - X) * k; m.z = Z + (tz - Z) * k; m.y = Math.sin(Math.min(1, t * 1.02) * PI) * 1.9 + 0.3 * t; m.tilt = t * 7; m.heat = t; m.scale = 1 - 0.55 * t; m.alpha = t > 0.92 ? (1 - t) * 12 : 1; }, (t) => 0.2 * t + 0.8 * t * t, 170).then(end);
        setTimeout(() => { this.fx.fire(rook, true); this.fx.sparks(rook); this.fx.embers(rook); }, 1080); return;
      }
      const mode = pope ? 'pope' : { penance: 'fall', ambush: 'fall', crusade: 'fall', burn: 'burn', execute: 'burn', inquisition: 'seized', ep: 'astray' }[kind] || 'quiet';
      if (mode === 'burn') m.anim('go', 1100, (k, t) => { m.heat = Math.min(1, t * 2.2); m.alpha = 1 - Math.max(0, t - 0.35) / 0.65; m.y = -k * 0.25; m.scale = 1 - 0.3 * k; }, ease.in, 170).then(end);
      else if (mode === 'seized') m.anim('go', 900, (k, t) => { m.grey = t; m.y = -k * 1.35; m.spin = Math.sin(t * 30) * 0.1; m.alpha = 1 - Math.max(0, t - 0.7) / 0.3; }, ease.in, 170).then(end);
      else if (mode === 'astray') { const X = m.x; m.anim('go', 1000, (k, t) => { m.x = X + from * k * 0.9; m.y = Math.abs(Math.sin(t * 14)) * 0.06; m.alpha = 1 - k; }, ease.io, 140).then(end); }
      else if (mode === 'quiet') m.anim('go', 420, (k) => { m.alpha = 1 - k; }, ease.io, 170).then(end);
      else { m.tiltAxis = [rnd(-0.4, 0.4), 0, rnd(0, 1) < 0.5 ? 1 : -1]; const T = pope ? 900 : 420, h = HEIGHT[m.type] || 1; m.anim('go', T, (k, t) => { m.tilt = 1.5 * k; m.y = Math.sin(k * PI / 2) * 0.12 * h; }, (t) => t * t, 170).then(() => m.anim('go', pope ? 1100 : 620, (k) => { m.alpha = 1 - k; m.y = 0.12 * h - k * 0.2; }, ease.io, pope ? 260 : 90)).then(end); }
    }
    shake() { const a = stage.cam; stage.tween(620, (k, t) => { a.shake = (1 - t) * 0.1; }, ease.lin).then(() => { a.shake = 0; stage.need(); }); }
    mood({ sede, viewing, loser }) {
      super.mood({ sede, viewing, loser }); for (const m of this.els.values()) { const g = loser && m.side === loser ? 1 : 0, a = m.grey; if (a !== g) m.anim('grey', 900, (k) => { m.grey = a + (g - a) * k; }); }
      const d = sede ? 0.62 : viewing ? 0.8 : 1; if (this.dimTo !== d) { this.dimTo = d; const a = stage.dim; stage.tween(700, (k) => { stage.dim = a + (d - a) * k; }); }
    }
    // ---- značky na polích ----
    mark(map) { this.map = map; this.paint(); }
    showHints(list) { this.hintList = list; this.paint(); this.badges(); }
    paint() {
      const D = new Uint8Array(256), R = (set, bit, o = 0) => { if (set) for (const sq of set) if (sq >= 0) { D[sq * 4 + o] |= bit; D[sq * 4 + 3] = 255; } }, m = this.map;
      R(m.last, 1); R(m.sel, 2); R(m.danger, 8); R(m.reach, 16); R(m.reach2, 32); R(m.choice, 64); R(m.pre, 128); R(m.captor, 64, 1); R(m.cond, 128, 1); R(this.burnt, 1, 1); stage.pulse = (m.danger && m.danger.size) || (m.choice && m.choice.size) ? 1 : 0;
      for (const h of this.hintList) { const c = h.cls; D[h.sq * 4 + 1] |= c.includes('cap') ? (c.includes('clean') ? 8 : 4) : 2; D[h.sq * 4 + 3] = c.includes('ghost') || c.includes('pre') || c.includes('cond') ? 150 : 255; }
      stage.marks(D);
    }
    badges() { // malá znamení (oheň, meč, pečeť, svatozář) v rohu pole
      this.hintLayer.innerHTML = this.hintList.filter((h) => h.inner.includes('badge')).map((h) => { const q = this.cellAt(h.sq); return `<div class="${h.cls}" style="left:${q.x.toFixed(1)}px;top:${q.y.toFixed(1)}px;width:${q.s.toFixed(1)}px;height:${q.s.toFixed(1)}px">${h.inner.replace(/<div class="(ring|dotm)"><\/div>/, '')}</div>`; }).join('');
    }
    showArrows(list) { this.arrows = list; this.drawArrows(); }
    drawArrows() {
      const r = this.box(), pt = (u, v) => this.spot(u, v, 0.03).map((n) => n.toFixed(1)).join(' '), ring = (x, y, k) => 'M' + Array.from({ length: 28 }, (_, i) => pt(x + Math.cos(i / 14 * PI) * k, y + Math.sin(i / 14 * PI) * k)).join('L') + 'Z', mid = (sq) => { const p = this.posOf(sq); return [p.x + 0.5, p.y + 0.5]; };
      const html = this.arrows.map(({ from, to, cls }) => { const [x2, y2] = mid(to); if (from == null) return `<path class="${cls}" fill-rule="evenodd" d="${ring(x2, y2, 0.47)}${ring(x2, y2, 0.39)}"/>`; const [x1, y1] = mid(from), L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L, at = (a, s) => pt(x1 + ux * a - uy * s, y1 + uy * a + ux * s), s = 0.3, e = L - 0.06, h = e - 0.4; return `<path class="${cls}" d="M${at(s, -0.05)}L${at(h, -0.085)}L${at(h - 0.05, -0.23)}L${at(e, 0)}L${at(h - 0.05, 0.23)}L${at(h, 0.085)}L${at(s, 0.05)}Z"/>`; }).join('');
      const svg = document.getElementById('arrows'); svg.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`); svg.innerHTML = html;
    }
    redraw() { if (this.hintList.length) this.badges(); if (this.arrows.length) this.drawArrows(); }
    flush() { super.flush(); for (const m of this.els.values()) { m.spin = m.y = m.glow = m.sx = m.tilt0 = m.tiltD = m.heat = 0; m.scale = m.chipS = m.sealS = 1; m.chipY = 0; for (const k in m.w) if (k !== 'go' && k !== 'fl' && k !== 'grey') m.w[k]++; m.lean(); if (m.w?.go) { m.w.go++; m.x = sqX(m._sq); m.z = sqZ(m._sq); this.fireAt(m); } } stage.shadowDirty = true; stage.need(); }
  };
}
