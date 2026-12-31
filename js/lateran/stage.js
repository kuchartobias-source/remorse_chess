// Jeviště: vykresluje baziliku i šachovnici. Obraz se překreslí jen tehdy, když se něco pohne; plameny a jiskry se kladou přes hotový obraz.
// Svět má jednotky šachovnice (kamera, partie). Loď i vedlejší místnosti mají souřadnice vlastní: F[r] převádí místnost r do světa, Fi zpátky, -1 je stůl.
import { ident, mul, trans, rot, scale, chain, perspective, ortho, lookAt, invert, project, mix, clamp, norm, sub, cross, split, between } from './mat.js?v=81';
import { Mesh, STRIDE } from './shapes.js?v=81';
import { buildMen, M, HEIGHT } from './men.js?v=81';
import { program, mesh, draw, drop, texture, depthTarget, colorTarget, sharpest } from './gl.js?v=81';
import * as SH from './shaders.js?v=81';
import * as PA from './paint.js?v=81';
import { build, steps, plan, RMATS, FY, TF } from './nave.js?v=81';
import { STOLEC } from './stolec.js?v=81';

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
const MIRROR = /^(stolec|svic|den|stul|pult|svitek|dvere|prapor|k[ra]_)/; // co je vidět v leštěné podlaze
const COLD = [1.25, 1.75, 3.1]; // barva blesku
// Přítmí v lodi: kolik světla mají 0 zdi, 1 zeď nad římsou, 2 podlaha, 3 stůl, 4 slunce, 5 a 6 noviciát a skriptorium za otvory, 7 plameny na desce; od 8 šestkrát světlé místo (x, y na zdi, poloměr, jak silné)
const CLEAR = Float32Array.from({ length: 32 }, (_, i) => (i < 8 ? 1 : i % 4 === 2 ? 1 : 0)), NONE = new Float32Array(24).map((_, i) => (i % 4 === 2 ? 1 : 0));
const CALM = 28, HOP = Array.from({ length: 32 }, (_, i) => [2, 3].map((b) => { let f = 1, r = 0; for (let n = i + 1; n; n = Math.floor(n / b)) { f /= b; r += f * (n % b); } return r - 0.5; })); // z kolika snímků se složí stojící obraz a o kolik bodu je který posunutý (Haltonova řada)
export const sqX = (s) => (s & 7) - 3.5, sqZ = (s) => 3.5 - (s >> 3);

export class Stage {
  constructor(canvas, { reduced = false, quality = 1, onQuality = null } = {}) {
    this.cv = canvas; this.reduced = reduced; this.quality = quality; this.onQuality = onQuality; this.sizeOnly_(); this.sizeOnly(); // plátno má správnou velikost, ještě než ho karta dostane: měnit ji pak něco stojí
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    sharpest(gl); this.compile();
    this.pieces = new Map(); this.tweens = new Set(); this.fx = []; this.fires = new Map(); this.things = {}; this.hits = [];
    this.cam = { yaw: 0, pitch: 0.98, dist: 14, shiftX: 0, shiftY: 0, fov: 0.42, shake: 0 }; this.inset = { l: 0, t: 0, r: 0, b: 0 };
    this.far = 1; this.flash = 0; this.spin = 0; this.spots = new Float32Array(12); this.dusk = 0; this.time = 0; this.beats = 0; this.res = 1; this.dim = 1; this.sun = 1; this.candle = 1; this.marksData = new Uint8Array(256); this.free = null; this.room = 0; this.ajar = {}; this.seen = []; this.sunOld = new Set(); this.night = [0, 0, 0, 0]; this.veil = CLEAR.slice(); this.pulse = 0;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.timer = this.asked = this.gpu = undefined; sharpest(this.gl, true); this.compile(); const th = this.things; this.own = this.tDecal = this.rt = this.tFresco = null; this.sunMaps = []; this.lampMaps = {}; this.init(); this.furnish(this.plan.N); for (const k in th) if (this.things[k]) Object.assign(this.things[k], { hide: th[k].hide, move: th[k].move, lit: th[k].lit }); this.raf = 0; this.resize(); this.onrestore?.(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.need(); });
  }
  // Programy pro kartu se začnou překládat hned a souběžně; hotové je potřebuje až první snímek. ready() ohlásí chybu dřív, než se stránka na baziliku spolehne.
  compile() {
    const gl = this.gl; gl.getExtension('KHR_parallel_shader_compile'); const make = (k, vs, fs, name) => { this[k] = program(gl, vs, fs, name); }; make('pRoom', SH.VS, '#define ROOM\n' + SH.FS, 'bazilika'); make('pHole', SH.VS, '#define ROOM\n#define DIRY\n' + SH.FS, 'malby s otvory'); make('pMen', SH.VS, SH.FS, 'figury');
    make('pSh', SH.VS_SH, SH.FS_SH, 'stín'); make('pZ', SH.VS_Z, SH.FS_SH, 'hloubka'); make('pAO', SH.VS_AO, SH.FS_AO, 'ao'); make('pQ', SH.VS_Q, SH.FS_Q, 'obraz'); make('pBg', SH.VS_Q, SH.FS_BG, 'pozadí'); make('pMix', SH.VS_Q, SH.FS_MIX, 'skládání'); make('pFx', SH.VS_FX, SH.FS_FX, 'jevy'); make('pLive', SH.VS_LIVE, SH.FS_LIVE, 'živý oheň');
  }
  ready() { for (const k in this) if (/^p[A-Z]/.test(k)) this[k].u; }
  async load() { // písma a kresby, bez kterých by se nápisy namalovaly špatně
    const link = document.querySelector('link[href*="fonts.googleapis"][media=print]'), known = link && new Promise((r) => { for (const e of ['load', 'error']) link.addEventListener(e, r, { once: true }); }); // print = seznam písem ještě nedorazil
    const fonts = Promise.race([Promise.resolve(known).then(() => Promise.all(PA.FONTS.map((f) => document.fonts.load(f, 'Aěščř')))), new Promise((r) => setTimeout(r, 1800))]).catch(() => {}), pics = PA.pictures(STOLEC);
    this.shape = buildMen(); this.fuzz = PA.grain(512); // tvary figur ani zrno na písma čekat nemusí
    await fonts; this.pics = await pics; this.init();
  }
  init() {
    const gl = this.gl; this.rt = null; this.shadow = depthTarget(gl, 2048); this.sunMaps = []; this.SUNM = []; this.ao = colorTarget(gl, 512); this.m = {}; const g = this.shape ||= buildMen(); for (const k in g) this.m[k] = mesh(gl, g[k]); const all = this.m; [0.026, 0.008, 0.005].forEach((tol, j) => this.later(() => { if (this.m !== all) return; const far = buildMen(0.6, tol); for (const k in far) (all[k].far ||= []).push(Object.assign(mesh(gl, far[k]), { tol })); }, 500 + 250 * j)); // zdálky jsou figury jen pár bodů vysoké, stačí jim hrubší tvar
    const b = new Mesh(), H = PA.HALF, up = [0, 1, 0]; b.quad(b.vert([-H, 0, H], up, [0, 0], 36), b.vert([H, 0, H], up, [1, 0], 36), b.vert([H, 0, -H], up, [1, 1], 36), b.vert([-H, 0, -H], up, [0, 1], 36)); this.m.board = mesh(gl, b);
    this.tBoard = texture(gl, PA.board(2048), { aniso: 16 }); this.tFloor = texture(gl, PA.floor(2048), { aniso: 16, wrap: gl.REPEAT });
    { const n = this.fuzz || PA.grain(512), t = this.tGrain = gl.createTexture(); this.fuzz = null; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 512, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, n.data); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.REPEAT); }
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
    for (const k of this.own || []) { drop(gl, this.m[k]); delete this.m[k]; } this.own = []; const lit = new Map((this.rooms || []).flatMap((q) => q.flames.map((f) => [f.k, f.on]))), old = this.things; this.rooms = []; this.things = {}; this.hits = r.hits; this.up('table', r.table); r.rooms.forEach((q, i) => this.settle(i, q, lit));
    for (const k in r.items) { const i = r.items[k]; this.up('v_' + k, i.meshData); const o = old[k]; this.things[k] = { move: null, glow: 0, lit: 0, ...i, meshData: null, mesh: 'v_' + k, ...(o ? { hide: o.hide, lit: o.lit } : {}) }; }
    this.sunDirty = this.shadowDirty = true; this.need(); (this.asks || []).forEach((a, i) => a && this.behind(i, a.view)); // krypta a kaple se postaví znovu
    const my = this.plan; this.later(() => { const tol = Math.min(0.02, 14 * this.grain); if (this.plan !== my || tol < 0.01) return; /* na jemné obrazovce by hrubší tvary skoro nic neušetřily */ const g = steps(at.uv, at.asp, P, tol), next = () => { if (this.plan !== my) return; const r = g.next(); if (!r.done) { this.later(next, 40); return; } const q = r.value, L = [['table', q.table], ...q.rooms.slice(0, 3).map((s, i) => ['room' + i, s.static]), ...Object.keys(q.items).map((k) => ['v_' + k, q.items[k].meshData])], some = () => { if (this.plan !== my) return; const t = performance.now(); while (L.length && performance.now() - t < 6) this.thin(...L.shift(), tol); if (L.length) this.later(some, 40); }; some(); /* krypta a kaple mají svoje, viz behind() */ }; next(); });
  }
  later(f, ms = 1600) { setTimeout(() => { if (this.lost) return; if (this.tweens.size || document.hidden) this.later(f, 500); else f(); }, ms); } // až když se nic nehýbe
  // Hrubší podoba sítě k pro pohled zdálky; tol = o kolik se od té pravé nejvýš liší
  thin(k, g, tol) { const m = this.m[k]; if (!m || !g?.i.length || g.i.length > m.n * 0.85) return; const s = solidFirst(g), q = Object.assign(mesh(this.gl, g), { solid: s, tol }); m.far = [...(m.far || []), q].sort((a, b) => b.tol - a.tol); }
  rough(m, near, u) { for (const q of m.far || []) if (q.tol * u <= 0.5 * this.grain * near) return q; return m; } // near = jak daleko je nejbližší místo věci, u = kolikrát je zvětšená; rozdíl do půl bodu není vidět, při větším už mizela zlatá žebra na křídlech
  // Místnost za dveřmi na klíč (0 krypta, 1 kaple). Postaví se jednou, až když je odemčená; view = jak právě vypadá (noc, dym, schody / tma, ohen).
  // Co se v ní hýbe, jsou samostatné věci: jak zrovna stojí, říká její stav (this.inner), kam to kterou věc posadí, ví stavba (js/lateran/behind.js).
  async behind(i, view) {
    const my = (this.asks ||= [])[i] = { view }, k = 3 + i; if (this.rooms[k].ready) { this.dress(i, view); return; }
    const B = await import('./behind.js?v=81'), pic = await B.prepare(i, Math.min(this.w, this.h) < 500, !this.tFresco?.[i]); if (this.asks[i] !== my || this.lost) return;
    this.tFresco ||= []; if (!this.tFresco[i]) { this.tFresco[i] = texture(this.gl, pic.canvas, { aniso: 8 }); pic.canvas.width = pic.canvas.height = 1; }
    const q = B.build(i, pic, this.plan['R' + k]); (this.inner ||= [])[i] ||= {};
    for (const n in q.meshes) this.up('v_' + n, q.meshes[n]); for (const n in q.items) this.things[n] = { T: ident(), move: null, glow: 0, lit: 0, room: k, fr: k, ...q.items[n], mesh: 'v_' + (q.items[n].mesh || n) };
    this.hits = this.hits.filter((h) => h.room !== k).concat(q.hits); this.settle(k, { ...q, meshes: null, items: null, hits: null, tex: this.tFresco[i], ready: true, fade: 0 }); this.dress(i, view); const r = this.rooms[k]; this.later(() => { if (this.rooms[k] !== r) return; const t = B.build(i, pic, this.plan['R' + k], 0.02); this.thin('room' + k, t.static, 0.02); for (const n in t.meshes) this.thin('v_' + n, t.meshes[n], 0.02); }, 1900); /* hlavně pro stíny */ this.tween(700, (s) => { r.fade = s; }, ease.sine); // z tmy se vynoří, neobjeví se naráz
  }
  arrange(i) { const Q = this.rooms[3 + i]; Q.arrange?.(this.inner[i], this, Q); if (Q.shade) this.sunOld.add(3 + i); this.roomTurn = (this.roomTurn || 0) + 1; this.need(); }
  // Uvede věci, svíčky a světlo do klidu, který k pohledu patří; ms = za jak dlouho
  dress(i, view, ms = 0) {
    const Q = this.rooms[3 + i], st = this.inner[i], b = Q.rest(st, view), a = { ...st }, my = st.dressed = (st.dressed || 0) + 1, on = Q.flames.map((f) => f.on);
    this.mood(3 + i, view, ms); const set = (q) => { for (const n in b) st[n] = typeof b[n] === 'number' && typeof a[n] === 'number' && q < 1 ? mix(a[n], b[n], q) : b[n]; Q.flames.forEach((f, j) => { f.on = mix(on[j], b.dark || f.out() ? 0 : 1, q); }); this.arrange(i); }; if (!ms) { set(1); return Promise.resolve(); } return this.tween(ms, (q) => { if (my === st.dressed) set(q); }, ease.sine);
  }
  // Světlo v místnosti za dveřmi přejde do jiné nálady. Lampa se nestěhuje: stará pohasne a nová se rozsvítí na svém místě.
  mood(k, to, ms = 0) {
    const Q = this.rooms[k], b = Q.looks[to], same = Q.view === to, my = Q.moods = (Q.moods || 0) + 1, N = ['gild', 'dim', 'glint', 'ray'], V3 = ['tone', 'candCol'], a = {}; for (const n of [...N, ...V3, 'lampK']) a[n] = Q[n] ?? b[n]; let old = !same;
    const set = (q) => { for (const n of N) Q[n] = mix(a[n], b[n], q); for (const n of V3) Q[n] = a[n].map((v, i) => mix(v, b[n][i], q)); if (old && q >= 0.4) { old = false; Object.assign(Q, { lamp: b.lamp, aim: b.aim, cone: b.cone, lampCol: b.lampCol, shade: b.shade || 0, SM: null, map: null }); this.sunOld.add(k); } Q.lampK = same ? mix(a.lampK, b.lampK, q) : old ? mix(a.lampK, 0, q / 0.4) : mix(0, b.lampK, (q - 0.4) / 0.6); this.roomTurn = (this.roomTurn || 0) + 1; };
    Q.view = to; if (!ms) { set(1); this.need(); return Promise.resolve(); } return this.tween(ms, (q) => { if (my === Q.moods) set(q); }, ease.sine);
  }
  up(k, g) { const gl = this.gl, s = solidFirst(g); if (this.m[k]) drop(gl, this.m[k]); else this.own.push(k); this.m[k] = mesh(gl, g); this.m[k].solid = s; }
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
      this.enterRoom(this.back(0, eye)[2] < P.zw - P.gates[k].d ? k : 0); this.far = mix(d0, d1, s); this.res = 1 - 0.15 * Math.sin(t * Math.PI);
      this.free = { eye, at: eye.map((v, i) => v + n[i] * l), fov: mix(a.fov, b.fov, s), sx: mix(a.sx, b.sx, s), sy: mix(a.sy, b.sy, s), near: 0.9 }; };
    return this.tween(dur, (s, t) => { if (my === this.flight) set(s, t); }, e).then(() => { if (my !== this.flight) return; this.enterRoom(to); this.free = view ? b : null; this.far = d1; this.res = 1; this.VP = null; this.need(); return true; }); // true = nikdo ho cestou nezastavil
  }
  where(k) { const i = this.things[k]; return i.W || (i.move ? mul(i.T, i.move) : i.T); } // v souřadnicích, ve kterých věc stojí (fr)
  show(k, on = true) { const i = this.things[k]; if (i && !!i.hide === on) { i.hide = !on; this.sunOld.add(i.room); this.roomTurn = (this.roomTurn || 0) + 1; this.need(); } }
  glow(group, v = 0.2) { if (this.glowing === group) return; this.glowing = group; for (const k in this.things) { const i = this.things[k]; i.glow = Math.max(i.keep || 0, group && (i.group === group || k === group) ? v : 0); } for (const p of this.pieces.values()) if (p.name) p.glow = p.name === group ? v * 1.4 : 0; this.need(); }
  hit(px, py, only = null) { // věc pod kurzorem
    const [o, d] = this.ray(px, py), R = {}; let best = null, bt = 1e9;
    for (const h of this.hits) { if ((h.room || 0) !== this.room || (only && !only(h.to))) continue; const f = h.fr ?? 0; let [O, D] = R[f] ||= [into(this.Fi[f], o), into(this.Fi[f], d, 0)], a = 0, b = 1e9; if (h.on) { const M = invert(this.where(h.on)); O = into(M, O); D = into(M, D, 0); if (h.disc) { const t = (h.hi[1] / 2 - O[1]) / D[1]; if (t > 0 && t < bt && Math.hypot(O[0] + D[0] * t, O[2] + D[2] * t) < h.disc) { bt = t; best = h.to; } continue; } } /* h.on: místo ke klepnutí jde s věcí, ať zrovna leží kdekoli; h.disc: je kulaté */ for (let i = 0; i < 3; i++) { const t1 = (h.lo[i] - O[i]) / D[i], t2 = (h.hi[i] - O[i]) / D[i]; a = Math.max(a, Math.min(t1, t2)); b = Math.min(b, Math.max(t1, t2)); } if (a < b && a < bt && !(h.r && Math.hypot(O[0] + D[0] * a - (h.lo[0] + h.hi[0]) / 2, O[2] + D[2] * a - (h.lo[2] + h.hi[2]) / 2) > h.r)) { bt = a; best = h.to; } } // h.r: na podlaze leží kruh, ne čtverec
    return best;
  }
  box(to) { // obdélník na obrazovce, který věc zabírá
    const VP = this.VP || this.viewProj(), r = [1e9, 1e9, -1e9, -1e9]; for (const h of this.hits) if (h.to === to && (h.room || 0) === this.room) { const V = h.on ? chain(VP, this.F[h.fr ?? 0], this.where(h.on)) : mul(VP, this.F[h.fr ?? 0]); for (let c = 0; c < 8; c++) { const p = project(V, [c & 1 ? h.hi[0] : h.lo[0], c & 2 ? h.hi[1] : h.lo[1], c & 4 ? h.hi[2] : h.lo[2]]), x = (p[0] + 1) / 2 * this.w, y = (1 - p[1]) / 2 * this.h; r[0] = Math.min(r[0], x); r[1] = Math.min(r[1], y); r[2] = Math.max(r[2], x); r[3] = Math.max(r[3], y); } }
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
  // Kolik času dá snímku karta (kde to prohlížeč umí změřit; na telefonu ne, tam měření samo zdržuje); průměr posledních je v this.gpu. Začne měřit a vrátí true, pokud se má měření po snímku ukončit.
  clock() {
    const gl = this.gl, X = this.timer ??= gl.getExtension('EXT_disjoint_timer_query_webgl2') || false, q = this.asked; if (!X || this.phone) return false;
    if (q) { if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return false; const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; if (!gl.getParameter(X.GPU_DISJOINT_EXT)) this.gpu = mix(this.gpu ?? ms, ms, 0.3); gl.deleteQuery(q); }
    gl.beginQuery(X.TIME_ELAPSED_EXT, this.asked = gl.createQuery()); return true;
  }
  // Když snímky v pohybu nestíhají, počítá se jich v každém míň bodů (share), a když ani to nestačí, zmenší se celé plátno. Jakmile je zase čas, body se vrátí.
  // Na baterii zpomalí snímky sám prohlížeč, i když karta skoro stojí: tam by ubrané body nepomohly, jen by obraz změkl (idle).
  pace(t) {
    const d = t - (this.lastT || t); this.lastT = t; if (!d || d > 250) return; this.beat = mix(this.beat ?? 16, d, 0.1); if (++this.beats < 16) return; const v = this.speed ?? 1, idle = this.gpu ? this.beat / this.gpu : 0;
    if (this.beat > 21 && idle < 2.2 && v > 0.65 && this.share > 0.46 && this.free) { this.speed = v * 0.88; this.beats = 0; } else if (this.beat > 36 && idle < 2.2 && this.quality > 0.62 && this.beats > 30) { this.quality = Math.max(0.62, this.quality * 0.87); this.beats = 0; this.onQuality?.(this.quality); this.sizeOnly(); } else if ((this.beat < 14 || idle > 3) && v < 1 && this.beats > 60) { this.speed = Math.min(1, v * 1.08); this.beats = 0; }
  }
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
    return this.tween(dur, (k, t) => { if (my !== this.flight) return; const c = b || this.tableCam(); this.res = 1 - 0.15 * Math.sin(t * Math.PI); this.far = mix(d0, d1, k); this.free = { eye: m3(a.eye, c.eye, k), at: m3(a.at, c.at, k), fov: mix(a.fov, c.fov, k), sx: mix(a.sx || 0, c.sx || 0, k), sy: mix(a.sy || 0, c.sy || 0, k) }; }, e).then(end);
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
  hurry() { for (let n = 0; n < 4 && this.tweens.size; n++) for (const w of [...this.tweens]) { this.tweens.delete(w); w.fn(w.e(1), 1); w.done(); } this.need(); } // všechny rozběhnuté pohyby rovnou na konec
  marks(d) { const gl = this.gl; this.marksData.set(d); gl.bindTexture(gl.TEXTURE_2D, this.tMarks); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 8, 8, gl.RGBA, gl.UNSIGNED_BYTE, this.marksData); this.need(); }
  // obláček: p na desce; fr = místo toho v souřadnicích té místnosti a v jejím měřítku
  puff(p, { fr = null, kind = 0, life = 1.1, s0 = 0.12, s1 = 0.5, sy = 1, col = [0.62, 0.6, 0.55], a = 0.55, rise = 0.5, drift: dr0 = [0, 0, 0], g = 0, delay = 0, fade = 1, spin = 1.2, up = false, flat = false } = {}) {
    if (fr === null) p = this.world(p); else { const k = Math.hypot(...into(this.F[fr], [0, 1, 0], 0)); p = this.out(fr, p); s0 *= k; s1 *= k; rise *= k; g *= k; } const drift = fr === null ? this.world(dr0) : into(this.F[fr], dr0, 0), r0 = up ? 0 : Math.random() * 6.28, dr = up ? 0 : (Math.random() - 0.5) * spin; this.fx.push({ kind, life, delay, up, flat, seed: Math.random() * 9, at: (k) => ({ p: [p[0] + drift[0] * k, p[1] + rise * (g ? k : ease.out(k)) + drift[1] * k - g * k * k, p[2] + drift[2] * k], s: mix(s0, s1, ease.out(k)), sy, r: r0 + dr * k, c: [...col, a * Math.pow(1 - k, fade)] }) }); this.wake();
  }

  // ---------- smyčka ----------
  need() { this.dirty = true; this.wake(); }
  wake() { if (!this.raf && !this.lost && !this.asleep && this.plan && !document.hidden) this.raf = requestAnimationFrame((t) => this.frame(t)); }
  lights(r) { const q = this.rooms[r]; return !!q && (q.heat > 0.02 || q.flames.some((f) => f.on > 0.02)); }
  get alive() { return !this.reduced && (this.fires.size > 0 || (this.free ? this.lights(this.room) || this.seen.some(([r]) => this.lights(r)) : false)); } // hoří něco, co je vidět?
  frame(t) {
    this.raf = 0; if (this.lost) return; this.time = t / 1000;
    if (this.tweens.size) { this.dirty = true; this.shadowDirty = true; for (const w of [...this.tweens]) { w.t0 ??= t; if (t - w.t0 < w.delay) continue; const k = clamp((t - w.t0 - w.delay) / w.dur); w.fn(w.e(k), k); if (k >= 1) { this.tweens.delete(w); w.done(); } } }
    const moving = this.tweens.size > 0; if (this.pulse && !this.reduced && t - (this.lastFlame || 0) > 30) this.dirty = true; if (moving || (this.dirty && this.free)) this.pace(t); else this.lastT = 0;
    if (this.dirty) this.calmed = 0; else if (this.free && this.calmed < CALM) { this.calmed++; this.dirty = this.again = true; } // obraz stojí: ještě pár snímků ho zostří
    if (this.dirty || this.fx.length || t - (this.lastFlame || 0) > 30) { this.lastFlame = t; const on = (moving || !!this.free) && this.clock(); this.render(); if (on) this.gl.endQuery(this.timer.TIME_ELAPSED_EXT); }
    if (moving || this.fx.length || this.pulse || this.alive || !this.settled) this.wake();
  }
  get settled() { return !this.dirty && (!this.free || this.calmed >= CALM); } // obraz je hotový
  // Světlo v lodi přejde do jiné nálady: v = 8 čísel a síla šesti světlých míst (viz CLEAR), where = kde ta místa jsou; bez v je všude světlo stejné. V lodi nic nemizí, jen to ustoupí.
  gloom(v = null, ms = 0, where = null) {
    const a = this.veil, b = CLEAR.slice(); if (v) for (let i = 0; i < 8; i++) b[i] = v[i]; for (let i = 0; i < 6; i++) { const p = where ? where[i] : a.subarray(8 + i * 4, 11 + i * 4); b.set(p, 8 + i * 4); b[11 + i * 4] = v ? v[8 + i] : 0; }
    const my = this.shades = (this.shades || 0) + 1, from = a.slice(); for (let i = 0; i < 6; i++) from.set(b.subarray(8 + i * 4, 11 + i * 4), 8 + i * 4); if (from.every((x, i) => x === b[i])) { this.veil = from; return Promise.resolve(); }
    const set = (q) => { this.veil = from.map((x, i) => x + (b[i] - x) * q); }; if (!ms || this.reduced) { set(1); this.need(); return Promise.resolve(); } return this.tween(ms, (q) => { if (my === this.shades) set(q); }, ease.sine);
  }

  // Jaký díl bodů obrazovky se za jeden snímek opravdu spočítá: na velké obrazovce kolem dvou milionů, na telefonu necelý milion; když karta nestíhá, ubere se (speed)
  get phone() { return navigator.maxTouchPoints > 0 && Math.min(this.w, this.h) < 600; }
  get share() { return clamp(Math.sqrt((this.phone ? 9e5 : 2e6) / (this.cv.width * this.cv.height)) * (this.speed ?? 1), 0.45, 1) * this.res; }
  targets() { // plátna mimo obraz: vyhlazované, hotový obraz s hloubkou, zrcadlo podlahy
    const gl = this.gl, W = this.cv.width, H = this.cv.height; if (this.rt && this.rt.W === W && this.rt.H === H) return this.rt; const o = this.rt; if (o) { for (const f of [o.f, o.g, o.r, o.b, ...o.hf]) gl.deleteFramebuffer(f); gl.deleteRenderbuffer(o.c); gl.deleteRenderbuffer(o.d); gl.deleteRenderbuffer(o.rd); for (const t of [o.t, o.z, o.rt, o.bt, o.bz, ...o.ht]) gl.deleteTexture(t); }
    const R = this.rt = { W, H, RW: Math.max(64, Math.round(W / 4)), RH: Math.max(64, Math.round(H / 4)) }, n = Math.min(W / this.w > 1.6 ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES)), rb = (fmt, w, h, s) => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); s ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, fmt, w, h) : gl.renderbufferStorage(gl.RENDERBUFFER, fmt, w, h); return b; }, tex = (fmt, w, h, f, lv = 1) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, lv, fmt, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, lv > 1 ? gl.LINEAR_MIPMAP_LINEAR : f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
    R.t = tex(gl.RGBA8, W, H, gl.LINEAR); R.z = tex(gl.DEPTH_COMPONENT24, W, H, gl.NEAREST); R.ht = []; R.hf = []; R.lv = 4; R.rt = tex(gl.RGBA8, R.RW, R.RH, gl.LINEAR, R.lv); R.rd = rb(gl.DEPTH_COMPONENT24, R.RW, R.RH, 0);
    const fb = (fn) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); fn(); return f; };
    // co je potřeba jen u stolu (vyhlazovaná deska, uložené pozadí), vznikne až tam; dvě vrstvy skládaného obrazu zase jen v lodi a v místnostech
    R.table = () => { if (R.f) return; R.c = rb(gl.RGBA8, W, H, n); R.d = rb(gl.DEPTH_COMPONENT24, W, H, n); R.bt = tex(gl.RGBA8, W, H, gl.NEAREST); R.bz = tex(gl.DEPTH_COMPONENT24, W, H, gl.NEAREST);
      R.f = fb(() => { gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, R.c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, R.d); }); R.b = fb(() => { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R.bt, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, R.bz, 0); }); };
    R.layers = () => { if (R.ht.length) return; for (let i = 0; i < 2; i++) { const t = R.ht[i] = tex(gl.RGB10_A2, W, H, gl.LINEAR); R.hf[i] = fb(() => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)); } R.now = 0; };
    R.g = fb(() => { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R.t, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, R.z, 0); }); R.r = fb(() => { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, R.rt, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, R.rd); }); return R;
  }
  render() {
    if (this.room > 2 && !this.rooms[this.room]?.ready) return; // telefon se otočil a místnost za dveřmi se teprve staví znovu: do té doby zůstane poslední obraz
    const gl = this.gl, R = this.targets();
    if (this.dirty) {
      const calm = !!this.again && !!this.free, part = this.free ? this.share : 1, light = [this.flash, this.dim, this.expo ?? 1, this.lampK ?? 1, this.rooms[this.room].bolt || 0, ...this.veil].reduce((a, v, i) => a + v * (i * 1.7 + 1), 0), w = R.w = Math.round(R.W * part), h = R.h = Math.round(R.H * part); this.dirty = this.again = false; this.count = (this.count || 0) + 1; this.jolt = Math.abs(light - (this.light ?? light)) > 1e-4 || this.turned !== this.roomTurn ? 6 : Math.max(0, (this.jolt || 0) - 1); this.light = light; this.turned = this.roomTurn; this.fine = this.free ? 0.75 * w / R.W : 1; this.free ? R.layers() : R.table(); this.grain = 2 * Math.tan((this.free ? this.free.fov : this.cam.fov) / 2) / R.H; if (this.shadowDirty) { this.drawShadow(); this.drawAO(); this.shadowDirty = false; }
      const VP = this.VP = this.viewProj(), main = this.free ? R.g : R.f, mirror = this.far > 0.6 && this.free && (calm ? this.calmed === 1 : (this.odd = !this.odd)), // za pohybu stačí zrcadlo podlahy každý druhý snímek
        hop = !this.free ? [0, 0] : HOP[calm ? this.calmed % HOP.length : (this.tick = ((this.tick || 0) + 1) % 16)], VJ = this.free ? mul(trans(2 * hop[0] / w, 2 * hop[1] / h, 0), VP) : VP, still = !this.free && !this.cam.shake; this.seen = this.room ? [] : this.through(VP); for (const r of [this.room, ...this.seen.map((q) => q[0])]) if (this.sunOld.delete(r)) this.drawSun(r);
      if (mirror) { // zrcadlo leštěné podlahy
        const F = ident(); F[5] = -1; F[13] = 2 * FY; const MV = chain(VP, this.F[this.room], F, this.Fi[this.room]), eye = this.eye, le = this.back(this.room, eye); gl.bindFramebuffer(gl.FRAMEBUFFER, R.r); gl.viewport(0, 0, R.RW, R.RH); gl.clearColor(0.2, 0.14, 0.09, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.eye = this.out(this.room, [le[0], 2 * FY - le[1], le[2]]); gl.frontFace(gl.CW); this.scene(MV, 1, R.RW, R.RH); gl.frontFace(gl.CCW); this.eye = eye; gl.bindTexture(gl.TEXTURE_2D, R.rt); gl.generateMipmap(gl.TEXTURE_2D);
      }
      // u stolu: místnost kolem se kreslí znovu, jen když se změní pohled nebo světlo (key), a z desky jen kousek, ve kterém se něco pohnulo (area; null = všechno)
      const key = still && [...VP, this.far, this.dim, this.sun, this.expo ?? 1, this.flash, this.lampK ?? 1, this.roomTurn || 0, ...this.veil, ...this.rooms[0].flames.map((f) => f.on)].join(), had = still && R.key === key, area = still ? this.touched(R, VP, key) : R.was = null, part1 = had && area && !this.phone; if (part1) { gl.enable(gl.SCISSOR_TEST); gl.scissor(area[0], area[1], area[2] - area[0], area[3] - area[1]); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, main); gl.viewport(0, 0, w, h); gl.clearColor(0.03, 0.02, 0.015, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const copy = (a, b) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b); gl.blitFramebuffer(0, 0, R.W, R.H, 0, 0, R.W, R.H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, R.W, R.H, 0, 0, R.W, R.H, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, R.f); };
      const kept = () => { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.useProgram(this.pBg.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.bt); gl.uniform1i(this.pBg.u.uT, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, R.bz); gl.uniform1i(this.pBg.u.uZ, 1); gl.uniform1f(this.pBg.u.uK, 1 - this.dusk); gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.activeTexture(gl.TEXTURE0); gl.depthFunc(gl.LEQUAL); }; // uložená místnost i s hloubkou
      if (still) {
        if (!had) { const again = this.twice === key; this.shade = again ? 0 : this.dusk; this.scene(VP, 0, R.W, R.H, 'pozadi'); if (again) { copy(R.f, R.b); R.key = key; } this.twice = key; } if (R.key === key && (had || this.dusk > 0)) kept();
        this.scene(VP, 0, R.W, R.H, 'deska', part1 && area);
      } else { this.scene(VJ, 0, w, h); this.beams(VJ); }
      if (this.free) this.compose(R, VP, hop, calm); else if (part1) { // hloubka pro plameny a dým se v tom kousku nakreslí znovu; překládat ji z vyhlazovaného plátna by stálo víc než celý tah
        R.hVP = null; gl.bindFramebuffer(gl.FRAMEBUFFER, R.g); gl.colorMask(false, false, false, false); kept(); this.menDepth(VP, area); gl.colorMask(true, true, true, true); gl.disable(gl.SCISSOR_TEST);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.g); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      } else { R.hVP = null; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.g); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); if (this.phone || !still) gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); } this.onframe?.(VP);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, R.W, R.H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.useProgram(this.pQ.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, R.hVP ? R.ht[R.now] : R.t); gl.uniform1i(this.pQ.u.uT, 0); gl.uniform2f(this.pQ.u.uK, 1 / R.W, 1 / R.H); gl.uniform1f(this.pQ.u.uVig, this.vignette ?? 0.42); gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.drawFx(this.VP, R);
  }
  compose(R, VP, hop, calm) { // viz FS_MIX
    const gl = this.gl, u = this.pMix.u, a = R.now, b = R.now = 1 - a, same = R.hVP && VP.every((v, i) => v === R.hVP[i]); gl.bindFramebuffer(gl.FRAMEBUFFER, R.hf[b]); gl.viewport(0, 0, R.W, R.H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.useProgram(this.pMix.p); [[R.t, u.uT], [R.z, u.uZ], [R.ht[a], u.uH]].forEach(([t, l], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(l, i); }); gl.activeTexture(gl.TEXTURE0);
    gl.uniform2f(u.uR, R.w, R.h); gl.uniform2f(u.uJ, hop[0], hop[1]); gl.uniform2f(u.uO, 1 / R.W, 1 / R.H); gl.uniform1i(u.uMode, !R.hVP ? 0 : calm && same ? 2 : 1); if (!calm) this.trust = same ? 8 : 3; gl.uniform1f(u.uN, this.calmed - 1 + this.trust); const loose = same && !this.jolt; gl.uniform1f(u.uNew, loose ? 0.08 : same ? 0.25 : 0.13); gl.uniform1f(u.uWide, loose ? 2 : 1.25); // trust: kolika snímkům se rovná to, co zbylo z pohybu; jolt: blesk, opona, věc, která se objevila nebo zmizela, mění obraz naráz a pár snímků se starému obrazu nevěří
    if (R.hVP) gl.uniformMatrix4fv(u.uBack, false, mul(R.hVP, invert(VP))); R.hVP = VP; gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  // U stolu se mezi dvěma snímky mění jen okolí figur, které se hýbou, a označená pole: světlo na desce stojí a dál než její stín žádná figura nesahá.
  // Vrátí obdélník na plátně, ve kterém to všechno leží (třeba i prázdný), nebo null, když se změnilo světlo na celé desce.
  touched(R, VP, key) {
    const last = R.was, old = last && last.key === key ? last : null, g = [this.spin, this.dusk, ...this.spots].join(), now = R.was = { key, g, M: this.marksData.slice(), P: new Map() }, box = () => [1e9, 1e9, -1e9, -1e9], r = box(), join = (b) => { for (let i = 0; i < 2; i++) { r[i] = Math.min(r[i], b[i]); r[i + 2] = Math.max(r[i + 2], b[i + 2]); } };
    const see = (b, [x, y, z]) => { const w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15]; for (let i = 0; i < 2; i++) { const v = ((VP[i] * x + VP[4 + i] * y + VP[8 + i] * z + VP[12 + i]) / w + 1) / 2 * (i ? R.H : R.W); b[i] = Math.min(b[i], v - 6); b[i + 2] = Math.max(b[i + 2], v + 6); } };
    for (const p of this.pieces.values()) {
      if (p.off) continue; const s = [p.type, p.side, p.x, p.y, p.z, p.tilt, p.tiltAxis, p.spin, p.scale, p.sx, p.glow, p.alpha, p.heat ? this.time : 0, p.grey, p.chip, p.chipY, p.chipS, p.seal, p.sealS, p.chain, p.W].join(), o = old && old.P.get(p); if (o && o.s === s) { now.P.set(p, o); continue; }
      const b = box(); this.parts(p, (m, M4) => { for (let k = 0; k < 8; k++) { const q = into(M4, m.c.map((v, i) => v + (k >> i & 1 ? 1 : -1) * m.e[i])), t = LAMP[1] / (LAMP[1] - q[1]); see(b, q); if (q[1] > 0) see(b, [mix(LAMP[0], q[0], t), 0, mix(LAMP[2], q[2], t)]); } }); // i se stínem
      if (!p.W) for (const a of [-0.8, 0.8]) for (const c of [-0.8, 0.8]) see(b, this.world([p.x + a, 0, p.z + c])); now.P.set(p, { s, b }); join(b); if (o) join(o.b); // a s přítmím pod sebou
    }
    if (old) for (const [p, o] of old.P) if (!now.P.has(p)) join(o.b); // odešla z desky
    for (let i = 0; i < 64; i++) if (!old || (this.pulse && now.M[i * 4] & 72) || [0, 1, 2, 3].some((k) => now.M[i * 4 + k] !== old.M[i * 4 + k])) { const b = box(), x = (i & 7) - 4, z = 4 - (i >> 3); for (const u of [0, 1]) for (const v of [0, 1]) see(b, this.world([x + u, 0, z - v])); join(b); }
    if (!old || old.g !== g) return null; const a = [Math.max(0, Math.floor(r[0])), Math.max(0, Math.floor(r[1])), Math.min(R.W, Math.ceil(r[2])), Math.min(R.H, Math.ceil(r[3]))]; return a[2] > a[0] && a[3] > a[1] ? a : [0, 0, 0, 0];
  }
  beside(p, area) { const o = area && this.rt.was.P.get(p); return !!o && (o.b[0] > area[2] || o.b[2] < area[0] || o.b[1] > area[3] || o.b[3] < area[1]); } // figura do překreslovaného kousku nezasahuje
  menDepth(VP, area) { const gl = this.gl, u = this.pZ.u; gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.useProgram(this.pZ.p); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uM, false, rot(this.spin, 0, 1, 0)); draw(gl, this.m.board); const near = Math.hypot(...this.eye) - 2; for (const p of this.pieces.values()) if (!p.off && !this.beside(p, area)) this.parts(p, (m, M4) => { gl.uniformMatrix4fv(u.uM, false, M4); draw(gl, this.rough(m, near, 1.1)); }); }
  scene(VP, mirror, W, H, part = '', area = null) {
    const gl = this.gl; gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true); if (part === 'deska') { this.common(this.pMen, VP, 1, 0, W, H, -1); this.men(this.pMen.u, area); return; }
    this.chamber(this.room, VP, mirror, W, H, part); if (mirror || !this.seen.length) return;
    gl.enable(gl.SCISSOR_TEST); for (const [r, x0, y0, x1, y1] of this.seen) { const x = Math.floor(x0 * W), y = Math.floor(y0 * H); gl.scissor(x, y, Math.ceil(x1 * W) - x + 1, Math.ceil(y1 * H) - y + 1); this.chamber(r, VP, 0, W, H, part, [x0, y0, x1, y1]); } gl.disable(gl.SCISSOR_TEST);
  }
  // Co je z místnosti r v záběru (rect = kde na obrazovce je vidět, v poměru k ní) a která podoba komu stačí: [jméno, věc, kde stojí, síť]
  inView(r, V, mirror, [x0, y0, x1, y1] = [0, 0, 1, 1]) {
    const row = (k) => [V[k], V[4 + k], V[8 + k], V[12 + k]], W = row(3), side = (A, a, s) => { const p = A.map((v, i) => s * (v - a * W[i])), l = Math.hypot(p[0], p[1], p[2]); return p.map((v) => v / l); }, X = row(0), Y = row(1), P = [side(X, 2 * x0 - 1, 1), side(X, 2 * x1 - 1, -1), side(Y, 2 * y0 - 1, 1), side(Y, 2 * y1 - 1, -1)], K = Math.hypot(this.F[r][0], this.F[r][1], this.F[r][2]), at = (p, c) => p[0] * c[0] + p[1] * c[1] + p[2] * c[2] + p[3], o = [];
    for (const n in this.things) { const i = this.things[n]; if (i.hide || i.live || i.room !== r || (mirror && !MIRROR.test(n))) continue; const M = this.pose(n), m = this.m[i.mesh], c = into(M, m.c), s = Math.hypot(M[0], M[1], M[2]), q = s * m.r; if (P.some((p) => at(p, c) < -q)) continue; o.push([n, i, M, this.rough(m, at(W, c) - q * K, s * K)]); }
    const far = (k, near, u) => this.rough(this.m[k], near, u); o.room = r === this.room ? this.m['room' + r] : far('room' + r, at(W, this.plan.sill[r] || [0, 0, 0]) - 3 * K, K); if (!r) o.table = far('table', Math.hypot(...this.eye) - 9, 1); return o;
  }
  chamber(r, VP, mirror, W, H, part, rect) { // jedna místnost se vším, co v ní stojí
    const gl = this.gl, k = this.far, V = mul(VP, this.F[r]), L = this.inView(r, V, mirror, rect); if (!mirror) this.depthFirst(VP, V, r, part, L); const glass = L.filter((q) => q[1].alpha), O = this.m['outer' + r], lay = (P, from, to) => { // from–to: všechny trojúhelníky, jen plné plochy, nebo jen malby s otvory
      this.common(P, V, k, mirror, W, H, r); const u = P.u; gl.uniformMatrix4fv(u.uM, false, ident()); for (const m of [L.room, O]) draw(gl, m, from(m), to(m)); if (!r) { gl.uniformMatrix4fv(u.uM, false, this.Fi[0]); draw(gl, L.table, from(L.table), to(L.table)); } for (const q of L) if (!q[1].alpha && to(q[3]) > from(q[3])) this.thing(u, ...q, from(q[3]), to(q[3])); }, all = (m) => m.n, none = () => 0, full = (m) => m.solid ?? m.n;
    if (mirror) lay(this.pHole, none, all); else { gl.depthMask(false); lay(this.pRoom, none, full); gl.depthMask(true); lay(this.pHole, full, all); } // hloubku plných ploch už uložil depthFirst
    if (!mirror && !part && !r) { this.common(this.pMen, VP, 1, mirror, W, H, -1); this.men(this.pMen.u); }
    if (glass.length && !mirror) { const u = this.pHole.u; this.common(this.pHole, V, k, mirror, W, H, r); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); for (const q of glass) { gl.uniform1f(u.uAlpha, q[1].alpha); this.thing(u, ...q); } gl.depthMask(true); gl.disable(gl.BLEND); }
  }
  async photo(g, { size = 192, yaw = 0, pitch = 0.2, fov = 0.42 } = {}) { // jediný předmět na průhledném pozadí
    const gl = this.gl, S = size * 2, m = mesh(gl, g), lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < g.v.length; i += 10) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], g.v[i + k]); hi[k] = Math.max(hi[k], g.v[i + k]); }
    if (this.shadowDirty) { this.drawShadow(); this.drawAO(); this.shadowDirty = false; } if (this.sunOld.delete(0)) this.drawSun(0); this.targets(); const at = [0, 6.5, 0.5], c = lo.map((v, k) => (v + hi[k]) / 2), M = trans(at[0] - c[0], at[1] - c[1], at[2] - c[2]), n = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const P0 = (d) => mul(perspective(fov, 1, 0.5, 60), lookAt(at.map((v, i) => v + n[i] * d), at, [0, 1, 0])), wide = (d) => { const vp = mul(P0(d), M), e = [9, -9, 9, -9]; for (let i = 0; i < g.v.length; i += 10) { const q = project(vp, [g.v[i], g.v[i + 1], g.v[i + 2]]); e[0] = Math.min(e[0], q[0]); e[1] = Math.max(e[1], q[0]); e[2] = Math.min(e[2], q[1]); e[3] = Math.max(e[3], q[1]); } return e; };
    let a = 2, b = 24; for (let i = 0; i < 12; i++) { const d = (a + b) / 2, e = wide(d); if (e[1] - e[0] > 1.88 || e[3] - e[2] > 1.88) a = d; else b = d; } const e = wide(b), F = perspective(fov, 1, 0.5, 60); F[8] = (e[0] + e[1]) / 2; F[9] = (e[2] + e[3]) / 2; const eye = at.map((v, i) => v + n[i] * b), VP = mul(F, lookAt(eye, at, [0, 1, 0]));
    const C = gl.createRenderbuffer(), D = gl.createRenderbuffer(), f = gl.createFramebuffer(), t = gl.createTexture(), f2 = gl.createFramebuffer(), ms = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); gl.bindRenderbuffer(gl.RENDERBUFFER, C); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.RGBA8, S, S); gl.bindRenderbuffer(gl.RENDERBUFFER, D); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH_COMPONENT24, S, S);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, C); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, D); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, S, S); gl.bindFramebuffer(gl.FRAMEBUFFER, f2); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, S, S); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); const old = this.dim, dusk = this.veil; this.dim = 1; this.veil = CLEAR; this.common(this.pHole, VP, 1, 1, S, S, 0, eye); this.veil = dusk; const u = this.pHole.u; gl.uniformMatrix4fv(u.uSM, false, NOWHERE); gl.uniform1f(u.uS, 1); gl.uniform3fv(u.uSunCol, [0, 0, 0]); gl.uniform3fv(u.uLamp, [at[0] - 3, at[1] + 7, at[2] + 5]); gl.uniform3fv(u.uLampCol, [2.5, 2.2, 1.8]); gl.uniform4fv(u.uCandL, [at[0] + 4, at[1] + 1.5, at[2] + 4, 1]); gl.uniform4fv(u.uCandR, [at[0] - 5, at[1] + 1, at[2] + 3, 1]); gl.uniform3fv(u.uCandCol, [1.5, 1.2, 0.9]); gl.uniform1f(u.uFloorY, -99); gl.uniform1f(u.uLit, 0.07); gl.uniformMatrix4fv(u.uM, false, M); draw(gl, m);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f2); gl.blitFramebuffer(0, 0, S, S, 0, 0, S, S, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, f2); const px = new Uint8Array(S * S * 4), B = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, B); gl.bufferData(gl.PIXEL_PACK_BUFFER, px.length, gl.STREAM_READ); gl.readPixels(0, 0, S, S, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.dim = old;
    for (const x of [C, D]) gl.deleteRenderbuffer(x); gl.deleteFramebuffer(f); gl.deleteFramebuffer(f2); gl.deleteTexture(t); drop(gl, m);
    const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); do await new Promise((r) => setTimeout(r, 12)); while (gl.clientWaitSync(done, 0, 0) === gl.TIMEOUT_EXPIRED); gl.deleteSync(done); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, B); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(B); // stránka mezitím žije dál
    const big = document.createElement('canvas'), o = document.createElement('canvas'); big.width = big.height = S; o.width = o.height = size; const im = new ImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = ((S - 1 - y) * S + x) * 4, j = (y * S + x) * 4, A = px[i + 3] || 1; for (let k = 0; k < 3; k++) im.data[j + k] = Math.min(255, px[i + k] * 255 / A); im.data[j + 3] = px[i + 3]; } big.getContext('2d', { willReadFrequently: true }).putImageData(im, 0, 0); const c2 = o.getContext('2d', { willReadFrequently: true }); c2.imageSmoothingQuality = 'high'; c2.drawImage(big, 0, 0, size, size); return o;
  }
  depthFirst(VP, V, r, part, L) { const gl = this.gl, u = this.pZ.u, d = (m, n = m.n) => { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, n, m.type, 0); }; gl.useProgram(this.pZ.p); gl.colorMask(false, false, false, false); if (!part && !this.spin && !r) { gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uM, false, rot(0, 0, 1, 0)); d(this.m.board); }
    gl.uniformMatrix4fv(u.uVP, false, V); gl.uniformMatrix4fv(u.uM, false, ident()); const A = L.room, B = this.m['outer' + r]; d(A, A.solid); d(B, B.solid); if (!r) { gl.uniformMatrix4fv(u.uM, false, this.Fi[0]); d(L.table); } for (const [, i, M, m] of L) { if (i.alpha || !m.solid) continue; gl.uniformMatrix4fv(u.uM, false, M); d(m, m.solid); } gl.colorMask(true, true, true, true); }
  pose(n) { const i = this.things[n]; let T = this.where(n); if (i.fr === -1) T = mul(this.Fi[0], T); if (i.hinge) T = mul(T, rot(i.hinge * (this.doors ?? 1) * 1.95, 0, 1, 0)); return T; } // v souřadnicích místnosti
  moved(o, M, m) { // pohnulo se to od minulého snímku?
    if (o.seen !== this.count) { let h = 0; for (let k = 0; k < 16; k++) h += M[k] * (k * 1.7 + 1); o.went = o.sum !== undefined && (Math.abs(h - o.sum) > 1e-4 || o.shape !== m); if (o.went || o.sum === undefined) o.sum = h; o.shape = m; o.seen = this.count; } return o.went;
  }
  thing(u, n, i, M, m, from, to) { const gl = this.gl, g = i.glint && this.rooms[i.room].glint; gl.uniformMatrix4fv(u.uM, false, M); gl.uniform1f(u.uStay, !i.alpha && this.moved(i, M, m) ? 0 : 1); gl.uniform1f(u.uGlow, i.glow); gl.uniform1f(u.uLit, i.lit || 0); if (i.own) gl.uniform1f(u.uOwn, this.own3(i)); if (g) gl.uniform3f(u.uGlint, i.glint[0] * g, i.glint[1], i.glint[2]); draw(gl, m, from, to); if (g) gl.uniform3f(u.uGlint, 0, 0, 0); if (i.own) gl.uniform1f(u.uOwn, 0); }
  own3(i) { return typeof i.own === 'number' ? i.own : this.veil[i.own[0]] * i.own[1]; } // vlastní světlo věci v přítmí: číslo, nebo [které číslo z veil, kolikrát]
  common(P, V, k, mirror, W, H, r, eye = this.back(r, this.eye)) { // r = v čích souřadnicích se kreslí
    const gl = this.gl, u = P.u, d = this.dim, q = Math.max(0, r), Q = this.rooms[q], bolt = Q.bolt || 0, N0 = this.Fi[0], S = this.plan.k, f = this.reduced ? 1 : 0.94 + 0.06 * Math.sin(this.time * 3.1); gl.useProgram(P.p);
    gl.uniformMatrix4fv(u.uVP, false, V); gl.uniformMatrix4fv(u.uSM, false, r < 0 ? this.SM : r ? Q.SM || NOWHERE : mul(this.SM, this.F[0])); gl.uniformMatrix4fv(u.uSun, false, r < 0 ? mul(this.SUNM[0], N0) : this.SUNM[r] || NOWHERE); gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uLamp, r < 0 ? LAMP : r ? Q.lamp || LAMP : this.back(0, LAMP)); gl.uniform1f(u.uS, r ? 1 : S); gl.uniform4fv(u.uNav, r < 0 ? [N0[12], N0[13], N0[14], 1 / S] : [0, 0, 0, 1]);
    gl.uniform3fv(u.uAim, r > 0 && Q.aim || [0, 1, 0]); gl.uniform2fv(u.uCone, r > 0 && Q.cone || [0.38, 0.82]); gl.uniform3fv(u.uTone, !(r > 0 && Q.tone) ? [1, 1, 1] : bolt ? Q.tone.map((v, i) => mix(v, COLD[i], clamp(bolt * 1.6))) : Q.tone); gl.uniform3fv(u.uLampCol, (Q.lampCol || [1.0, 0.84, 0.62]).map((x) => x * d * (this.lampK ?? 1) * (Q.lampK ?? 1) * (Q.fade ?? 1) * (1 + 2 * bolt) * 1.9)); gl.uniform1f(u.uWinX, Q.win); gl.uniform3fv(u.uSunDir, SUN); gl.uniform3fv(u.uSunCol, [1.0, 0.83, 0.58].map((x) => x * d * (P === this.pMen ? k * this.far ** 2 : k) * this.sun * Q.sun * (r > 0 ? 1 : this.veil[4]) * 2.2)); gl.uniform3fv(u.uLo, Q.box[0]); gl.uniform3fv(u.uHi, Q.box[1]); gl.uniform4fv(u.uConch, Q.conch); gl.uniform1f(u.uGild, Q.gild); if (u.uCrypt) gl.uniform1f(u.uCrypt, r === 3 ? 1 : 0);
    if (u.uCandL) { const c = [0, 1].map((l) => { const L = Q.flames.filter((x) => x.l === l); return L.length ? L.reduce((a, x) => a + x.on, 0) / L.length : 1; }); gl.uniform4fv(u.uCandL, [...Q.light[0], c[0]]); gl.uniform4fv(u.uCandR, [...Q.light[1], c[1]]);
      const n = new Float32Array(16); if (!r) this.plan.angels.forEach((M4, i) => { const h = this.plan.niches.find((v) => Math.abs(v[0] - M4[12]) < 0.1 && Math.abs(v[1] - M4[13]) < 0.1), a = h[1] - 0.45, b = h[2] + this.plan.nr + 0.6; n.set([M4[12], (a + b) / 2, (b - a) / 2, this.night[i]], i * 4); }); gl.uniform4fv(u.uNight, n); gl.uniform1f(u.uNightR, this.plan.nr);
      gl.uniform3fv(u.uCandCol, (Q.candCol || [1, 0.56, 0.22]).map((x) => x * f * 1.5 * (0.4 + 0.6 * k))); gl.uniform4fv(u.uBox, Q.boxes); gl.uniform1i(u.uBoxN, Q.boxN); }
    { const v = this.veil, o = r < 1 ? 0 : r < 3 ? v[4 + r] : 1, A = o ? NONE : v.slice(8); if (!o) A[3] *= 0.5; /* stěna za stolcem je tmavší než on sám */ gl.uniform4fv(u.uVeil, o ? [o, o, o, o] : [v[0], v[1], v[2], r ? v[3] : v[3] * mix(0.46, 1, clamp(v[3] * 2.5 - 1.5))]); gl.uniform1f(u.uOwn, 0); /* mramor stolu je tmavší než deska na něm */ gl.uniform4fv(u.uAura, A); gl.uniform1f(u.uCorn, this.plan.corn); }
    gl.uniform4fv(u.uA, this.uA); gl.uniform4fv(u.uB, this.uB); gl.uniform1f(u.uDim, d * k * ((Q.dim ?? 1) * (Q.fade ?? 1) + bolt)); if (u.uGlint) gl.uniform3f(u.uGlint, 0, 0, 0); gl.uniform1f(u.uTime, this.reduced ? 0 : this.time); gl.uniform1f(u.uFlash, this.flash); gl.uniform1f(u.uExpo, this.expo ?? 1); gl.uniform1f(u.uMirror, mirror || 0); gl.uniform1f(u.uFine, mirror ? 1 : this.fine ?? 1); gl.uniform1f(u.uFloorY, r < 0 ? TF : FY); gl.uniform2f(u.uRes, W, H); if (u.uReflK) gl.uniform1f(u.uReflK, r === this.room ? clamp((this.time - (this.since ?? -9)) * 2.5) : 0);
    [[this.tGrain, u.uGrain], [this.tDecal, u.uDecal], [this.tFloor, u.uFloor], [this.tBoard, u.uBoard], [this.ao.t, u.uAO], [this.tMarks, u.uMarks], [(r > 0 && Q.map || this.shadow).t, u.uShadow], [(this.sunMaps[q] || this.shadow).t, u.uSunMap], [mirror ? null : this.rt.rt, u.uRefl], [Q.tex || this.tDecal, u.uFresco]].forEach(([t, loc], i) => { if (!loc) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, i); }); gl.activeTexture(gl.TEXTURE0);
    if (u.uSpot) { gl.uniform4fv(u.uSpot, this.spots); gl.uniform1f(u.uDusk, this.dusk); }
    gl.uniform1f(u.uGlow, 0); gl.uniform1f(u.uAlpha, 1); gl.uniform1f(u.uStay, 1); gl.uniform1f(u.uLit, 0); gl.uniform1f(u.uHeat, 0); gl.uniform3f(u.uGlowCol, 1, 0.76, 0.36);
  }
  men(u, area = null) {
    const gl = this.gl, near = Math.hypot(...this.eye) - 2; gl.uniformMatrix4fv(u.uM, false, rot(this.spin, 0, 1, 0)); draw(gl, this.m.board); const fade = [];
    const one = (p) => { const s = SIDES[p.side], g = p.grey || 0, G = (c) => { const l = (c[0] + c[1] + c[2]) / 3; return c.map((v) => mix(v, l * 0.7, g)); }; gl.uniform3fv(u.uBody, G(s.body)); gl.uniform3fv(u.uTrim, G(s.trim)); gl.uniform3fv(u.uFace, G(s.face)); gl.uniform3fv(u.uAccent, p.chip || s.accent); gl.uniform1f(u.uGlow, p.glow || 0); gl.uniform1f(u.uOwn, p.own ? this.own3(p) : 0); gl.uniform1f(u.uAlpha, p.alpha ?? 1); gl.uniform1f(u.uHeat, p.heat || 0); let first = true; this.parts(p, (m, M4) => { if (first && this.free) { gl.uniform1f(u.uStay, (p.alpha ?? 1) > 0.99 && this.moved(p, M4, m) ? 0 : 1); first = false; } gl.uniformMatrix4fv(u.uM, false, M4); draw(gl, this.rough(m, near, 1.1)); }); };
    for (const p of this.pieces.values()) { if (p.off || this.beside(p, area)) continue; (p.alpha ?? 1) < 0.999 ? fade.push(p) : one(p); }
    if (fade.length) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); fade.forEach(one); gl.disable(gl.BLEND); }
  }
  parts(p, fn) { // z čeho se figura skládá
    if (p.W) { fn(this.m[p.type], p.W); return; } const lift = p.chip ? 0.05 : 0, RS = rot(this.spin, 0, 1, 0), T = mul(RS, trans(p.x, p.y || 0, p.z)), face = -this.spin; if (p.chip) fn(this.m.chip, chain(RS, trans(p.x, p.chipY || 0, p.z), scale(p.chipS ?? 1)));
    let B = mul(T, trans(0, lift, 0)); if (p.tilt) B = mul(B, rot(p.tilt, ...(p.tiltAxis || [0, 0, 1]))); B = mul(B, rot(face + (p.spin || 0), 0, 1, 0)); const s = (p.scale ?? 1) * 1.1; if (s !== 1) B = mul(B, scale(s)); if (p.sx) B = mul(B, scale(1 + p.sx, 1 - p.sx, 1 + p.sx)); fn(this.m[p.type], B);
    if (p.seal) fn(this.m.seal, chain(T, rot(face, 0, 1, 0), trans(0.3, 0.02 + lift, 0.3), scale(p.sealS ?? 1)));
    if (p.chain) for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; fn(this.m.link, chain(B, trans(Math.cos(a) * 0.29, 0.36 + Math.sin(a * 2) * 0.05, Math.sin(a) * 0.27), rot(-a, 0, 1, 0), rot(i % 2 ? Math.PI / 2 : 0.3, 0, 0, 1))); }
  }
  drawShadow() {
    const gl = this.gl, P = this.pSh; this.SM = mul(perspective(0.86, 1, 6, 24), lookAt(LAMP, [0, 0, 0], [0, 0, -1])); this.depthPass(this.shadow, this.SM, 1.4, 2.6); gl.uniformMatrix4fv(P.u.uM, false, ident());
    if (!this.room) for (const p of this.pieces.values()) if (!p.off && (p.alpha ?? 1) > 0.4) this.parts(p, (m, M4) => { gl.uniformMatrix4fv(P.u.uM, false, M4); draw(gl, m.far?.[1] || m); }); if (this.free && !this.room) for (const k of ['hodiny']) if (!this.things[k].hide) { gl.uniformMatrix4fv(P.u.uM, false, this.where(k)); draw(gl, this.m[this.things[k].mesh]); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  drawSun(r) {
    const Q = this.rooms[r]; if (Q.shade) { const gl = this.gl, t = (this.lampMaps ||= {})[r] ||= depthTarget(gl, 1024); Q.map = t; Q.SM = mul(perspective(Q.shade, 1, 4, 40), lookAt(Q.lamp, Q.lamp.map((v, i) => v - Q.aim[i]), [0, 0, -1])); this.depthPass(t, Q.SM, 1.4, 2.6); gl.uniformMatrix4fv(this.pSh.u.uM, false, ident()); draw(gl, this.m['room' + r]); this.casts(r); }
    if (Q.sun < 0.01) return; const gl = this.gl, P = this.pSh, c = [0, 3, 0], [a, b, e, f] = r ? [-24, 24, -21, 24] : this.plan.N ? [-22, 32, -20, 34] : [-32, 34, -27, 31], t = this.sunMaps[r] ||= depthTarget(gl, r ? 1024 : 2048); this.SUNM[r] = mul(ortho(a, b, e, f, 5, 110), lookAt(c.map((v, i) => v + SUN[i] * 55), c, [0, 1, 0])); this.depthPass(t, this.SUNM[r], 1.5, 3); gl.uniformMatrix4fv(P.u.uM, false, ident()); draw(gl, this.m['room' + r]); if (!r) { gl.uniformMatrix4fv(P.u.uM, false, this.Fi[0]); draw(gl, this.m.table); }
    this.casts(r);
  }
  casts(r) { const gl = this.gl, u = this.pSh.u; for (const k in this.things) { const i = this.things[k]; if (i.hide || i.alpha || i.live || i.room !== r) continue; gl.uniformMatrix4fv(u.uM, false, this.pose(k)); draw(gl, this.m[i.mesh].far?.[0] || this.m[i.mesh]); } gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true); gl.bindFramebuffer(gl.FRAMEBUFFER, null); } // věci v místnosti do rozdělané mapy stínů
  depthPass(t, M4, a, b) { const gl = this.gl, P = this.pSh; gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, t.size, t.size); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.colorMask(false, false, false, false); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(a, b); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uSM, false, M4); }
  drawAO() {
    const gl = this.gl, P = this.pAO, u = P.u, H = PA.HALF; gl.bindFramebuffer(gl.FRAMEBUFFER, this.ao.f); gl.viewport(0, 0, this.ao.size, this.ao.size); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ZERO); gl.useProgram(P.p); gl.bindVertexArray(this.quad);
    for (const p of this.pieces.values()) { if (p.off || p.W) continue; const k = clamp(1 - (p.y || 0) * 1.6) * (p.alpha ?? 1) * 0.72; gl.uniform4f(u.uQ, p.x / H, -p.z / H, 0.76 / H, 0.76 / H); gl.uniform1f(u.uK, k); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  fxOn(VP, test, R) { const gl = this.gl, u = this.pFx.u; gl.useProgram(this.pFx.p); gl.bindVertexArray(this.quad); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform1f(u.uT, this.reduced ? 0 : this.time); gl.uniform1f(u.uTest, test); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, test ? R.z : null); gl.uniform1i(u.uDepth, 0); gl.uniform1f(u.uTap, 0); if (test) gl.uniform2f(u.uK, R.w / R.W / R.W, R.h / R.H / R.H); return u; }
  // Křídla a srdce: živé věci místnosti r přes hotový obraz; hloubka se porovnává s uloženou scénou
  living(VP, R, r, fx) {
    const gl = this.gl, u = this.pLive.u, L = Object.values(this.things).filter((i) => i.live && !i.hide && i.room === r); if (!L.length) return fx; const st = this.inner[r - 3], t = this.reduced ? 0 : this.time;
    gl.useProgram(this.pLive.p); gl.enable(gl.CULL_FACE); gl.uniformMatrix4fv(u.uVP, false, mul(VP, this.F[r])); gl.uniform3fv(u.uEye, this.back(r, this.eye)); gl.uniform1i(u.uDepth, 0); gl.uniform2f(u.uK, R.w / R.W / R.W, R.h / R.H / R.H); for (const i of L) { gl.uniformMatrix4fv(u.uM, false, i.live(t, st)); gl.uniform1f(u.uAlpha, this.rooms[r].fade ?? 1); draw(gl, this.m[i.mesh]); }
    return this.fxOn(VP, 1, R);
  }
  within(r, W, H) { // světla místnosti za otvorem jen tam, kde je otvor vidět
    const gl = this.gl, q = r === this.room ? null : this.seen.find((s) => s[0] === r); if (!q) { gl.disable(gl.SCISSOR_TEST); return; } const x = Math.floor(q[1] * W), y = Math.floor(q[2] * H); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, Math.ceil(q[3] * W) - x, Math.ceil(q[4] * H) - y);
  }
  one(u, o, X, Y, r, c, kind, seed) { const gl = this.gl; gl.uniform3fv(u.uO, o); gl.uniform3fv(u.uX, X); gl.uniform3fv(u.uY, Y); gl.uniform1f(u.uRot, r); gl.uniform4fv(u.uCol, c); gl.uniform1f(u.uKind, kind); gl.uniform1f(u.uSeed, seed); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  beams(VP) { // sloupy světla z oken
    if (!this.free) return; for (const r of [this.room, ...this.seen.map((q) => q[0])]) if (this.rooms[r].rays) { this.within(r, this.rt.w, this.rt.h); this.rays(VP, r); } this.within(this.room); if (this.room || this.sun < 0.05 || this.far < 0.6) return; const gl = this.gl, u = this.fxOn(mul(VP, this.F[0]), 0), E = this.back(0, this.eye), z = norm(E.map((v, i) => v - [0, 6, -4][i])), k = this.sun * this.dim * this.veil[4], x0 = -this.rooms[0].win;
    for (const [zz, w, a] of [[1.98, 1.7, 0.2], [10.98, 1.7, 0.15], [-7.02, 1.5, 0.16]]) { const s = [x0, 17, zz], L = 27, mid = s.map((v, i) => v - SUN[i] * L), side = norm(cross(SUN, z)), e = E.map((v, i) => v - mid[i]), t = e[0] * SUN[0] + e[1] * SUN[1] + e[2] * SUN[2], far = Math.hypot(...e.map((v, i) => v - SUN[i] * t)); /* oko uvnitř sloupu by vidělo jen mlhu */ this.one(u, mid, side.map((v) => v * w * 1.5), SUN.map((v) => v * L), 0, [1, 0.82, 0.55, a * k * clamp((far - 2) / 6)], 4, zz + 20); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
  }
  rays(VP, r) { // paprsek měsíce v kryptě a kužel světla v kapli: a = odkud, b = kam, w0 a w1 = jak jsou tam široké
    const gl = this.gl, Q = this.rooms[r], u = this.fxOn(mul(VP, this.F[r]), 0), E = this.back(r, this.eye);
    for (const q of Q.rays) { const f = Math.min(0.5, 0.9 * q.w0 / Math.max(0.01, q.w1 - q.w0)), a = q.a.map((v, i) => v + (v - q.b[i]) * f), w0 = q.w0 + (q.w0 - q.w1) * f, Y = a.map((v, i) => (v - q.b[i]) / 2), mid = a.map((v, i) => (v + q.b[i]) / 2), w = (w0 + q.w1) / 2, X = norm(cross(Y, sub(E, mid))); gl.uniform1f(u.uTap, (w0 - q.w1) / (w0 + q.w1)); const k = q.k ?? Q.ray + 0.6 * (Q.bolt || 0); if (k > 0.004) this.one(u, mid, X.map((v) => v * w), Y, 0, [...q.col, k * this.dim * (Q.fade ?? 1)], 4, r * 3); }
    gl.uniform1f(u.uTap, 0); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
  }
  near(o, d) { const e = norm(sub(this.eye, o)); return o.map((v, i) => v + e[i] * d); } // kousek blíž k oku: záře musí ležet i na tom, co plamen drží, jinak na svíčce zůstane u knotu šedé hranaté místo bez ní
  blaze(u, q, f, s, X, Y, U) { const m = (v, k) => v.map((x) => x * k), h = f.h || 1; this.one(u, this.near([q[0], q[1] + 0.42 * s, q[2]], 0.6 * s), m(X, 0.9 * s), m(Y, 0.9 * s), 0, [1, 0.42, 0.1, 0.5 * f.a], 1, 0); if (f.heart !== undefined) { this.one(u, [q[0], q[1] + (f.heart + 0.62 * h) * s, q[2]], m(X, 0.8 * s), m(U, 0.8 * s * h), 0, [1, 1, 1, f.a], 8, f.seed); return; } this.one(u, [q[0], q[1] + 0.5 * s * h, q[2]], m(X, 0.44 * s), m(U, 0.56 * s * h), 0, [1, 1, 1, f.a], 6, f.seed); }
  drawFx(VP, R) {
    const see = this.free ? [this.room, ...this.seen.map((q) => q[0])].filter((r) => this.lights(r)) : []; if (!this.fx.length && !see.length && !this.fires.size) return; const gl = this.gl, V = this.V, X = [V[0], V[4], V[8]], Y = [V[1], V[5], V[9]], U = [0, 1, 0], m = (v, s) => v.map((x) => x * s), now = this.time, big = this.plan.k;
    let u = this.fxOn(VP, 1, R); for (const r of see) { this.within(r, R.W, R.H); /* f.o: jak je plamen krycí, ve světlé místnosti by jinak zanikl */ this.rooms[r].flames.forEach((f, i) => { const k = f.on, s = big * (f.s ?? 1); if (k < 0.02) return; const h = 0.44 * k * (this.reduced ? 1 : 0.95 + 0.07 * Math.sin(now * 9 + i * 2.1)) * s, p = this.out(r, f.p), o = [p[0], p[1] + h * 0.92, p[2]], c = f.c || [1, 0.56, 0.2], g = this.near(o, 0.4 * s); this.one(u, g, m(X, 3.1 * s), m(Y, 3.1 * s), 0, [...c, 0.30 * k], 1, i); this.one(u, g, m(X, 0.85 * s), m(Y, 0.85 * s), 0, [1, 0.7, 0.36, 0.5 * k], 1, i); this.one(u, o, m(X, h * 0.46), m(U, h), 0, [1, f.o ?? 0.55, 1, this.reduced ? 0 : 0.5], 3, i * 3.7); });
      const Q = this.rooms[r], S = Q.smoke, heat = Q.heat || 0; // žár, dým, křídla a oheň v kryptě a v kapli
      for (const g of Q.glows || []) if (g.a > 0.004) { const p = this.out(r, g.p); this.one(u, p, m(X, g.s * big), m(Y, g.s * big), 0, [...g.c, g.a], 1, 0); }
      if (S && heat > 0.02) for (let i = 0; i < 6; i++) { const k = ((this.reduced ? 0 : now * 0.11) + i / 6) % 1, p = this.out(r, [S.p[0] + Math.sin(k * 7 + i) * 0.2 * k, S.p[1] + S.h * k, S.p[2]]), s = mix(0.16, 1.05, k) * big; this.one(u, p, m(X, s), m(Y, s), i + k, [0.8, 0.76, 0.72, 0.85 * heat * Math.min(1, k * 8) * (1 - k) ** 1.2], 0, i * 1.7); }
      if (Q.ready && r > 2) u = this.living(VP, R, r, u); for (const f of Q.fire || []) if (heat > 0.02 && f.a) this.blaze(u, this.out(r, f.p), f, f.s * big, X, Y, U); }
    this.within(this.room);
    for (const f of this.fires.values()) { if ((f.room || 0) !== this.room || (f.lobby && !this.free) || !f.a) continue; const s = (f.s ?? 1) * (f.fr === undefined ? 1 : big), q = f.fr === undefined ? this.world(f.p) : this.out(f.fr, f.p), a = f.fr === undefined ? this.veil[7] : 1; this.blaze(u, q, a < 1 ? { ...f, a: f.a * a } : f, s, X, Y, U); }
    for (const f of [...this.fx]) { f.t0 ??= now; const k = (now - f.t0 - (f.delay || 0)) / f.life; if (k < 0) continue; if (k >= 1) { this.fx.splice(this.fx.indexOf(f), 1); continue; } const o = f.at(k), a = f.flat ? [1, 0, 0] : X, b = f.flat ? [0, 0, -1] : f.up ? U : Y; this.one(u, o.p, m(a, o.s), m(b, o.s * (o.sy || 1)), o.r || 0, o.c, f.kind, f.seed || 0); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
  }
}
