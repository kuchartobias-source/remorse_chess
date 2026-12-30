// Jeviště: vykresluje baziliku i šachovnici. Obraz se překreslí jen tehdy, když se něco pohne; plameny a jiskry se kladou přes hotový obraz.
import { ident, mul, trans, rot, scale, chain, perspective, ortho, lookAt, invert, project, mix, clamp, norm, sub, cross, split, between } from './mat.js?v=75';
import { Mesh, STRIDE } from './shapes.js?v=75';
import { buildMen, M, HEIGHT } from './men.js?v=75';
import { program, mesh, draw, texture, depthTarget, colorTarget } from './gl.js?v=75';
import * as SH from './shaders.js?v=75';
import * as PA from './paint.js?v=75';
import { build, plan, RMATS, FY } from './nave.js?v=75';
import { STOLEC } from './stolec.js?v=75';

const lin = (hex) => [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
export const ease = { io: (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, out: (t) => 1 - Math.pow(1 - t, 3), in: (t) => t * t * t, sine: (t) => 0.5 - Math.cos(t * Math.PI) / 2, lin: (t) => t, back: (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2) };
export const SIDES = {
  w: { body: lin('#e8d8b4'), trim: lin('#d8a23c'), face: lin('#c79a74'), accent: lin('#a3201a') },
  b: { body: lin('#2a2027'), trim: lin('#d8a23c'), face: lin('#8e2c20'), accent: lin('#b3261c') },
};
const MATS = { [M.BODY]: ['#ffffff', 0.3, 0, 0.55], [M.GOLD]: ['#d8a23c', 0.26, 0.9, 0], [M.DARK]: ['#1c1210', 0.6, 0, 0.1], [M.ACCENT]: ['#a3201a', 0.35, 0, 0.6], [M.STEEL]: ['#c3c6c8', 0.26, 0.9, 0], [M.FACE]: ['#c79a74', 0.5, 0, 0.1], 36: ['#ffffff', 0.2, 0, 0.55] };
const SUN = norm([-0.74, 0.56, 0.40]), LAMP = [-2.6, 13.5, 4.2], TINT = [1, 1, 1];
// Trojúhelníky s malbou (mohou být průhledné) na konec, aby se zbytek dal nejdřív nakreslit jen do hloubky
function solidFirst(g) { const a = [], b = []; for (let i = 0; i < g.i.length; i += 3) { const m = Math.round(g.v[g.i[i] * 10 + 8]); (m === 28 || m === 30 || m === 31 ? b : a).push(g.i[i], g.i[i + 1], g.i[i + 2]); } g.i = a.concat(b); return a.length; }
const MIRROR = /^(stolec|svic|den|stul|truhla|viko|pult|svitek)/; // co je vidět v leštěné podlaze
export const sqX = (s) => (s & 7) - 3.5, sqZ = (s) => 3.5 - (s >> 3);

export class Stage {
  constructor(canvas, { reduced = false, quality = 1, onQuality = null } = {}) {
    this.cv = canvas; this.reduced = reduced; this.quality = quality; this.onQuality = onQuality;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.pieces = new Map(); this.tweens = new Set(); this.fx = []; this.fires = new Map(); this.things = {}; this.hits = [];
    this.cam = { yaw: 0, pitch: 0.98, dist: 14, shiftX: 0, shiftY: 0, fov: 0.42, shake: 0 }; this.inset = { l: 0, t: 0, r: 0, b: 0 };
    this.far = 1; this.flash = 0; this.spin = 0; this.spots = new Float32Array(12); this.dusk = 0; this.time = 0; this.res = 1; this.dim = 1; this.sun = 1; this.candle = 1; this.marksData = new Uint8Array(256); this.flameOn = [1, 1, 1, 1, 1, 1]; this.free = null; this.room = 0; this.way = { k: 0, t: 0 }; this.night = [0, 0, 0, 0]; this.pulse = 0; this.w = this.h = 1;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; const th = this.things; this.own = this.tDecal = this.rt = this.nx = this.views = null; this.init(); this.furnish(this.plan.N); for (const k in th) if (this.things[k]) Object.assign(this.things[k], { hide: th[k].hide, move: th[k].move, lit: th[k].lit }); this.raf = 0; this.resize(); this.onrestore?.(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.need(); });
  }
  async load() { // písma a kresby, bez kterých by se nápisy namalovaly špatně
    await Promise.race([Promise.all(PA.FONTS.map((f) => document.fonts.load(f, 'Aěščř'))), new Promise((r) => setTimeout(r, 1800))]).catch(() => {});
    this.pics = await PA.pictures(STOLEC); this.init();
  }
  init() {
    const gl = this.gl; this.pMen = program(gl, SH.VS, SH.FS, 'figury'); this.pRoom = program(gl, SH.VS, '#define ROOM\n' + SH.FS, 'bazilika'); this.pSh = program(gl, SH.VS_SH, SH.FS_SH, 'stín'); this.pZ = program(gl, SH.VS_Z, SH.FS_SH, 'hloubka'); this.pAO = program(gl, SH.VS_AO, SH.FS_AO, 'ao'); this.pQ = program(gl, SH.VS_Q, SH.FS_Q, 'obraz'); this.pBg = program(gl, SH.VS_Q, SH.FS_BG, 'pozadí'); this.pFx = program(gl, SH.VS_FX, SH.FS_FX, 'jevy');
    this.rt = null; this.shadow = depthTarget(gl, 2048); this.sunMap = depthTarget(gl, 2048); this.ao = colorTarget(gl, 512); this.m = {}; const g = this.shape = buildMen(); for (const k in g) this.m[k] = mesh(gl, g[k]);
    const b = new Mesh(), H = PA.HALF, up = [0, 1, 0]; b.quad(b.vert([-H, 0, H], up, [0, 0], 36), b.vert([H, 0, H], up, [1, 0], 36), b.vert([H, 0, -H], up, [1, 1], 36), b.vert([-H, 0, -H], up, [0, 1], 36)); this.m.board = mesh(gl, b);
    this.tBoard = texture(gl, PA.board(2048), { aniso: 16 }); this.tFloor = texture(gl, PA.floor(2048), { aniso: 16, wrap: gl.REPEAT });
    { const n = PA.grain(512), t = this.tGrain = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 512, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, n.data); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.REPEAT); }
    this.tMarks = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tMarks); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 8, 8); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 8, 8, gl.RGBA, gl.UNSIGNED_BYTE, this.marksData); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    const q = gl.createBuffer(); this.quad = gl.createVertexArray(); gl.bindVertexArray(this.quad); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    this.uA = new Float32Array(256); this.uB = new Float32Array(256); for (const [k, [c, r, m, ct, th]] of [...Object.entries(MATS), ...Object.entries(RMATS)]) { this.uA.set([...lin(c), r], k * 4); this.uB.set([m, ct, 0, th || 0], k * 4); }
    this.shadowDirty = this.sunDirty = true;
  }
  // ---------- místnost ----------
  furnish(N = false) { // N = telefon na výšku
    const gl = this.gl, P = this.plan = plan(N), at = this.at ||= PA.atlas(PA.pictureList(this.pics)), r = build(at.uv, at.asp, P); this.tDecal ||= texture(gl, at.canvas, { aniso: 8, pre: true });
    for (const k of this.own || []) { gl.deleteVertexArray(this.m[k].vao); delete this.m[k]; } this.own = []; const up = (k, g) => { const s = solidFirst(g); this.m[k] = mesh(gl, g); this.m[k].solid = s; this.own.push(k); }; this.rooms = r.rooms.map((q, i) => { up('room' + i, q.static); up('outer' + i, q.outer); const b = new Float32Array(96); b.set(q.boxes.flat().slice(0, 96)); return { sun: 1, gild: 1, ...q, static: null, outer: null, boxes: b, boxN: Math.min(12, q.boxes.length / 2) }; }); const old = this.things; this.things = {};
    for (const k in r.items) { const i = r.items[k]; up('v_' + k, i.meshData); const o = old[k]; this.things[k] = { move: null, glow: 0, lit: 0, ...i, meshData: null, mesh: 'v_' + k, ...(o ? { hide: o.hide, lit: o.lit } : {}) }; }
    this.hits = r.hits; this.stale = new Set([1, 2, 3, 4]); this.sunDirty = this.shadowDirty = true; this.need();
  }
  // ---------- místnosti ----------
  // Kreslí se vždycky jen jedna. V oblouku je vidět fotka té další (this.views); při průchodu ji vystřídá její skutečný obraz přes celé okno (this.nx),
  // takže až oblouk vyplní obrazovku, vymění se místnost beze střihu a beze tmy.
  enterRoom(id) { if (this.room === id) return; this.room = id; this.since = this.time; this.sunDirty = this.shadowDirty = this.dirty = true; this.roomTurn = (this.roomTurn || 0) + 1; }
  gate(k) { const [x, a, b] = this.plan.arches[k - 1], y = (a + b + 2) / 2, z = this.plan.zw + 0.15; return { eye: [x, y, z], at: [x, y, z - 6], fov: 0.8, sx: 0, sy: 0 }; }
  still() { // obraz přes celé okno do this.nx
    const gl = this.gl; this.res = 1; this.dirty = true; this.render(); const R = this.rt; let n = this.nx; if (!n || n.W !== R.W || n.H !== R.H) { if (n) { gl.deleteTexture(n.t); gl.deleteFramebuffer(n.f); } n = this.nx = this.canvasTex(R.W, R.H, 1); }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.g); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, n.f); gl.blitFramebuffer(0, 0, R.W, R.H, 0, 0, R.W, R.H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, n.f); gl.viewport(0, 0, R.W, R.H); this.drawFx(this.VP, R); gl.bindFramebuffer(gl.FRAMEBUFFER, null); // i s plameny
  }
  canvasTex(W, H, lv) { const gl = this.gl, t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, lv, gl.RGBA8, W, H); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, lv > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, f, W, H }; }
  peek(k) { // vyfotí místnost k do jejího oblouku
    const gl = this.gl, W = 288, H = 600, v = (this.views ||= {})[k] ||= this.canvasTex(W, H, 5), old = { room: this.room, free: this.free, w: this.w, h: this.h, far: this.far, eye: this.eye, P: this.P, V: this.V, VP: this.VP, dim: this.dim, shake: this.cam.shake }; this.targets(); this.stale.delete(k);
    Object.assign(this, { room: k, free: this.plan.views[k], w: W, h: H, far: 1, dim: 1, flat: true }); this.cam.shake = 0; this.drawSun(); this.drawShadow(); const VP = this.viewProj(), ms = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), f = gl.createFramebuffer(), b = [gl.RGBA8, gl.DEPTH_COMPONENT24].map((fmt) => { const q = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, q); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, fmt, W, H); return q; });
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT].forEach((a, i) => gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, b[i])); gl.viewport(0, 0, W, H); gl.clearColor(0.03, 0.02, 0.015, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.scene(VP, 0, W, H);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, v.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, v.t); gl.generateMipmap(gl.TEXTURE_2D); b.forEach((q) => gl.deleteRenderbuffer(q)); gl.deleteFramebuffer(f);
    this.cam.shake = old.shake; delete old.shake; Object.assign(this, old, { flat: false }); this.sunDirty = this.shadowDirty = this.dirty = true; this.need();
  }
  peeks(k = [1, 2, 3, 4]) { if (this.room || this.tweens.size) k.forEach((i) => this.stale.add(i)); else k.forEach((i) => this.peek(i)); } // fotky v obloucích znovu: hned, nebo až se nic nehýbe
  // Průchod obloukem do místnosti `to` (0 = zpátky do lodi); view = kam se pak kamera postaví, null = ke stolu
  pass(to, view, dur = 760) {
    if (this.room === to) return this.fly(view, dur); if (this.reduced || !dur || (this.room && to)) { this.enterRoom(to); return this.fly(view, 0); }
    const k = to || this.room, way = (t) => { this.way.k = k; this.way.t = t; };
    if (to) { const c = this.free || this.tableCam(), far = this.far; way(0); this.enterRoom(k); this.since = -9; this.free = { sx: 0, sy: 0, ...view }; this.far = 1; this.still(); this.enterRoom(0); this.free = c; this.far = far; this.dirty = true; this.render(); const p = this.fly(this.gate(k), dur), my = this.flight; this.tween(dur, (q) => { if (my === this.flight) way(q); }); return p.then(() => { if (my !== this.flight) return; way(0); this.enterRoom(k); this.since = -9; return this.fly(view, 0); }); }
    this.still(); this.peek(k); way(1); this.enterRoom(0); this.free = this.gate(k); this.far = 1; this.dirty = true; this.render(); const p = this.fly(view, dur), my = this.flight; this.tween(dur, (q) => { if (my === this.flight) way(1 - q); }); return p.then(() => { if (my === this.flight) way(0); });
  }
  where(k) { const i = this.things[k]; return i.W || (i.move ? mul(i.T, i.move) : i.T); }
  show(k, on = true) { const i = this.things[k]; if (i && !!i.hide === on) { i.hide = !on; this.sunDirty = true; this.roomTurn = (this.roomTurn || 0) + 1; this.need(); } }
  glow(group, v = 0.2) { if (this.glowing === group) return; this.glowing = group; for (const k in this.things) { const i = this.things[k]; i.glow = Math.max(i.keep || 0, group && (i.group === group || k === group) ? v : 0); } for (const p of this.pieces.values()) if (p.name) p.glow = p.name === group ? v * 1.4 : 0; this.need(); }
  hit(px, py, only = null) { // věc pod kurzorem
    const [o, d] = this.ray(px, py); let best = null, bt = 1e9;
    for (const h of this.hits) { if ((h.room || 0) !== this.room || (only && !only(h.to))) continue; let a = 0, b = 1e9; for (let i = 0; i < 3; i++) { const t1 = (h.lo[i] - o[i]) / d[i], t2 = (h.hi[i] - o[i]) / d[i]; a = Math.max(a, Math.min(t1, t2)); b = Math.min(b, Math.max(t1, t2)); } if (a < b && a < bt) { bt = a; best = h.to; } }
    return best;
  }
  box(to) { // obdélník na obrazovce, který věc zabírá
    const VP = this.VP || this.viewProj(), r = [1e9, 1e9, -1e9, -1e9]; for (const h of this.hits) if (h.to === to && (h.room || 0) === this.room) for (let c = 0; c < 8; c++) { const p = project(VP, [c & 1 ? h.hi[0] : h.lo[0], c & 2 ? h.hi[1] : h.lo[1], c & 4 ? h.hi[2] : h.lo[2]]), x = (p[0] + 1) / 2 * this.w, y = (1 - p[1]) / 2 * this.h; r[0] = Math.min(r[0], x); r[1] = Math.min(r[1], y); r[2] = Math.max(r[2], x); r[3] = Math.max(r[3], y); }
    return { l: r[0], t: r[1], r: r[2], b: r[3] };
  }
  carry(k, to, dur = 800, arc = 0, e = ease.io, delay = 0) { // přenese věc na jiné místo (matice ve světě), null = zpátky
    const i = this.things[k]; if (!i) return Promise.resolve(); const my = i.way = (i.way || 0) + 1, B = split(to || i.T); let A = null;
    return this.tween(dur || 1, (q) => { if (i.way !== my) return; A ||= split(this.where(k)); i.W = between(A, B, q, arc); }, e, delay).then(() => { if (i.way === my) { i.W = to || null; this.need(); } });
  }
  turn(k, fn, dur, e = ease.lin) { const i = this.things[k]; if (!i) return Promise.resolve(); const my = i.way = (i.way || 0) + 1; return this.tween(dur, (q, t) => { if (i.way === my) i.move = fn(q, t); }, e).then(() => { if (i.way === my) this.need(); }); }

  // Deska se na stole otáčí i s figurami: místa na ní jsou v souřadnicích desky, tohle je převede do místnosti a zpátky
  world([x, y, z]) { const c = Math.cos(this.spin), s = Math.sin(this.spin); return [x * c + z * s, y, z * c - x * s]; }
  local([x, y, z]) { const c = Math.cos(this.spin), s = Math.sin(this.spin); return [x * c - z * s, y, z * c + x * s]; }
  turnBoard(a, dur = 620) { const b = this.spin, my = this.turning = (this.turning || 0) + 1; return this.tween(dur, (k) => { if (my === this.turning) this.spin = mix(b, a, k); }).then(() => { if (my === this.turning) { this.spin = a; this.need(); } }); }

  // ---------- kamera ----------
  resize() {
    this.sizeOnly_(); this.sizeOnly(); this.fit(); this.VP = null; this.need(); this.onfit?.();
  }
  sizeOnly_() { const r = this.cv.getBoundingClientRect(); this.w = Math.max(1, r.width); this.h = Math.max(1, r.height); }
  sizeOnly() { const d = Math.min(window.devicePixelRatio || 1, 2) * this.quality, W = Math.round(this.w * d), H = Math.round(this.h * d); if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; } }
  pace(t) { if (this.lastT) { this.slow = (this.slow || 0) * 0.92 + (t - this.lastT > 36 ? 0.08 : 0); if (this.slow > 0.8 && this.quality > 0.62) { this.quality = Math.max(0.62, this.quality * 0.87); this.slow = 0; this.onQuality?.(this.quality); this.sizeOnly(); } } this.lastT = t; }
  setInset(i) { Object.assign(this.inset, i); this.fit(); this.VP = null; this.need(); this.onfit?.(); }
  fit() { // celá deska i s figurami do volného místa mezi panely
    const c = this.cam, E = this.edge ?? PA.HALF + 0.06, pts = []; for (const x of [-E, E]) for (const z of [-E, E]) pts.push([x, 0, z]); for (const x of [-4, 4]) for (const z of [-4, 4]) pts.push([x, 1.15, z]);
    const fw = Math.max(0.1, (this.w - this.inset.l - this.inset.r) / this.w * 2), fh = Math.max(0.1, (this.h - this.inset.t - this.inset.b) / this.h * 2);
    const ext = (d) => { c.dist = d; c.shiftX = c.shiftY = 0; const vp = this.viewProj(true); let a = 9, b = -9, e = 9, f = -9; for (const p of pts) { const q = project(vp, p); a = Math.min(a, q[0]); b = Math.max(b, q[0]); e = Math.min(e, q[1]); f = Math.max(f, q[1]); } return [a, b, e, f]; };
    let lo = 6, hi = 120; for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2, [a, b, e, f] = ext(m); if (b - a > fw || f - e > fh) lo = m; else hi = m; }
    const [a, b, e, f] = ext(hi); this.tight = (b - a) / fw > (f - e) / fh ? 'w' : 'h'; const cx = -1 + 2 * this.inset.l / this.w + fw / 2, cy = 1 - 2 * this.inset.t / this.h - fh / 2; c.shiftX = cx - (a + b) / 2; c.shiftY = cy - (e + f) / 2;
  }
  tableCam() { const c = this.cam, k = Math.cos(c.pitch); return { eye: [Math.sin(c.yaw) * k * c.dist, Math.sin(c.pitch) * c.dist, Math.cos(c.yaw) * k * c.dist], at: [0, 0, 0], fov: c.fov, sx: c.shiftX, sy: c.shiftY, up: c.pitch > 1.5 ? [-Math.sin(c.yaw), 0, -Math.cos(c.yaw)] : undefined }; }
  viewProj(raw) {
    const s = raw ? 0 : this.cam.shake, sh = [Math.sin(this.time * 61) * s, Math.sin(this.time * 47 + 1) * s, 0], f = this.free && !raw ? this.free : this.tableCam(), d = Math.hypot(...sub(f.eye, f.at)), near = Math.max(0.5, Math.min(4, d * 0.12)), P = perspective(f.fov, this.w / this.h, near, near + 130);
    P[8] = -(f.sx || 0); P[9] = -(f.sy || 0); this.eye = f.eye; this.P = P; this.V = lookAt(f.eye.map((x, i) => x + sh[i]), f.at, f.up || [0, 1, 0]); return mul(P, this.V);
  }
  fly(to, dur = 760, e = ease.io) { // to = { eye, at, fov, sx, sy } nebo null (ke stolu)
    const a = { expo: 1, ...(this.free || this.tableCam()) }, b = to ? { sx: 0, sy: 0, expo: 1, ...to } : null, d0 = this.far, d1 = to ? to.far ?? 1 : 0.42, my = this.flight = (this.flight || 0) + 1, m3 = (x, y, k) => x.map((v, i) => mix(v, y[i], k));
    const end = () => { if (my !== this.flight) return; this.free = b; this.far = d1; this.res = 1; this.VP = null; this.need(); }; if (this.reduced || !dur) { end(); return Promise.resolve(); }
    return this.tween(dur, (k, t) => { if (my !== this.flight) return; const c = b || this.tableCam(); this.res = (window.devicePixelRatio || 1) * this.quality > 1.4 ? 1 - 0.3 * Math.min(1, Math.max(0, Math.sin(t * Math.PI) - 0.2) * 1.8) : 1; this.far = mix(d0, d1, k); this.free = { eye: m3(a.eye, c.eye, k), at: m3(a.at, c.at, k), fov: mix(a.fov, c.fov, k), sx: mix(a.sx || 0, c.sx || 0, k), sy: mix(a.sy || 0, c.sy || 0, k) }; }, e).then(end);
  }
  facing({ T, w, h }, { fw = 0.94, fh = 0.88, sx = 0, sy = 0, fov = 0.62, lean = 0, turn = 0 } = {}) { // pohled zpříma na plochu T (střed, čelem k +z) velkou w × h
    const A = this.w / this.h, Hh = Math.max(h / fh, w / (fw * A)), d = Hh / 2 / Math.tan(fov / 2), c = [T[12], T[13], T[14]], q = split(T).s, X = [T[0] / q, T[1] / q, T[2] / q], Y = [T[4] / q, T[5] / q, T[6] / q], Z = [T[8] / q, T[9] / q, T[10] / q], n = norm([0, 1, 2].map((i) => Z[i] + Y[i] * Math.tan(lean) + X[i] * Math.tan(turn)));
    return { eye: c.map((v, i) => v + n[i] * d), at: c, fov, sx, sy, up: Math.abs(n[1]) > 0.96 ? Y : undefined };
  }
  view(to, dur = 700) { const c = this.cam, a = { yaw: c.yaw, pitch: c.pitch }, b = { ...a, ...to }; if (this.reduced || !dur) { Object.assign(c, b); this.fit(); this.need(); return Promise.resolve(); } return this.tween(dur, (k) => { c.yaw = mix(a.yaw, b.yaw, k); c.pitch = mix(a.pitch, b.pitch, k); this.fit(); }, ease.io); }
  screen(p) { const q = project(this.VP || this.viewProj(), p); return { x: (q[0] + 1) / 2 * this.w, y: (1 - q[1]) / 2 * this.h }; }
  ray(px, py) { const inv = invert(this.VP || this.viewProj()), nx = px / this.w * 2 - 1, ny = 1 - py / this.h * 2, un = (z) => { const o = [0, 0, 0, 0]; for (let r = 0; r < 4; r++) o[r] = inv[r] * nx + inv[4 + r] * ny + inv[8 + r] * z + inv[12 + r]; return [o[0] / o[3], o[1] / o[3], o[2] / o[3]]; }, a = un(-1), b = un(1); return [a, norm(sub(b, a))]; }
  pick(px, py, ground = false, want = null) { // pole pod kurzorem; figura má přednost před polem za ní. want = pole, kam se dá táhnout: přes hlavu vlastní figury se klepne na ně
    const R = this.ray(px, py), o = this.local(R[0]), d = this.local(R[1]), t0 = -o[1] / d[1], x = Math.floor(o[0] + d[0] * t0 + 4), y = Math.floor(4 - (o[2] + d[2] * t0)), under = t0 > 0 && x >= 0 && y >= 0 && x < 8 && y < 8 ? y * 8 + x : null; if (ground) return under;
    const hit = (p, r, y0, y1) => { const X = sqX(p.sq), Z = sqZ(p.sq), lo = [X - r, y0, Z - r], hi = [X + r, y1, Z + r]; let a = 0, b = 1e9; /* i figura na cestě se počítá tam, kam patří */ for (let i = 0; i < 3; i++) { const t1 = (lo[i] - o[i]) / d[i], t2 = (hi[i] - o[i]) / d[i]; a = Math.max(a, Math.min(t1, t2)); b = Math.min(b, Math.max(t1, t2)); } return a < b ? a : 1e9; };
    const near = []; for (const p of this.pieces.values()) { if (p.sq < 0 || p.gone || p.off) continue; const h = HEIGHT[p.type] * 1.1, m = h * 0.5, a = hit(p, 0.36, 0, m), b = hit(p, 0.24, m, h); if (Math.min(a, b) < 1e9) near.push({ p, sq: p.sq, t: Math.min(a, b), head: b < a }); }
    if (!near.length) return under; near.sort((a, b) => a.t - b.t); const top = near[0], free = !!want && want.has(under) && !near.some((c) => c.sq === under), aims = want ? near.filter((c) => want.has(c.sq)) : [];
    // Jediná možnost rozhodne hned. Když jich prst míří na víc, platí to, co je pod ním opravdu vidět: tvar figury, jinak pole za ní.
    if (!free && near.length === 1) return top.sq; if (free && !aims.length && top.head) return under;
    for (const c of near) if (this.solid(c.p, o, d)) return c.sq; return free ? under : (aims[0] || top).sq;
  }
  solid(p, o, d) { // zasáhne paprsek skutečný povrch figury?
    const g = this.shape[p.type], V = g.v, I = g.i, W = invert(chain(trans(sqX(p.sq), p.chip ? 0.05 : 0, sqZ(p.sq)), rot(p.tilt || 0, ...(p.tiltAxis || [0, 0, 1])), rot((p.spin || 0) - this.spin, 0, 1, 0), scale(1.1))), at = ([x, y, z], w) => [0, 1, 2].map((r) => W[r] * x + W[4 + r] * y + W[8 + r] * z + W[12 + r] * w), O = at(o, 1), D = at(d, 0);
    for (let i = 0; i < I.length; i += 3) {
      const A = I[i] * STRIDE, B = I[i + 1] * STRIDE, C = I[i + 2] * STRIDE, ax = V[A], ay = V[A + 1], az = V[A + 2], e1x = V[B] - ax, e1y = V[B + 1] - ay, e1z = V[B + 2] - az, e2x = V[C] - ax, e2y = V[C + 1] - ay, e2z = V[C + 2] - az;
      const px = D[1] * e2z - D[2] * e2y, py = D[2] * e2x - D[0] * e2z, pz = D[0] * e2y - D[1] * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue;
      const tx = O[0] - ax, ty = O[1] - ay, tz = O[2] - az, u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue; const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (D[0] * qx + D[1] * qy + D[2] * qz) / det; if (v < 0 || u + v > 1) continue; if ((e2x * qx + e2y * qy + e2z * qz) / det > 0) return true;
    }
    return false;
  }
  plane(px, py, y = 0) { const [o, d] = this.ray(px, py), t = (y - o[1]) / d[1]; return this.local([o[0] + d[0] * t, y, o[2] + d[2] * t]); }

  // ---------- pohyb v čase ----------
  tween(dur, fn, e = ease.io, delay = 0) { if (this.reduced) { fn(1, 1); this.shadowDirty = true; this.need(); return Promise.resolve(); } return new Promise((done) => { this.tweens.add({ t0: null, dur: Math.max(1, dur), fn, e, delay, done }); this.need(); }); }
  marks(d) { const gl = this.gl; this.marksData.set(d); gl.bindTexture(gl.TEXTURE_2D, this.tMarks); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 8, 8, gl.RGBA, gl.UNSIGNED_BYTE, this.marksData); this.need(); }
  puff(p, { kind = 0, life = 1.1, s0 = 0.12, s1 = 0.5, sy = 1, col = [0.62, 0.6, 0.55], a = 0.55, rise = 0.5, drift: dr0 = [0, 0, 0], g = 0, delay = 0, fade = 1, spin = 1.2, up = false, flat = false } = {}) {
    p = this.world(p); const drift = this.world(dr0), r0 = up ? 0 : Math.random() * 6.28, dr = up ? 0 : (Math.random() - 0.5) * spin; this.fx.push({ kind, life, delay, up, flat, seed: Math.random() * 9, at: (k) => ({ p: [p[0] + drift[0] * k, p[1] + rise * (g ? k : ease.out(k)) + drift[1] * k - g * k * k, p[2] + drift[2] * k], s: mix(s0, s1, ease.out(k)), sy, r: r0 + dr * k, c: [...col, a * Math.pow(1 - k, fade)] }) }); this.wake();
  }

  // ---------- smyčka ----------
  need() { this.dirty = true; this.wake(); }
  wake() { if (!this.raf && !this.lost && !this.asleep && this.plan && !document.hidden) this.raf = requestAnimationFrame((t) => this.frame(t)); }
  get alive() { return !this.reduced && (this.fires.size > 0 || (this.free ? this.room ? this.rooms[this.room].flames.length > 0 : this.flameOn.some((x) => x) : false)); } // hoří něco, co je vidět?
  frame(t) {
    this.raf = 0; if (this.lost) return; this.time = t / 1000;
    if (this.tweens.size) { this.dirty = true; this.shadowDirty = true; for (const w of [...this.tweens]) { w.t0 ??= t; if (t - w.t0 < w.delay) continue; const k = clamp((t - w.t0 - w.delay) / w.dur); w.fn(w.e(k), k); if (k >= 1) { this.tweens.delete(w); w.done(); } } }
    const moving = this.tweens.size > 0; if (this.pulse && !this.reduced) this.dirty = true; if (moving) this.pace(t); else this.lastT = 0;
    if (this.dirty || this.fx.length || t - (this.lastFlame || 0) > 30) { this.lastFlame = t; this.render(); }
    if (moving || this.fx.length || this.pulse || this.alive) this.wake();
  }
  targets() { // plátna mimo obraz: vyhlazované, hotový obraz s hloubkou, zrcadlo podlahy
    const gl = this.gl, W = this.cv.width, H = this.cv.height; if (this.rt && this.rt.W === W && this.rt.H === H) return this.rt; const o = this.rt; if (o) { for (const k of ['f', 'g', 'r', 'b']) gl.deleteFramebuffer(o[k]); gl.deleteRenderbuffer(o.c); gl.deleteRenderbuffer(o.d); gl.deleteRenderbuffer(o.rd); for (const k of ['t', 'z', 'rt', 'bt', 'bz']) gl.deleteTexture(o[k]); }
    const R = this.rt = { W, H, RW: Math.max(64, Math.round(W / 4)), RH: Math.max(64, Math.round(H / 4)) }, n = Math.min(W / this.w > 1.6 ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES)), rb = (fmt, w, h, s) => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); s ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, fmt, w, h) : gl.renderbufferStorage(gl.RENDERBUFFER, fmt, w, h); return b; }, tex = (fmt, w, h, f, lv = 1) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, lv, fmt, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, lv > 1 ? gl.LINEAR_MIPMAP_LINEAR : f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
    R.c = rb(gl.RGBA8, W, H, n); R.d = rb(gl.DEPTH_COMPONENT24, W, H, n); R.t = tex(gl.RGBA8, W, H, gl.LINEAR); R.z = tex(gl.DEPTH_COMPONENT24, W, H, gl.NEAREST); R.bt = tex(gl.RGBA8, W, H, gl.NEAREST); R.bz = tex(gl.DEPTH_COMPONENT24, W, H, gl.NEAREST); R.lv = 4; R.rt = tex(gl.RGBA8, R.RW, R.RH, gl.LINEAR, R.lv); R.rd = rb(gl.DEPTH_COMPONENT24, R.RW, R.RH, 0);
    const fb = (fn) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); fn(); return f; };
    R.f = fb(() => { gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, R.c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, R.d); }); R.g = fb(() => { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R.t, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, R.z, 0); }); R.b = fb(() => { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R.bt, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, R.bz, 0); }); R.r = fb(() => { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R.rt, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, R.rd); }); return R;
  }
  render() {
    const gl = this.gl, R = this.targets();
    if (this.dirty) {
      const w = R.w = Math.round(R.W * this.res), h = R.h = Math.round(R.H * this.res); // uprostřed rychlého průletu stačí hrubší obraz
      this.dirty = false; if (this.stale?.size && !this.room && !this.tweens.size) { for (const k of [...this.stale]) this.peek(k); this.dirty = false; } if (this.sunDirty) { this.drawSun(); this.sunDirty = false; } if (this.shadowDirty) { this.drawShadow(); this.drawAO(); this.shadowDirty = false; }
      const VP = this.VP = this.viewProj(), mirror = this.far > 0.6 && this.free, still = !this.free && !this.cam.shake;
      if (mirror) { // zrcadlo leštěné podlahy
        const F = ident(); F[5] = -1; F[13] = 2 * FY; const MV = mul(VP, F), eye = this.eye; gl.bindFramebuffer(gl.FRAMEBUFFER, R.r); gl.viewport(0, 0, R.RW, R.RH); gl.clearColor(0.2, 0.14, 0.09, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.eye = [eye[0], 2 * FY - eye[1], eye[2]]; gl.frontFace(gl.CW); this.scene(MV, 1, R.RW, R.RH); gl.frontFace(gl.CCW); this.eye = eye; gl.bindTexture(gl.TEXTURE_2D, R.rt); gl.generateMipmap(gl.TEXTURE_2D);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.f); gl.viewport(0, 0, w, h); gl.clearColor(0.03, 0.02, 0.015, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); 
      const copy = (a, b) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b); gl.blitFramebuffer(0, 0, R.W, R.H, 0, 0, R.W, R.H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, R.W, R.H, 0, 0, R.W, R.H, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, R.f); };
      if (still) { // u stolu: místnost se kreslí znovu, jen když se změní pohled nebo světlo
        const key = [...VP, this.far, this.dim, this.sun, this.expo ?? 1, this.flash, this.lampK ?? 1, this.roomTurn || 0, ...this.flameOn].join(); const had = R.key === key; if (!had) { const again = this.twice === key; this.shade = again ? 0 : this.dusk; this.scene(VP, 0, R.W, R.H, 'pozadi'); if (again) { copy(R.f, R.b); R.key = key; } this.twice = key; } if (R.key === key && (had || this.dusk > 0)) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.useProgram(this.pBg.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.bt); gl.uniform1i(this.pBg.u.uT, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, R.bz); gl.uniform1i(this.pBg.u.uZ, 1); gl.uniform1f(this.pBg.u.uK, 1 - this.dusk); gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.activeTexture(gl.TEXTURE0); gl.depthFunc(gl.LEQUAL); }
        this.scene(VP, 0, R.W, R.H, 'deska');
      } else { this.scene(VP, 0, w, h); this.beams(VP); }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.g); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); this.onframe?.(VP);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, R.W, R.H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.useProgram(this.pQ.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.t); gl.uniform1i(this.pQ.u.uT, 0); gl.uniform2f(this.pQ.u.uK, R.w / R.W / R.W, R.h / R.H / R.H); gl.uniform1f(this.pQ.u.uVig, this.vignette ?? 0.42); gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.drawFx(this.VP, R);
  }
  scene(VP, mirror, W, H, part = '') {
    const gl = this.gl, k = this.far; gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true); if (part === 'deska') { this.common(this.pMen, VP, 1, 0, W, H); this.men(this.pMen.u); return; }
    if (!mirror) this.depthFirst(VP, part); this.common(this.pRoom, VP, k, mirror, W, H); const u = this.pRoom.u; if (part && u.uSpot) { gl.uniform4fv(u.uSpot, new Float32Array(12)); gl.uniform1f(u.uDusk, this.shade || 0); } gl.uniformMatrix4fv(u.uM, false, ident()); draw(gl, this.m['room' + this.room]); draw(gl, this.m['outer' + this.room]); const glass = [];
    for (const n in this.things) { const i = this.things[n]; if (i.hide || i.room !== this.room || (mirror && !MIRROR.test(n))) continue; if (i.alpha) { glass.push(n); continue; } this.thing(u, n); }
    if (!mirror && !part && !this.room) { this.common(this.pMen, VP, 1, mirror, W, H); this.men(this.pMen.u); }
    if (glass.length && !mirror) { this.common(this.pRoom, VP, k, mirror, W, H); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); for (const n of glass) { gl.uniform1f(u.uAlpha, this.things[n].alpha); this.thing(u, n); } gl.depthMask(true); gl.disable(gl.BLEND); }
  }
  photo(g, { size = 192, yaw = 0, pitch = 0.2, fov = 0.42 } = {}) { // jediný předmět na průhledném pozadí
    const gl = this.gl, S = size * 2, m = mesh(gl, g), lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < g.v.length; i += 10) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], g.v[i + k]); hi[k] = Math.max(hi[k], g.v[i + k]); }
    if (this.shadowDirty) { this.drawSun(); this.drawShadow(); this.drawAO(); this.sunDirty = this.shadowDirty = false; } this.targets(); const at = [0, 6.5, 0.5], c = lo.map((v, k) => (v + hi[k]) / 2), M = trans(at[0] - c[0], at[1] - c[1], at[2] - c[2]), n = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const P0 = (d) => mul(perspective(fov, 1, 0.5, 60), lookAt(at.map((v, i) => v + n[i] * d), at, [0, 1, 0])), wide = (d) => { const vp = mul(P0(d), M), e = [9, -9, 9, -9]; for (let i = 0; i < g.v.length; i += 10) { const q = project(vp, [g.v[i], g.v[i + 1], g.v[i + 2]]); e[0] = Math.min(e[0], q[0]); e[1] = Math.max(e[1], q[0]); e[2] = Math.min(e[2], q[1]); e[3] = Math.max(e[3], q[1]); } return e; };
    let a = 2, b = 24; for (let i = 0; i < 12; i++) { const d = (a + b) / 2, e = wide(d); if (e[1] - e[0] > 1.88 || e[3] - e[2] > 1.88) a = d; else b = d; } const e = wide(b), F = perspective(fov, 1, 0.5, 60); F[8] = (e[0] + e[1]) / 2; F[9] = (e[2] + e[3]) / 2; const eye = at.map((v, i) => v + n[i] * b), VP = mul(F, lookAt(eye, at, [0, 1, 0]));
    const C = gl.createRenderbuffer(), D = gl.createRenderbuffer(), f = gl.createFramebuffer(), t = gl.createTexture(), f2 = gl.createFramebuffer(), ms = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); gl.bindRenderbuffer(gl.RENDERBUFFER, C); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.RGBA8, S, S); gl.bindRenderbuffer(gl.RENDERBUFFER, D); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH_COMPONENT24, S, S);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, C); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, D); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, S, S); gl.bindFramebuffer(gl.FRAMEBUFFER, f2); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, S, S); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); const old = [this.eye, this.dim, this.sun]; this.eye = eye; this.dim = 1; this.common(this.pRoom, VP, 1, 1, S, S); const u = this.pRoom.u; gl.uniform3fv(u.uLamp, [at[0] - 3, at[1] + 7, at[2] + 5]); gl.uniform3fv(u.uLampCol, [2.5, 2.2, 1.8]); gl.uniform3fv(u.uCandL, [at[0] + 4, at[1] + 1.5, at[2] + 4]); gl.uniform3fv(u.uCandR, [at[0] - 5, at[1] + 1, at[2] + 3]); gl.uniform3fv(u.uCandCol, [1.5, 1.2, 0.9]); gl.uniform1f(u.uFloorY, -99); gl.uniform1f(u.uLit, 0.07); gl.uniformMatrix4fv(u.uM, false, M); draw(gl, m);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f2); gl.blitFramebuffer(0, 0, S, S, 0, 0, S, S, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, f2); const px = new Uint8Array(S * S * 4); gl.readPixels(0, 0, S, S, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null); [this.eye, this.dim, this.sun] = old;
    for (const x of [C, D]) gl.deleteRenderbuffer(x); gl.deleteFramebuffer(f); gl.deleteFramebuffer(f2); gl.deleteTexture(t); gl.deleteVertexArray(m.vao);
    const big = document.createElement('canvas'), o = document.createElement('canvas'); big.width = big.height = S; o.width = o.height = size; const im = new ImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = ((S - 1 - y) * S + x) * 4, j = (y * S + x) * 4, A = px[i + 3] || 1; for (let k = 0; k < 3; k++) im.data[j + k] = Math.min(255, px[i + k] * 255 / A); im.data[j + 3] = px[i + 3]; } big.getContext('2d').putImageData(im, 0, 0); const c2 = o.getContext('2d'); c2.imageSmoothingQuality = 'high'; c2.drawImage(big, 0, 0, size, size); return o;
  }
  depthFirst(VP, part) { const gl = this.gl, u = this.pZ.u, d = (m, n = m.n) => { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, n, m.type, 0); }; gl.useProgram(this.pZ.p); gl.colorMask(false, false, false, false); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uM, false, ident()); const A = this.m['room' + this.room], B = this.m['outer' + this.room]; if (!part && !this.spin && !this.room) d(this.m.board); d(A, A.solid); d(B, B.solid); for (const n in this.things) { const i = this.things[n], m = this.m[i.mesh]; if (i.hide || i.alpha || i.room !== this.room || !m.solid) continue; gl.uniformMatrix4fv(u.uM, false, this.pose(n)); d(m, m.solid); } gl.colorMask(true, true, true, true); }
  pose(n) { const i = this.things[n]; let T = this.where(n); if (i.hinge) T = mul(T, rot(i.hinge * (this.doors ?? 1) * 1.95, 0, 1, 0)); if (i.open) T = mul(T, rot(i.open, 1, 0, 0)); return T; }
  thing(u, n) { const gl = this.gl, i = this.things[n]; gl.uniformMatrix4fv(u.uM, false, this.pose(n)); gl.uniform1f(u.uGlow, i.glow); gl.uniform1f(u.uLit, i.lit || 0); if (i.view && u.uWay) { const v = this.views?.[i.view], t = this.way.k === i.view ? this.way.t : 0, a = 288 / 600, A = this.w / this.h; gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, v ? v.t : null); gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, t ? this.nx.t : null); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uView, 9); gl.uniform1i(u.uNext, 10); gl.uniform4f(u.uWay, t, clamp(t * 4), Math.min(1, a / A), Math.min(1, A / a)); } draw(gl, this.m[i.mesh]); }
  common(P, VP, k, mirror, W, H) {
    const gl = this.gl, u = P.u, d = this.dim, Q = this.rooms[this.room], lamp = Q.lamp || LAMP; gl.useProgram(P.p); const f = this.reduced ? 1 : 0.94 + 0.06 * Math.sin(this.time * 3.1);
    gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uSM, false, this.SM); gl.uniformMatrix4fv(u.uSun, false, this.SUNM); gl.uniform3fv(u.uEye, this.eye); gl.uniform3fv(u.uLamp, lamp); gl.uniform3fv(u.uLampCol, [1.0, 0.84, 0.62].map((x) => x * d * (this.lampK ?? 1) * (Q.lampK ?? 1) * 1.9)); gl.uniform1f(u.uWinX, this.plan.N ? 28 : 31); gl.uniform3fv(u.uSunDir, SUN); gl.uniform3fv(u.uSunCol, [1.0, 0.83, 0.58].map((x) => x * d * (P === this.pMen ? k * this.far ** 2 : k) * this.sun * Q.sun * 2.2));
    const on = this.room ? [1, 1, 1, 1, 1, 1] : this.flameOn, cl = (on[0] + on[1] + on[2]) / 3, cr = (on[3] + on[4] + on[5]) / 3; if (u.uCandL) { gl.uniform3fv(u.uCandL, Q.light[0]); gl.uniform3fv(u.uCandR, Q.light[1]); gl.uniform1f(u.uGild, Q.gild); { const n = new Float32Array(16); if (!this.room) this.plan.angels.forEach((M4, i) => { const h = this.plan.niches.find((q) => Math.abs(q[0] - M4[12]) < 0.1 && Math.abs(q[1] - M4[13]) < 0.1), a = h[1] - 0.45, b = h[2] + this.plan.nr + 0.6; n.set([M4[12], (a + b) / 2, (b - a) / 2, this.night[i]], i * 4); }); gl.uniform4fv(u.uNight, n); } gl.uniform3fv(u.uCandCol, [1, 0.56, 0.22].map((x) => x * f * 1.5 * (cl + cr) / 2 * (0.4 + 0.6 * k))); gl.uniform4fv(u.uBox, Q.boxes); gl.uniform1i(u.uBoxN, Q.boxN); }
    gl.uniform4fv(u.uA, this.uA); gl.uniform4fv(u.uB, this.uB); gl.uniform1f(u.uDim, d * k); gl.uniform1f(u.uTime, this.reduced ? 0 : this.time); gl.uniform1f(u.uFlash, this.flash); gl.uniform1f(u.uExpo, this.expo ?? 1); gl.uniform1f(u.uMirror, mirror || (this.flat ? 1 : 0)); gl.uniform1f(u.uFloorY, this.flat ? -99 : FY); gl.uniform2f(u.uRes, W, H);
    [[this.tGrain, u.uGrain], [this.tDecal, u.uDecal], [this.tFloor, u.uFloor], [this.tBoard, u.uBoard], [this.ao.t, u.uAO], [this.tMarks, u.uMarks], [this.shadow.t, u.uShadow], [this.sunMap.t, u.uSunMap], [mirror || this.flat ? null : this.rt.rt, u.uRefl]].forEach(([t, loc], i) => { if (!loc) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, i); }); gl.activeTexture(gl.TEXTURE0);
    if (u.uSpot) { gl.uniform4fv(u.uSpot, this.spots); gl.uniform1f(u.uDusk, this.dusk); }
    gl.uniform1f(u.uGlow, 0); gl.uniform1f(u.uAlpha, 1); gl.uniform1f(u.uLit, 0); gl.uniform1f(u.uHeat, 0); gl.uniform3f(u.uGlowCol, 1, 0.76, 0.36);
  }
  men(u) {
    const gl = this.gl; gl.uniformMatrix4fv(u.uM, false, rot(this.spin, 0, 1, 0)); draw(gl, this.m.board); const fade = [];
    const one = (p) => { const s = SIDES[p.side], g = p.grey || 0, G = (c) => { const l = (c[0] + c[1] + c[2]) / 3; return c.map((v) => mix(v, l * 0.7, g)); }; gl.uniform3fv(u.uBody, G(s.body)); gl.uniform3fv(u.uTrim, G(s.trim)); gl.uniform3fv(u.uFace, G(s.face)); gl.uniform3fv(u.uAccent, p.chip || s.accent); gl.uniform1f(u.uGlow, p.glow || 0); gl.uniform1f(u.uAlpha, p.alpha ?? 1); gl.uniform1f(u.uHeat, p.heat || 0); this.parts(p, (m, M4) => { gl.uniformMatrix4fv(u.uM, false, M4); draw(gl, m); }, u); };
    for (const p of this.pieces.values()) { if (p.off) continue; (p.alpha ?? 1) < 0.999 ? fade.push(p) : one(p); }
    if (fade.length) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); fade.forEach(one); gl.disable(gl.BLEND); }
  }
  parts(p, fn, u = null) { // z čeho se figura skládá
    if (p.W) { fn(this.m[p.type], p.W); return; } const lift = p.chip ? 0.05 : 0, RS = rot(this.spin, 0, 1, 0), T = mul(RS, trans(p.x, p.y || 0, p.z)), face = -this.spin; if (p.chip) fn(this.m.chip, chain(RS, trans(p.x, p.chipY || 0, p.z), scale(p.chipS ?? 1)));
    let B = mul(T, trans(0, lift, 0)); if (p.tilt) B = mul(B, rot(p.tilt, ...(p.tiltAxis || [0, 0, 1]))); B = mul(B, rot(face + (p.spin || 0), 0, 1, 0)); const s = (p.scale ?? 1) * 1.1; if (s !== 1) B = mul(B, scale(s)); if (p.sx) B = mul(B, scale(1 + p.sx, 1 - p.sx, 1 + p.sx)); fn(this.m[p.type], B);
    if (p.seal) fn(this.m.seal, chain(T, rot(face, 0, 1, 0), trans(0.3, 0.02 + lift, 0.3), scale(p.sealS ?? 1)));
    if (p.chain) for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; fn(this.m.link, chain(B, trans(Math.cos(a) * 0.29, 0.36 + Math.sin(a * 2) * 0.05, Math.sin(a) * 0.27), rot(-a, 0, 1, 0), rot(i % 2 ? Math.PI / 2 : 0.3, 0, 0, 1))); }
  }
  drawShadow() {
    const gl = this.gl, P = this.pSh; this.SM = mul(perspective(0.86, 1, 6, 24), lookAt(LAMP, [0, 0, 0], [0, 0, -1])); this.depthPass(this.shadow, this.SM, 1.4, 2.6); gl.uniformMatrix4fv(P.u.uM, false, ident());
    if (!this.room) for (const p of this.pieces.values()) if (!p.off && (p.alpha ?? 1) > 0.4) this.parts(p, (m, M4) => { gl.uniformMatrix4fv(P.u.uM, false, M4); draw(gl, m); }); if (this.free && !this.room) for (const k of ['hodiny']) if (!this.things[k].hide) { gl.uniformMatrix4fv(P.u.uM, false, this.where(k)); draw(gl, this.m[this.things[k].mesh]); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  drawSun() {
    const gl = this.gl, P = this.pSh, c = [0, 3, 0], E = this.plan.N ? 26 : 31; this.SUNM = mul(ortho(-E, E, -20, 24, 5, 95), lookAt(c.map((v, i) => v + SUN[i] * 50), c, [0, 1, 0])); this.depthPass(this.sunMap, this.SUNM, 1.5, 3); gl.uniformMatrix4fv(P.u.uM, false, ident()); draw(gl, this.m['room' + this.room]);
    for (const k in this.things) { const i = this.things[k]; if (i.hide || i.alpha || i.room !== this.room) continue; gl.uniformMatrix4fv(P.u.uM, false, this.pose(k)); draw(gl, this.m[i.mesh]); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  depthPass(t, M4, a, b) { const gl = this.gl, P = this.pSh; gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, t.size, t.size); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.colorMask(false, false, false, false); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(a, b); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uSM, false, M4); }
  drawAO() {
    const gl = this.gl, P = this.pAO, u = P.u, H = PA.HALF; gl.bindFramebuffer(gl.FRAMEBUFFER, this.ao.f); gl.viewport(0, 0, this.ao.size, this.ao.size); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ZERO); gl.useProgram(P.p); gl.bindVertexArray(this.quad);
    for (const p of this.pieces.values()) { if (p.off || p.W) continue; const k = clamp(1 - (p.y || 0) * 1.6) * (p.alpha ?? 1) * 0.72; gl.uniform4f(u.uQ, p.x / H, -p.z / H, 0.76 / H, 0.76 / H); gl.uniform1f(u.uK, k); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  fxOn(VP, test, R) { const gl = this.gl, u = this.pFx.u; gl.useProgram(this.pFx.p); gl.bindVertexArray(this.quad); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform1f(u.uT, this.reduced ? 0 : this.time); gl.uniform1f(u.uTest, test); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, test ? R.z : null); gl.uniform1i(u.uDepth, 0); if (test) gl.uniform2f(u.uK, R.w / R.W / R.W, R.h / R.H / R.H); return u; }
  one(u, o, X, Y, r, c, kind, seed) { const gl = this.gl; gl.uniform3fv(u.uO, o); gl.uniform3fv(u.uX, X); gl.uniform3fv(u.uY, Y); gl.uniform1f(u.uRot, r); gl.uniform4fv(u.uCol, c); gl.uniform1f(u.uKind, kind); gl.uniform1f(u.uSeed, seed); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  beams(VP) { // sloupy světla z oken
    if (!this.free || this.room || this.sun < 0.05 || this.far < 0.6) return; const gl = this.gl, u = this.fxOn(VP, 0), z = norm(this.eye.map((v, i) => v - [0, 6, -4][i])), k = this.sun * this.dim;
    for (const [zz, w, a] of [[1.98, 1.7, 0.2], [10.98, 1.7, 0.15], [-7.02, 1.5, 0.16]]) { const s = [this.plan.N ? -28 : -31, 17, zz], L = 27, mid = s.map((v, i) => v - SUN[i] * L), side = norm(cross(SUN, z)), e = this.eye.map((v, i) => v - mid[i]), t = e[0] * SUN[0] + e[1] * SUN[1] + e[2] * SUN[2], far = Math.hypot(...e.map((v, i) => v - SUN[i] * t)); /* oko uvnitř sloupu by vidělo jen mlhu */ this.one(u, mid, side.map((v) => v * w * 1.5), SUN.map((v) => v * L), 0, [1, 0.82, 0.55, a * k * clamp((far - 2) / 6)], 4, zz + 20); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
  }
  drawFx(VP, R) {
    const rm = this.room, list = rm ? this.rooms[rm].flames : this.plan.flames, fade = rm ? clamp((this.time - (this.since || 0)) * 4) : 1, flames = this.free && (rm ? list.length : this.flameOn.some((x) => x > 0.02)); if (!this.fx.length && !flames && !this.fires.size) return; const gl = this.gl, u = this.fxOn(VP, 1, R), V = this.V, X = [V[0], V[4], V[8]], Y = [V[1], V[5], V[9]], U = [0, 1, 0], m = (v, s) => v.map((x) => x * s), now = this.time;
    if (flames) list.forEach((p, i) => { const k = rm ? fade : this.flameOn[i]; if (k < 0.02) return; const h = 0.42 * k * (this.reduced ? 1 : 0.95 + 0.07 * Math.sin(now * 9 + i * 2.1)), o = [p[0], p[1] + h * 0.92, p[2]]; this.one(u, o, m(X, 3.1), m(Y, 3.1), 0, [1, 0.56, 0.2, 0.30 * k], 1, i); this.one(u, o, m(X, 0.85), m(Y, 0.85), 0, [1, 0.7, 0.36, 0.5 * k], 1, i); this.one(u, o, m(X, h * 0.46), m(U, h), 0, [1, 1, 1, this.reduced ? 0 : 0.5], 3, i * 3.7); });
    for (const f of this.fires.values()) { if ((f.room || 0) !== rm || (f.lobby && !this.free)) continue; const s = f.s ?? 1, q = this.world(f.p); if (!f.a) continue; this.one(u, [q[0], q[1] + 0.42 * s, q[2]], m(X, 0.9 * s), m(Y, 0.9 * s), 0, [1, 0.42, 0.1, 0.5 * f.a], 1, 0); this.one(u, [q[0], q[1] + 0.5 * s * (f.h || 1), q[2]], m(X, 0.44 * s), m(U, 0.56 * s * (f.h || 1)), 0, [1, 1, 1, f.a], 6, f.seed); }
    for (const f of [...this.fx]) { f.t0 ??= now; const k = (now - f.t0 - (f.delay || 0)) / f.life; if (k < 0) continue; if (k >= 1) { this.fx.splice(this.fx.indexOf(f), 1); continue; } const o = f.at(k), a = f.flat ? [1, 0, 0] : X, b = f.flat ? [0, 0, -1] : f.up ? U : Y; this.one(u, o.p, m(a, o.s), m(b, o.s * (o.sy || 1)), o.r || 0, o.c, f.kind, f.seed || 0); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
  }
}
