// Jeviště: vykresluje baziliku i šachovnici. Obraz se překreslí jen tehdy, když se něco pohne; plameny a jiskry se kladou přes hotový obraz.
// Svět má jednotky šachovnice (kamera, partie). Loď i vedlejší místnosti mají souřadnice vlastní: F[r] převádí místnost r do světa, Fi zpátky, -1 je stůl.
import { ident, mul, trans, rot, scale, chain, perspective, ortho, lookAt, invert, project, mix, clamp, norm, sub, cross, split, between } from './mat.js?v=77';
import { Mesh, STRIDE } from './shapes.js?v=77';
import { buildMen, M, HEIGHT } from './men.js?v=77';
import { program, mesh, draw, texture, depthTarget, colorTarget } from './gl.js?v=77';
import * as SH from './shaders.js?v=77';
import * as PA from './paint.js?v=77';
import { build, plan, RMATS, FY, TF } from './nave.js?v=77';
import { STOLEC } from './stolec.js?v=77';

const lin = (hex) => [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
export const ease = { io: (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, out: (t) => 1 - Math.pow(1 - t, 3), in: (t) => t * t * t, sine: (t) => 0.5 - Math.cos(t * Math.PI) / 2, lin: (t) => t, back: (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2) };
export const SIDES = {
  w: { body: lin('#e8d8b4'), trim: lin('#d8a23c'), face: lin('#c79a74'), accent: lin('#a3201a') },
  b: { body: lin('#2a2027'), trim: lin('#d8a23c'), face: lin('#8e2c20'), accent: lin('#b3261c') },
};
const MATS = { [M.BODY]: ['#ffffff', 0.3, 0, 0.55], [M.GOLD]: ['#d8a23c', 0.26, 0.9, 0], [M.DARK]: ['#1c1210', 0.6, 0, 0.1], [M.ACCENT]: ['#a3201a', 0.35, 0, 0.6], [M.STEEL]: ['#c3c6c8', 0.26, 0.9, 0], [M.FACE]: ['#c79a74', 0.5, 0, 0.1], 36: ['#ffffff', 0.2, 0, 0.55] };
const SUN = norm([-0.74, 0.56, 0.40]), LAMP = [-2.6, 13.5, 4.2], NOWHERE = new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 1]); // NOWHERE: mimo mapu stínů, tedy bez stínu
const into = (M, [x, y, z], w = 1) => [0, 1, 2].map((r) => M[r] * x + M[4 + r] * y + M[8 + r] * z + M[12 + r] * w);
// Trojúhelníky s malbou (mohou být průhledné) na konec, aby se zbytek dal nejdřív nakreslit jen do hloubky
function solidFirst(g) { const a = [], b = []; for (let i = 0; i < g.i.length; i += 3) { const m = Math.round(g.v[g.i[i] * 10 + 8]); (m === 28 || m === 30 || m === 31 ? b : a).push(g.i[i], g.i[i + 1], g.i[i + 2]); } g.i = a.concat(b); return a.length; }
const MIRROR = /^(stolec|svic|den|stul|pult|svitek|dvere|prapor)/; // co je vidět v leštěné podlaze
export const sqX = (s) => (s & 7) - 3.5, sqZ = (s) => 3.5 - (s >> 3);

export class Stage {
  constructor(canvas, { reduced = false, quality = 1, onQuality = null } = {}) {
    this.cv = canvas; this.reduced = reduced; this.quality = quality; this.onQuality = onQuality;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.pieces = new Map(); this.tweens = new Set(); this.fx = []; this.fires = new Map(); this.things = {}; this.hits = [];
    this.cam = { yaw: 0, pitch: 0.98, dist: 14, shiftX: 0, shiftY: 0, fov: 0.42, shake: 0 }; this.inset = { l: 0, t: 0, r: 0, b: 0 };
    this.far = 1; this.flash = 0; this.spin = 0; this.spots = new Float32Array(12); this.dusk = 0; this.time = 0; this.res = 1; this.dim = 1; this.sun = 1; this.candle = 1; this.marksData = new Uint8Array(256); this.free = null; this.room = 0; this.ajar = {}; this.seen = []; this.sunOld = new Set(); this.night = [0, 0, 0, 0]; this.pulse = 0; this.w = this.h = 1;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; const th = this.things; this.own = this.tDecal = this.rt = this.tFresco = null; this.sunMaps = []; this.lampMaps = {}; this.init(); this.furnish(this.plan.N); for (const k in th) if (this.things[k]) Object.assign(this.things[k], { hide: th[k].hide, move: th[k].move, lit: th[k].lit }); this.raf = 0; this.resize(); this.onrestore?.(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.need(); });
  }
  async load() { // písma a kresby, bez kterých by se nápisy namalovaly špatně
    await Promise.race([Promise.all(PA.FONTS.map((f) => document.fonts.load(f, 'Aěščř'))), new Promise((r) => setTimeout(r, 1800))]).catch(() => {});
    this.pics = await PA.pictures(STOLEC); this.init();
  }
  init() {
    const gl = this.gl; this.pMen = program(gl, SH.VS, SH.FS, 'figury'); this.pRoom = program(gl, SH.VS, '#define ROOM\n' + SH.FS, 'bazilika'); this.pSh = program(gl, SH.VS_SH, SH.FS_SH, 'stín'); this.pZ = program(gl, SH.VS_Z, SH.FS_SH, 'hloubka'); this.pAO = program(gl, SH.VS_AO, SH.FS_AO, 'ao'); this.pQ = program(gl, SH.VS_Q, SH.FS_Q, 'obraz'); this.pBg = program(gl, SH.VS_Q, SH.FS_BG, 'pozadí'); this.pFx = program(gl, SH.VS_FX, SH.FS_FX, 'jevy');
    this.rt = null; this.shadow = depthTarget(gl, 2048); this.sunMaps = []; this.SUNM = []; this.ao = colorTarget(gl, 512); this.m = {}; const g = this.shape = buildMen(); for (const k in g) this.m[k] = mesh(gl, g[k]); { const far = buildMen(0.26); for (const k of 'KQRBNCP') this.m['~' + k] = mesh(gl, far[k]); } // zdálky jsou figury jen pár bodů vysoké, stačí jim hrubší tvar
    const b = new Mesh(), H = PA.HALF, up = [0, 1, 0]; b.quad(b.vert([-H, 0, H], up, [0, 0], 36), b.vert([H, 0, H], up, [1, 0], 36), b.vert([H, 0, -H], up, [1, 1], 36), b.vert([-H, 0, -H], up, [0, 1], 36)); this.m.board = mesh(gl, b);
    this.tBoard = texture(gl, PA.board(2048), { aniso: 16 }); this.tFloor = texture(gl, PA.floor(2048), { aniso: 16, wrap: gl.REPEAT });
    { const n = PA.grain(512), t = this.tGrain = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 512, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, n.data); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.REPEAT); }
    this.tMarks = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tMarks); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 8, 8); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 8, 8, gl.RGBA, gl.UNSIGNED_BYTE, this.marksData); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    const q = gl.createBuffer(); this.quad = gl.createVertexArray(); gl.bindVertexArray(this.quad); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    this.uA = new Float32Array(256); this.uB = new Float32Array(256); for (const [k, [c, r, m, ct, th]] of [...Object.entries(MATS), ...Object.entries(RMATS)]) { this.uA.set([...lin(c), r], k * 4); this.uB.set([m, ct, 0, th || 0], k * 4); }
    this.shadowDirty = this.sunDirty = true;
  }
  // ---------- místnost ----------
  set sunDirty(v) { this.sunOld = new Set(v ? [0, 1, 2, 3, 4] : []); } // ve kterých místnostech se má stín slunce spočítat znovu
  get sunDirty() { return this.sunOld.size > 0; }
  out(r, p) { return into(this.F[r], p); } // z místnosti do světa
  back(r, p) { return into(this.Fi[r], p); } // ze světa do místnosti
  furnish(N = false) { // N = telefon na výšku
    const gl = this.gl, P = this.plan = plan(N), at = this.at ||= PA.atlas(PA.pictureList(this.pics)), r = build(at.uv, at.asp, P); this.tDecal ||= texture(gl, at.canvas, { aniso: 8, pre: true });
    this.F = { '-1': ident(), 0: P.M0 }; P.frames.forEach((f, i) => { if (f) this.F[i] = mul(P.M0, f); }); this.Fi = {}; for (const k in this.F) this.Fi[k] = invert(this.F[k]);
    for (const k of this.own || []) { gl.deleteVertexArray(this.m[k].vao); delete this.m[k]; } this.own = []; const lit = new Map((this.rooms || []).flatMap((q) => q.flames.map((f) => [f.k, f.on]))), old = this.things; this.rooms = []; this.things = {}; this.hits = r.hits; this.up('table', r.table); r.rooms.forEach((q, i) => this.settle(i, q, lit));
    for (const k in r.items) { const i = r.items[k]; this.up('v_' + k, i.meshData); const o = old[k]; this.things[k] = { move: null, glow: 0, lit: 0, ...i, meshData: null, mesh: 'v_' + k, ...(o ? { hide: o.hide, lit: o.lit } : {}) }; }
    this.sunDirty = this.shadowDirty = true; this.need(); (this.asks || []).forEach((a, i) => a && this.behind(i, a.view)); // krypta a kaple se postaví znovu
  }
  // Místnost za dveřmi na klíč (0 krypta, 1 kaple). Postaví se, až když je odemčená, a znovu pokaždé, když se v ní něco změní; view = jak právě vypadá
  async behind(i, view) {
    const my = (this.asks ||= [])[i] = { view }, k = 3 + i, B = await import('./behind.js?v=77'), pic = await B.prepare(i, Math.min(this.w, this.h) < 500, !this.tFresco?.[i]); if (this.asks[i] !== my || this.lost) return;
    const Q = this.plan['R' + k], had = this.rooms[k].ready; this.tFresco ||= []; if (!this.tFresco[i]) { this.tFresco[i] = texture(this.gl, pic.canvas, { aniso: 8 }); pic.canvas.width = pic.canvas.height = 1; }
    const q = B.build(i, pic, Q, view), dim = q.dim, w = 'zaKridla'; delete this.things[w + i]; if (q.glass) { this.up('v_' + w + i, q.glass.mesh); this.things[w + i] = { mesh: 'v_' + w + i, T: trans(...q.glass.at), room: k, fr: k, alpha: 1, move: null, glow: 0, lit: 0 }; q.glass = null; } this.settle(k, { ...q, tex: this.tFresco[i], ready: true }); this.sunOld.add(k); this.roomTurn = (this.roomTurn || 0) + 1; this.need();
    if (!had) { const r = this.rooms[k]; this.tween(700, (s) => { r.dim = dim * s; r.fade = s; }, ease.sine); } // z tmy se vynoří, neobjeví se naráz
  }
  up(k, g) { const gl = this.gl, s = solidFirst(g); if (this.m[k]) gl.deleteVertexArray(this.m[k].vao); else this.own.push(k); this.m[k] = mesh(gl, g); this.m[k].solid = s; }
  settle(i, q, lit = new Map()) { // místnost i: stěny, stíny pod věcmi a svíčky; každá svíčka patří k bližšímu ze dvou světel
    this.up('room' + i, q.static); this.up('outer' + i, q.outer); const b = new Float32Array(96); b.set(q.boxes.flat().slice(0, 96)); const far = (f, l) => Math.hypot(...f.p.map((v, j) => v - l[j])), H = this.plan.hi;
    q.flames.forEach((f) => { f.on = lit.get(f.k) ?? f.on ?? 1; f.l = far(f, q.light[0]) <= far(f, q.light[1]) ? 0 : 1; }); this.rooms[i] = { sun: 1, gild: 1, win: 31, box: [this.plan.lo, H], conch: [0, 10, -9, 8], ...q, static: null, outer: null, boxes: b, boxN: Math.min(12, q.boxes.length / 2) };
  }
  // ---------- místnosti ----------
  // Vedlejší místnosti stojí doopravdy za otvory ve zdi, takže jsou jimi z lodi vidět. Jakmile oko projde otvorem, kreslí se už jen ta, ve které hráč je.
  enterRoom(id) { if (this.room === id) return; this.room = id; this.since = this.time; this.shadowDirty = this.dirty = true; this.roomTurn = (this.roomTurn || 0) + 1; }
  through(VP) { // které místnosti jsou otvory vidět a kde na obrazovce (v poměru k ní): [místnost, x0, y0, x1, y1]
    const V = mul(VP, this.F[0]), P = this.plan, o = [], e = this.back(0, this.eye), inside = e[2] < P.zw; if (e[2] < P.zw - 2) return o;
    for (let k = 1; k < 5; k++) { if (!this.rooms[k] || (k > 2 && !(this.ajar[k] > 0.4 && this.rooms[k].ready))) continue; const g = P.gates[k], r = [-1, -1, 1, 1]; if (inside && Math.abs(e[0] - g.x) > g.r) continue;
      for (const z of [P.zw, P.zw - g.d]) { if (e[2] < z + 0.02) continue; // vidět je jen to, co je zároveň v líci zdi i na jejím rubu; co z otvoru leží za okem, se ořízne: jinak by zblízka prosvítala i místnost za vedlejším otvorem
        const c = [[-1, g.y0], [1, g.y0], [1, g.y1], [-1, g.y1]].map(([s, y]) => { const x = g.x + s * g.r; return [0, 1, 3].map((i) => V[i] * x + V[4 + i] * y + V[8 + i] * z + V[12 + i]); }), b = [9, 9, -9, -9], add = ([x, y, w]) => { b[0] = Math.min(b[0], x / w); b[1] = Math.min(b[1], y / w); b[2] = Math.max(b[2], x / w); b[3] = Math.max(b[3], y / w); };
        c.forEach((p, i) => { const q = c[(i + 1) % 4]; if (p[2] > 0.02) add(p); if (p[2] > 0.02 !== q[2] > 0.02) { const t = (0.02 - p[2]) / (q[2] - p[2]); add(p.map((v, j) => v + (q[j] - v) * t)); } }); r[0] = Math.max(r[0], b[0]); r[1] = Math.max(r[1], b[1]); r[2] = Math.min(r[2], b[2]); r[3] = Math.min(r[3], b[3]); }
      const q = r.map((v) => clamp((v + 1) / 2)); if (q[2] - q[0] > 0.0005 && q[3] - q[1] > 0.0005) o.push([k, ...q]); }
    return o;
  }
  // Projít otvorem ve zdi do místnosti `to` (0 = zpátky do lodi), jako by šel člověk: k otvoru, prahem ve výšce očí a na místo. Cestou dovnitř se dívá na to, kvůli čemu tam jde; ven od toho couvá a ohlédne se až za prahem.
  // view = kam se kamera postaví (ve světě), null = ke stolu. Otvor uprostřed čela místnosti se projde kolmo, otvor stranou nejkratší cestou.
  pass(to, view, dur = 1500, e = ease.sine) {
    const from = this.room; if (from === to) return this.fly(view, Math.min(dur, 900)); if (this.reduced || !dur || (from && to)) { this.enterRoom(to); return this.fly(view, 0); }
    const k = to || from, P = this.plan, [gx, gy, gz] = P.sill[k], S = into(this.F[k], [0, 0, to ? -1 : 1], 0), u = Math.hypot(...S), a = { sx: 0, sy: 0, expo: 1, ...(this.free || this.tableCam()) }, b = { sx: 0, sy: 0, expo: 1, ...(view || this.tableCam()) }, G = this.out(k, [gx, gy, gz]), side = Math.abs(gx) > 0.1, my = this.flight = (this.flight || 0) + 1, d0 = this.far, d1 = view ? view.far ?? 1 : 0.42;
    const way = (p, q) => sub(q, p), len = (v) => Math.hypot(...v), L1 = Math.max(0.01, len(way(a.eye, G))), L2 = Math.max(0.01, len(way(G, b.eye))), at = L1 / (L1 + L2), A = norm(way(a.eye, G)), B = norm(way(G, b.eye)), D = side ? norm(A.map((v, i) => v + B[i])) : S.map((v) => v / u), da = sub(a.at, a.eye), db = sub(b.at, b.eye), la = len(da), lb = len(db), na = norm(da), nb = norm(db);
    const H = (p, m, q, n, L, t) => { const t2 = t * t, t3 = t2 * t; return p.map((v, i) => (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * m[i] * L + (3 * t2 - 2 * t3) * q[i] + (t3 - t2) * n[i] * L); }, soft = (t) => t * t * (3 - 2 * t);
    const set = (s, t) => { const eye = s < at ? H(a.eye, A, G, D, L1, s / at) : H(G, D, b.eye, B, L2, (s - at) / (1 - at)), c = soft(to ? clamp(s / at / 0.7) : clamp((s - at) / (1 - at))), aim = norm(sub(to ? b.at : a.at, eye)), n = norm(to ? na.map((v, i) => mix(v, aim[i], c)) : aim.map((v, i) => mix(v, nb[i], c))), l = mix(la, lb, s);
      this.enterRoom(this.back(0, eye)[2] < P.zw - P.gates[k].d ? k : 0); this.far = mix(d0, d1, s); this.res = (window.devicePixelRatio || 1) * this.quality > 1.4 ? 1 - 0.3 * Math.min(1, Math.max(0, Math.sin(t * Math.PI) - 0.2) * 1.8) : 1;
      this.free = { eye, at: eye.map((v, i) => v + n[i] * l), fov: mix(a.fov, b.fov, s), sx: mix(a.sx, b.sx, s), sy: mix(a.sy, b.sy, s), near: 0.9 }; };
    return this.tween(dur, (s, t) => { if (my === this.flight) set(s, t); }, e).then(() => { if (my !== this.flight) return; this.enterRoom(to); this.free = view ? b : null; this.far = d1; this.res = 1; this.VP = null; this.need(); return true; }); // true = nikdo ho cestou nezastavil
  }
  where(k) { const i = this.things[k]; return i.W || (i.move ? mul(i.T, i.move) : i.T); } // v souřadnicích, ve kterých věc stojí (fr)
  show(k, on = true) { const i = this.things[k]; if (i && !!i.hide === on) { i.hide = !on; this.sunOld.add(i.room); this.roomTurn = (this.roomTurn || 0) + 1; this.need(); } }
  glow(group, v = 0.2) { if (this.glowing === group) return; this.glowing = group; for (const k in this.things) { const i = this.things[k]; i.glow = Math.max(i.keep || 0, group && (i.group === group || k === group) ? v : 0); } for (const p of this.pieces.values()) if (p.name) p.glow = p.name === group ? v * 1.4 : 0; this.need(); }
  hit(px, py, only = null) { // věc pod kurzorem
    const [o, d] = this.ray(px, py), R = {}; let best = null, bt = 1e9;
    for (const h of this.hits) { if ((h.room || 0) !== this.room || (only && !only(h.to))) continue; const f = h.fr ?? 0, [O, D] = R[f] ||= [into(this.Fi[f], o), into(this.Fi[f], d, 0)]; let a = 0, b = 1e9; for (let i = 0; i < 3; i++) { const t1 = (h.lo[i] - O[i]) / D[i], t2 = (h.hi[i] - O[i]) / D[i]; a = Math.max(a, Math.min(t1, t2)); b = Math.min(b, Math.max(t1, t2)); } if (a < b && a < bt) { bt = a; best = h.to; } }
    return best;
  }
  box(to) { // obdélník na obrazovce, který věc zabírá
    const VP = this.VP || this.viewProj(), r = [1e9, 1e9, -1e9, -1e9]; for (const h of this.hits) if (h.to === to && (h.room || 0) === this.room) { const V = mul(VP, this.F[h.fr ?? 0]); for (let c = 0; c < 8; c++) { const p = project(V, [c & 1 ? h.hi[0] : h.lo[0], c & 2 ? h.hi[1] : h.lo[1], c & 4 ? h.hi[2] : h.lo[2]]), x = (p[0] + 1) / 2 * this.w, y = (1 - p[1]) / 2 * this.h; r[0] = Math.min(r[0], x); r[1] = Math.min(r[1], y); r[2] = Math.max(r[2], x); r[3] = Math.max(r[3], y); } }
    return { l: r[0], t: r[1], r: r[2], b: r[3] };
  }
  carry(k, to, dur = 800, arc = 0, e = ease.io, delay = 0) { // přenese věc na jiné místo (matice v souřadnicích věci), null = zpátky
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
    const s = raw ? 0 : this.cam.shake, sh = [Math.sin(this.time * 61) * s, Math.sin(this.time * 47 + 1) * s, 0], f = this.free && !raw ? this.free : this.tableCam(), d = Math.hypot(...sub(f.eye, f.at)), near = f.near || Math.max(0.5, Math.min(4, d * 0.12)), P = perspective(f.fov, this.w / this.h, near, near + 260);
    P[8] = -(f.sx || 0); P[9] = -(f.sy || 0); this.eye = f.eye; this.P = P; this.V = lookAt(f.eye.map((x, i) => x + sh[i]), f.at, f.up || [0, 1, 0]); return mul(P, this.V);
  }
  fly(to, dur = 760, e = ease.io) { // to = { eye, at, fov, sx, sy } nebo null (ke stolu)
    const a = { expo: 1, ...(this.free || this.tableCam()) }, b = to ? { sx: 0, sy: 0, expo: 1, ...to } : null, d0 = this.far, d1 = to ? to.far ?? 1 : 0.42, my = this.flight = (this.flight || 0) + 1, m3 = (x, y, k) => x.map((v, i) => mix(v, y[i], k));
    const end = () => { if (my !== this.flight) return; this.free = b; this.far = d1; this.res = 1; this.VP = null; this.need(); return true; }; if (this.reduced || !dur) return Promise.resolve(end());
    return this.tween(dur, (k, t) => { if (my !== this.flight) return; const c = b || this.tableCam(); this.res = (window.devicePixelRatio || 1) * this.quality > 1.4 ? 1 - 0.3 * Math.min(1, Math.max(0, Math.sin(t * Math.PI) - 0.2) * 1.8) : 1; this.far = mix(d0, d1, k); this.free = { eye: m3(a.eye, c.eye, k), at: m3(a.at, c.at, k), fov: mix(a.fov, c.fov, k), sx: mix(a.sx || 0, c.sx || 0, k), sy: mix(a.sy || 0, c.sy || 0, k) }; }, e).then(end);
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
  // obláček: p na desce; fr = místo toho v souřadnicích té místnosti a v jejím měřítku
  puff(p, { fr = null, kind = 0, life = 1.1, s0 = 0.12, s1 = 0.5, sy = 1, col = [0.62, 0.6, 0.55], a = 0.55, rise = 0.5, drift: dr0 = [0, 0, 0], g = 0, delay = 0, fade = 1, spin = 1.2, up = false, flat = false } = {}) {
    if (fr === null) p = this.world(p); else { const k = Math.hypot(...into(this.F[fr], [0, 1, 0], 0)); p = this.out(fr, p); s0 *= k; s1 *= k; rise *= k; g *= k; } const drift = fr === null ? this.world(dr0) : into(this.F[fr], dr0, 0), r0 = up ? 0 : Math.random() * 6.28, dr = up ? 0 : (Math.random() - 0.5) * spin; this.fx.push({ kind, life, delay, up, flat, seed: Math.random() * 9, at: (k) => ({ p: [p[0] + drift[0] * k, p[1] + rise * (g ? k : ease.out(k)) + drift[1] * k - g * k * k, p[2] + drift[2] * k], s: mix(s0, s1, ease.out(k)), sy, r: r0 + dr * k, c: [...col, a * Math.pow(1 - k, fade)] }) }); this.wake();
  }

  // ---------- smyčka ----------
  need() { this.dirty = true; this.wake(); }
  wake() { if (!this.raf && !this.lost && !this.asleep && this.plan && !document.hidden) this.raf = requestAnimationFrame((t) => this.frame(t)); }
  lights(r) { const q = this.rooms[r]; return !!q && q.flames.some((f) => f.on > 0.02); }
  get alive() { return !this.reduced && (this.fires.size > 0 || (this.free ? this.lights(this.room) || this.seen.some(([r]) => this.lights(r)) : false)); } // hoří něco, co je vidět?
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
      this.dirty = false; if (this.shadowDirty) { this.drawShadow(); this.drawAO(); this.shadowDirty = false; }
      const VP = this.VP = this.viewProj(), quick = this.res < 1 && !!this.free, main = quick ? R.g : R.f, mirror = this.far > 0.6 && this.free && !(quick && (this.odd = !this.odd)), // za letu kamery bez vyhlazování hran a zrcadlo jen každý druhý snímek: v pohybu to není vidět a je to skoro dvakrát rychlejší
        still = !this.free && !this.cam.shake; this.seen = this.room ? [] : this.through(VP); for (const r of [this.room, ...this.seen.map((q) => q[0])]) if (this.sunOld.delete(r)) this.drawSun(r);
      if (mirror) { // zrcadlo leštěné podlahy
        const F = ident(); F[5] = -1; F[13] = 2 * FY; const MV = chain(VP, this.F[this.room], F, this.Fi[this.room]), eye = this.eye, le = this.back(this.room, eye); gl.bindFramebuffer(gl.FRAMEBUFFER, R.r); gl.viewport(0, 0, R.RW, R.RH); gl.clearColor(0.2, 0.14, 0.09, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.eye = this.out(this.room, [le[0], 2 * FY - le[1], le[2]]); gl.frontFace(gl.CW); this.scene(MV, 1, R.RW, R.RH); gl.frontFace(gl.CCW); this.eye = eye; gl.bindTexture(gl.TEXTURE_2D, R.rt); gl.generateMipmap(gl.TEXTURE_2D);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, main); gl.viewport(0, 0, w, h); gl.clearColor(0.03, 0.02, 0.015, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); 
      const copy = (a, b) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b); gl.blitFramebuffer(0, 0, R.W, R.H, 0, 0, R.W, R.H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, R.W, R.H, 0, 0, R.W, R.H, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, R.f); };
      if (still) { // u stolu: místnost se kreslí znovu, jen když se změní pohled nebo světlo
        const key = [...VP, this.far, this.dim, this.sun, this.expo ?? 1, this.flash, this.lampK ?? 1, this.roomTurn || 0, ...this.rooms[0].flames.map((f) => f.on)].join(); const had = R.key === key; if (!had) { const again = this.twice === key; this.shade = again ? 0 : this.dusk; this.scene(VP, 0, R.W, R.H, 'pozadi'); if (again) { copy(R.f, R.b); R.key = key; } this.twice = key; } if (R.key === key && (had || this.dusk > 0)) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.useProgram(this.pBg.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.bt); gl.uniform1i(this.pBg.u.uT, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, R.bz); gl.uniform1i(this.pBg.u.uZ, 1); gl.uniform1f(this.pBg.u.uK, 1 - this.dusk); gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.activeTexture(gl.TEXTURE0); gl.depthFunc(gl.LEQUAL); }
        this.scene(VP, 0, R.W, R.H, 'deska');
      } else { this.scene(VP, 0, w, h); this.beams(VP); }
      if (!quick) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.g); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); } this.onframe?.(VP);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, R.W, R.H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.useProgram(this.pQ.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.t); gl.uniform1i(this.pQ.u.uT, 0); gl.uniform2f(this.pQ.u.uK, R.w / R.W / R.W, R.h / R.H / R.H); gl.uniform1f(this.pQ.u.uVig, this.vignette ?? 0.42); gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.drawFx(this.VP, R);
  }
  scene(VP, mirror, W, H, part = '') {
    const gl = this.gl; gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true); if (part === 'deska') { this.common(this.pMen, VP, 1, 0, W, H, -1); this.men(this.pMen.u); return; }
    this.chamber(this.room, VP, mirror, W, H, part); if (mirror || !this.seen.length) return;
    gl.enable(gl.SCISSOR_TEST); for (const [r, x0, y0, x1, y1] of this.seen) { const x = Math.floor(x0 * W), y = Math.floor(y0 * H); gl.scissor(x, y, Math.ceil(x1 * W) - x + 1, Math.ceil(y1 * H) - y + 1); this.chamber(r, VP, 0, W, H, part); } gl.disable(gl.SCISSOR_TEST);
  }
  chamber(r, VP, mirror, W, H, part) { // jedna místnost se vším, co v ní stojí
    const gl = this.gl, k = this.far, V = mul(VP, this.F[r]); if (!mirror) this.depthFirst(VP, V, r, part); this.common(this.pRoom, V, k, mirror, W, H, r); const u = this.pRoom.u; if (part && u.uSpot) { gl.uniform4fv(u.uSpot, new Float32Array(12)); gl.uniform1f(u.uDusk, this.shade || 0); } gl.uniformMatrix4fv(u.uM, false, ident()); draw(gl, this.m['room' + r]); draw(gl, this.m['outer' + r]); if (!r) { gl.uniformMatrix4fv(u.uM, false, this.Fi[0]); draw(gl, this.m.table); } const glass = [];
    for (const n in this.things) { const i = this.things[n]; if (i.hide || i.room !== r || (mirror && !MIRROR.test(n))) continue; if (i.alpha) { glass.push(n); continue; } this.thing(u, n); }
    if (!mirror && !part && !r) { this.common(this.pMen, VP, 1, mirror, W, H, -1); this.men(this.pMen.u); }
    if (glass.length && !mirror) { this.common(this.pRoom, V, k, mirror, W, H, r); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); for (const n of glass) { gl.uniform1f(u.uAlpha, this.things[n].alpha); this.thing(u, n); } gl.depthMask(true); gl.disable(gl.BLEND); }
  }
  photo(g, { size = 192, yaw = 0, pitch = 0.2, fov = 0.42 } = {}) { // jediný předmět na průhledném pozadí
    const gl = this.gl, S = size * 2, m = mesh(gl, g), lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < g.v.length; i += 10) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], g.v[i + k]); hi[k] = Math.max(hi[k], g.v[i + k]); }
    if (this.shadowDirty) { this.drawShadow(); this.drawAO(); this.shadowDirty = false; } if (this.sunOld.delete(0)) this.drawSun(0); this.targets(); const at = [0, 6.5, 0.5], c = lo.map((v, k) => (v + hi[k]) / 2), M = trans(at[0] - c[0], at[1] - c[1], at[2] - c[2]), n = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const P0 = (d) => mul(perspective(fov, 1, 0.5, 60), lookAt(at.map((v, i) => v + n[i] * d), at, [0, 1, 0])), wide = (d) => { const vp = mul(P0(d), M), e = [9, -9, 9, -9]; for (let i = 0; i < g.v.length; i += 10) { const q = project(vp, [g.v[i], g.v[i + 1], g.v[i + 2]]); e[0] = Math.min(e[0], q[0]); e[1] = Math.max(e[1], q[0]); e[2] = Math.min(e[2], q[1]); e[3] = Math.max(e[3], q[1]); } return e; };
    let a = 2, b = 24; for (let i = 0; i < 12; i++) { const d = (a + b) / 2, e = wide(d); if (e[1] - e[0] > 1.88 || e[3] - e[2] > 1.88) a = d; else b = d; } const e = wide(b), F = perspective(fov, 1, 0.5, 60); F[8] = (e[0] + e[1]) / 2; F[9] = (e[2] + e[3]) / 2; const eye = at.map((v, i) => v + n[i] * b), VP = mul(F, lookAt(eye, at, [0, 1, 0]));
    const C = gl.createRenderbuffer(), D = gl.createRenderbuffer(), f = gl.createFramebuffer(), t = gl.createTexture(), f2 = gl.createFramebuffer(), ms = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); gl.bindRenderbuffer(gl.RENDERBUFFER, C); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.RGBA8, S, S); gl.bindRenderbuffer(gl.RENDERBUFFER, D); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH_COMPONENT24, S, S);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, C); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, D); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, S, S); gl.bindFramebuffer(gl.FRAMEBUFFER, f2); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, S, S); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); const old = this.dim; this.dim = 1; this.common(this.pRoom, VP, 1, 1, S, S, 0, eye); const u = this.pRoom.u; gl.uniformMatrix4fv(u.uSM, false, NOWHERE); gl.uniform1f(u.uS, 1); gl.uniform3fv(u.uSunCol, [0, 0, 0]); gl.uniform3fv(u.uLamp, [at[0] - 3, at[1] + 7, at[2] + 5]); gl.uniform3fv(u.uLampCol, [2.5, 2.2, 1.8]); gl.uniform4fv(u.uCandL, [at[0] + 4, at[1] + 1.5, at[2] + 4, 1]); gl.uniform4fv(u.uCandR, [at[0] - 5, at[1] + 1, at[2] + 3, 1]); gl.uniform3fv(u.uCandCol, [1.5, 1.2, 0.9]); gl.uniform1f(u.uFloorY, -99); gl.uniform1f(u.uLit, 0.07); gl.uniformMatrix4fv(u.uM, false, M); draw(gl, m);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f2); gl.blitFramebuffer(0, 0, S, S, 0, 0, S, S, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, f2); const px = new Uint8Array(S * S * 4); gl.readPixels(0, 0, S, S, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.dim = old;
    for (const x of [C, D]) gl.deleteRenderbuffer(x); gl.deleteFramebuffer(f); gl.deleteFramebuffer(f2); gl.deleteTexture(t); gl.deleteVertexArray(m.vao);
    const big = document.createElement('canvas'), o = document.createElement('canvas'); big.width = big.height = S; o.width = o.height = size; const im = new ImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = ((S - 1 - y) * S + x) * 4, j = (y * S + x) * 4, A = px[i + 3] || 1; for (let k = 0; k < 3; k++) im.data[j + k] = Math.min(255, px[i + k] * 255 / A); im.data[j + 3] = px[i + 3]; } big.getContext('2d').putImageData(im, 0, 0); const c2 = o.getContext('2d'); c2.imageSmoothingQuality = 'high'; c2.drawImage(big, 0, 0, size, size); return o;
  }
  depthFirst(VP, V, r, part) { const gl = this.gl, u = this.pZ.u, d = (m, n = m.n) => { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, n, m.type, 0); }; gl.useProgram(this.pZ.p); gl.colorMask(false, false, false, false); if (!part && !this.spin && !r) { gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uM, false, rot(0, 0, 1, 0)); d(this.m.board); }
    gl.uniformMatrix4fv(u.uVP, false, V); gl.uniformMatrix4fv(u.uM, false, ident()); const A = this.m['room' + r], B = this.m['outer' + r]; d(A, A.solid); d(B, B.solid); if (!r) { gl.uniformMatrix4fv(u.uM, false, this.Fi[0]); d(this.m.table); } for (const n in this.things) { const i = this.things[n], m = this.m[i.mesh]; if (i.hide || i.alpha || i.room !== r || !m.solid) continue; gl.uniformMatrix4fv(u.uM, false, this.pose(n)); d(m, m.solid); } gl.colorMask(true, true, true, true); }
  pose(n) { const i = this.things[n]; let T = this.where(n); if (i.fr === -1) T = mul(this.Fi[0], T); if (i.hinge) T = mul(T, rot(i.hinge * (this.doors ?? 1) * 1.95, 0, 1, 0)); return T; } // v souřadnicích místnosti
  thing(u, n) { const gl = this.gl, i = this.things[n]; gl.uniformMatrix4fv(u.uM, false, this.pose(n)); gl.uniform1f(u.uGlow, i.glow); gl.uniform1f(u.uLit, i.lit || 0); draw(gl, this.m[i.mesh]); }
  common(P, V, k, mirror, W, H, r, eye = this.back(r, this.eye)) { // r = v čích souřadnicích se kreslí
    const gl = this.gl, u = P.u, d = this.dim, q = Math.max(0, r), Q = this.rooms[q], N0 = this.Fi[0], S = this.plan.k, f = this.reduced ? 1 : 0.94 + 0.06 * Math.sin(this.time * 3.1); gl.useProgram(P.p);
    gl.uniformMatrix4fv(u.uVP, false, V); gl.uniformMatrix4fv(u.uSM, false, r < 0 ? this.SM : r ? Q.SM || NOWHERE : mul(this.SM, this.F[0])); gl.uniformMatrix4fv(u.uSun, false, r < 0 ? mul(this.SUNM[0], N0) : this.SUNM[r] || NOWHERE); gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uLamp, r < 0 ? LAMP : r ? Q.lamp || LAMP : this.back(0, LAMP)); gl.uniform1f(u.uS, r ? 1 : S); gl.uniform4fv(u.uNav, r < 0 ? [N0[12], N0[13], N0[14], 1 / S] : [0, 0, 0, 1]);
    gl.uniform3fv(u.uAim, r > 0 && Q.aim || [0, 1, 0]); gl.uniform2fv(u.uCone, r > 0 && Q.cone || [0.38, 0.82]); gl.uniform3fv(u.uTone, r > 0 && Q.tone || [1, 1, 1]); gl.uniform3fv(u.uLampCol, (Q.lampCol || [1.0, 0.84, 0.62]).map((x) => x * d * (this.lampK ?? 1) * (Q.lampK ?? 1) * (Q.fade ?? 1) * 1.9)); gl.uniform1f(u.uWinX, Q.win); gl.uniform3fv(u.uSunDir, SUN); gl.uniform3fv(u.uSunCol, [1.0, 0.83, 0.58].map((x) => x * d * (P === this.pMen ? k * this.far ** 2 : k) * this.sun * Q.sun * 2.2)); gl.uniform3fv(u.uLo, Q.box[0]); gl.uniform3fv(u.uHi, Q.box[1]); gl.uniform4fv(u.uConch, Q.conch); gl.uniform1f(u.uGild, Q.gild);
    if (u.uCandL) { const c = [0, 1].map((l) => { const L = Q.flames.filter((x) => x.l === l); return L.length ? L.reduce((a, x) => a + x.on, 0) / L.length : 1; }).map((v, l) => (r > 0 && Q.fill ? Q.fill[l] : v)); gl.uniform4fv(u.uCandL, [...Q.light[0], c[0]]); gl.uniform4fv(u.uCandR, [...Q.light[1], c[1]]);
      const n = new Float32Array(16); if (!r) this.plan.angels.forEach((M4, i) => { const h = this.plan.niches.find((v) => Math.abs(v[0] - M4[12]) < 0.1 && Math.abs(v[1] - M4[13]) < 0.1), a = h[1] - 0.45, b = h[2] + this.plan.nr + 0.6; n.set([M4[12], (a + b) / 2, (b - a) / 2, this.night[i]], i * 4); }); gl.uniform4fv(u.uNight, n); gl.uniform1f(u.uNightR, this.plan.nr);
      gl.uniform3fv(u.uCandCol, (Q.candCol || [1, 0.56, 0.22]).map((x) => x * f * 1.5 * (0.4 + 0.6 * k))); gl.uniform4fv(u.uBox, Q.boxes); gl.uniform1i(u.uBoxN, Q.boxN); }
    gl.uniform4fv(u.uA, this.uA); gl.uniform4fv(u.uB, this.uB); gl.uniform1f(u.uDim, d * k * (Q.dim ?? 1)); gl.uniform1f(u.uTime, this.reduced ? 0 : this.time); gl.uniform1f(u.uFlash, this.flash); gl.uniform1f(u.uExpo, this.expo ?? 1); gl.uniform1f(u.uMirror, mirror || 0); gl.uniform1f(u.uFloorY, r < 0 ? TF : FY); gl.uniform2f(u.uRes, W, H); if (u.uReflK) gl.uniform1f(u.uReflK, r === this.room ? clamp((this.time - (this.since ?? -9)) * 2.5) : 0);
    [[this.tGrain, u.uGrain], [this.tDecal, u.uDecal], [this.tFloor, u.uFloor], [this.tBoard, u.uBoard], [this.ao.t, u.uAO], [this.tMarks, u.uMarks], [(r > 0 && Q.map || this.shadow).t, u.uShadow], [(this.sunMaps[q] || this.shadow).t, u.uSunMap], [mirror ? null : this.rt.rt, u.uRefl], [Q.tex || this.tDecal, u.uFresco]].forEach(([t, loc], i) => { if (!loc) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, i); }); gl.activeTexture(gl.TEXTURE0);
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
    const M4 = this.m[this.free && this.eye && Math.hypot(...this.eye) > 26 ? '~' + p.type : p.type]; let B = mul(T, trans(0, lift, 0)); if (p.tilt) B = mul(B, rot(p.tilt, ...(p.tiltAxis || [0, 0, 1]))); B = mul(B, rot(face + (p.spin || 0), 0, 1, 0)); const s = (p.scale ?? 1) * 1.1; if (s !== 1) B = mul(B, scale(s)); if (p.sx) B = mul(B, scale(1 + p.sx, 1 - p.sx, 1 + p.sx)); fn(M4, B);
    if (p.seal) fn(this.m.seal, chain(T, rot(face, 0, 1, 0), trans(0.3, 0.02 + lift, 0.3), scale(p.sealS ?? 1)));
    if (p.chain) for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; fn(this.m.link, chain(B, trans(Math.cos(a) * 0.29, 0.36 + Math.sin(a * 2) * 0.05, Math.sin(a) * 0.27), rot(-a, 0, 1, 0), rot(i % 2 ? Math.PI / 2 : 0.3, 0, 0, 1))); }
  }
  drawShadow() {
    const gl = this.gl, P = this.pSh; this.SM = mul(perspective(0.86, 1, 6, 24), lookAt(LAMP, [0, 0, 0], [0, 0, -1])); this.depthPass(this.shadow, this.SM, 1.4, 2.6); gl.uniformMatrix4fv(P.u.uM, false, ident());
    if (!this.room) for (const p of this.pieces.values()) if (!p.off && (p.alpha ?? 1) > 0.4) this.parts(p, (m, M4) => { gl.uniformMatrix4fv(P.u.uM, false, M4); draw(gl, m); }); if (this.free && !this.room) for (const k of ['hodiny']) if (!this.things[k].hide) { gl.uniformMatrix4fv(P.u.uM, false, this.where(k)); draw(gl, this.m[this.things[k].mesh]); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  drawSun(r) {
    const Q = this.rooms[r]; if (Q.shade) { const gl = this.gl, t = (this.lampMaps ||= {})[r] ||= depthTarget(gl, 1024); Q.map = t; Q.SM = mul(perspective(Q.shade, 1, 4, 40), lookAt(Q.lamp, Q.lamp.map((v, i) => v - Q.aim[i]), [0, 0, -1])); this.depthPass(t, Q.SM, 1.4, 2.6); gl.uniformMatrix4fv(this.pSh.u.uM, false, ident()); draw(gl, this.m['room' + r]); gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    if (Q.sun < 0.01) return; const gl = this.gl, P = this.pSh, c = [0, 3, 0], [a, b, e, f] = r ? [-24, 24, -21, 24] : this.plan.N ? [-22, 32, -20, 34] : [-32, 34, -27, 31], t = this.sunMaps[r] ||= depthTarget(gl, r ? 1024 : 2048); this.SUNM[r] = mul(ortho(a, b, e, f, 5, 110), lookAt(c.map((v, i) => v + SUN[i] * 55), c, [0, 1, 0])); this.depthPass(t, this.SUNM[r], 1.5, 3); gl.uniformMatrix4fv(P.u.uM, false, ident()); draw(gl, this.m['room' + r]); if (!r) { gl.uniformMatrix4fv(P.u.uM, false, this.Fi[0]); draw(gl, this.m.table); }
    for (const k in this.things) { const i = this.things[k]; if (i.hide || i.alpha || i.room !== r) continue; gl.uniformMatrix4fv(P.u.uM, false, this.pose(k)); draw(gl, this.m[i.mesh]); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  depthPass(t, M4, a, b) { const gl = this.gl, P = this.pSh; gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, t.size, t.size); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.colorMask(false, false, false, false); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(a, b); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uSM, false, M4); }
  drawAO() {
    const gl = this.gl, P = this.pAO, u = P.u, H = PA.HALF; gl.bindFramebuffer(gl.FRAMEBUFFER, this.ao.f); gl.viewport(0, 0, this.ao.size, this.ao.size); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ZERO); gl.useProgram(P.p); gl.bindVertexArray(this.quad);
    for (const p of this.pieces.values()) { if (p.off || p.W) continue; const k = clamp(1 - (p.y || 0) * 1.6) * (p.alpha ?? 1) * 0.72; gl.uniform4f(u.uQ, p.x / H, -p.z / H, 0.76 / H, 0.76 / H); gl.uniform1f(u.uK, k); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  fxOn(VP, test, R) { const gl = this.gl, u = this.pFx.u; gl.useProgram(this.pFx.p); gl.bindVertexArray(this.quad); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform1f(u.uT, this.reduced ? 0 : this.time); gl.uniform1f(u.uTest, test); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, test ? R.z : null); gl.uniform1i(u.uDepth, 0); gl.uniform1f(u.uTap, 0); if (test) gl.uniform2f(u.uK, R.w / R.W / R.W, R.h / R.H / R.H); return u; }
  within(r, W, H) { // světla místnosti za otvorem jen tam, kde je otvor vidět
    const gl = this.gl, q = r === this.room ? null : this.seen.find((s) => s[0] === r); if (!q) { gl.disable(gl.SCISSOR_TEST); return; } const x = Math.floor(q[1] * W), y = Math.floor(q[2] * H); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, Math.ceil(q[3] * W) - x, Math.ceil(q[4] * H) - y);
  }
  one(u, o, X, Y, r, c, kind, seed) { const gl = this.gl; gl.uniform3fv(u.uO, o); gl.uniform3fv(u.uX, X); gl.uniform3fv(u.uY, Y); gl.uniform1f(u.uRot, r); gl.uniform4fv(u.uCol, c); gl.uniform1f(u.uKind, kind); gl.uniform1f(u.uSeed, seed); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  beams(VP) { // sloupy světla z oken
    if (!this.free) return; for (const r of [this.room, ...this.seen.map((q) => q[0])]) if (this.rooms[r].rays) { this.within(r, this.rt.w, this.rt.h); this.rays(VP, r); } this.within(this.room); if (this.room || this.sun < 0.05 || this.far < 0.6) return; const gl = this.gl, u = this.fxOn(mul(VP, this.F[0]), 0), E = this.back(0, this.eye), z = norm(E.map((v, i) => v - [0, 6, -4][i])), k = this.sun * this.dim, x0 = -this.rooms[0].win;
    for (const [zz, w, a] of [[1.98, 1.7, 0.2], [10.98, 1.7, 0.15], [-7.02, 1.5, 0.16]]) { const s = [x0, 17, zz], L = 27, mid = s.map((v, i) => v - SUN[i] * L), side = norm(cross(SUN, z)), e = E.map((v, i) => v - mid[i]), t = e[0] * SUN[0] + e[1] * SUN[1] + e[2] * SUN[2], far = Math.hypot(...e.map((v, i) => v - SUN[i] * t)); /* oko uvnitř sloupu by vidělo jen mlhu */ this.one(u, mid, side.map((v) => v * w * 1.5), SUN.map((v) => v * L), 0, [1, 0.82, 0.55, a * k * clamp((far - 2) / 6)], 4, zz + 20); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
  }
  rays(VP, r) { // paprsek měsíce v kryptě a kužel světla v kapli: a = odkud, b = kam, w0 a w1 = jak jsou tam široké
    const gl = this.gl, Q = this.rooms[r], u = this.fxOn(mul(VP, this.F[r]), 0), E = this.back(r, this.eye);
    for (const q of Q.rays) { const f = Math.min(0.5, 0.9 * q.w0 / Math.max(0.01, q.w1 - q.w0)), a = q.a.map((v, i) => v + (v - q.b[i]) * f), w0 = q.w0 + (q.w0 - q.w1) * f, Y = a.map((v, i) => (v - q.b[i]) / 2), mid = a.map((v, i) => (v + q.b[i]) / 2), w = (w0 + q.w1) / 2, X = norm(cross(Y, sub(E, mid))); gl.uniform1f(u.uTap, (w0 - q.w1) / (w0 + q.w1)); this.one(u, mid, X.map((v) => v * w), Y, 0, [...q.col, q.k * this.dim * (Q.fade ?? 1)], 4, r * 3); }
    gl.uniform1f(u.uTap, 0); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
  }
  blaze(u, q, f, s, X, Y, U) { const m = (v, k) => v.map((x) => x * k), h = f.h || 1; this.one(u, [q[0], q[1] + 0.42 * s, q[2]], m(X, 0.9 * s), m(Y, 0.9 * s), 0, [1, 0.42, 0.1, 0.5 * f.a], 1, 0); this.one(u, [q[0], q[1] + 0.5 * s * h, q[2]], m(X, 0.44 * s), m(U, 0.56 * s * h), 0, [1, 1, 1, f.a], 6, f.seed); }
  drawFx(VP, R) {
    const see = this.free ? [this.room, ...this.seen.map((q) => q[0])].filter((r) => this.lights(r)) : []; if (!this.fx.length && !see.length && !this.fires.size) return; const gl = this.gl, u = this.fxOn(VP, 1, R), V = this.V, X = [V[0], V[4], V[8]], Y = [V[1], V[5], V[9]], U = [0, 1, 0], m = (v, s) => v.map((x) => x * s), now = this.time, big = this.plan.k;
    for (const r of see) { this.within(r, R.W, R.H); /* f.o: jak je plamen krycí, ve světlé místnosti by jinak zanikl */ this.rooms[r].flames.forEach((f, i) => { const k = f.on, s = big * (f.s ?? 1); if (k < 0.02) return; const h = 0.44 * k * (this.reduced ? 1 : 0.95 + 0.07 * Math.sin(now * 9 + i * 2.1)) * s, p = this.out(r, f.p), o = [p[0], p[1] + h * 0.92, p[2]], c = f.c || [1, 0.56, 0.2]; this.one(u, o, m(X, 3.1 * s), m(Y, 3.1 * s), 0, [...c, 0.30 * k], 1, i); this.one(u, o, m(X, 0.85 * s), m(Y, 0.85 * s), 0, [1, 0.7, 0.36, 0.5 * k], 1, i); this.one(u, o, m(X, h * 0.46), m(U, h), 0, [1, f.o ?? 0.55, 1, this.reduced ? 0 : 0.5], 3, i * 3.7); });
      const Q = this.rooms[r], g = Q.embers, S = Q.smoke; // žár, dým a oheň v kryptě a v kapli
      if (g) { const p = this.out(r, g.p); this.one(u, p, m(X, g.s * big), m(Y, g.s * big), 0, [1, 0.52, 0.18, g.a ?? 0.34], 1, 0); }
      if (S) for (let i = 0; i < 6; i++) { const k = ((this.reduced ? 0 : now * 0.11) + i / 6) % 1, p = this.out(r, [S.p[0] + Math.sin(k * 7 + i) * 0.2 * k, S.p[1] + S.h * k, S.p[2]]), s = mix(0.16, 1.05, k) * big; this.one(u, p, m(X, s), m(Y, s), i + k, [0.8, 0.76, 0.72, 0.85 * Math.min(1, k * 8) * (1 - k) ** 1.2], 0, i * 1.7); }
      for (const f of Q.fire || []) this.blaze(u, this.out(r, f.p), f, f.s * big, X, Y, U); }
    this.within(this.room);
    for (const f of this.fires.values()) { if ((f.room || 0) !== this.room || (f.lobby && !this.free) || !f.a) continue; const s = (f.s ?? 1) * (f.fr === undefined ? 1 : big), q = f.fr === undefined ? this.world(f.p) : this.out(f.fr, f.p); this.blaze(u, q, f, s, X, Y, U); }
    for (const f of [...this.fx]) { f.t0 ??= now; const k = (now - f.t0 - (f.delay || 0)) / f.life; if (k < 0) continue; if (k >= 1) { this.fx.splice(this.fx.indexOf(f), 1); continue; } const o = f.at(k), a = f.flat ? [1, 0, 0] : X, b = f.flat ? [0, 0, -1] : f.up ? U : Y; this.one(u, o.p, m(a, o.s), m(b, o.s * (o.sy || 1)), o.r || 0, o.c, f.kind, f.seed || 0); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
  }
}
