// Schizma – rádce: hledání tahu ve WebAssembly (mind-wasm.js) s velkou sítí (model/mind.bin). Radí v partii proti stroji
// a rozebírá dohrané partie; soupeře hraje dál menší síť z ai.js. Pravidla uvnitř jsou stejná jako v engine.js, shodu hlídají testy.
import { BIN, MEM, END, CONST } from './mind-wasm.js?v=68';
import { rookHeat } from './engine.js?v=68';

export const WIN = 30000, MATE = 29000;
const INF = 31000, PEN = 16, HOT = 32, CODE = { P: 1, N: 2, C: 3, B: 4, R: 5, Q: 6, K: 7 }, KIND = 'xPNCBRQK';
const ROWS = 6790, H1 = 192, H2 = 32, HEADS = H1 * H2 + 2 * H2 + 1; // tvar sítě

export const supported = () => { try { return typeof DecompressionStream === 'function' && WebAssembly.validate(BIN); } catch (e) { return false; } };

// ---------- tabulky ----------
const big = (l, h) => (BigInt(h >>> 0) << 32n) | BigInt(l >>> 0), bit = (s) => 1n << BigInt(s);
const at = (f, r) => (f >= 0 && f < 8 && r >= 0 && r < 8 ? r * 8 + f : -1);
const JUMP = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], STEP = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const BOX = Array.from({ length: 192 }, (_, i) => { // pole v dosahu Hranice: [Žár * 64 + pole]
  const s = i & 63, h = i >> 6, out = [];
  if (h) for (let j = 0; j < 64; j++) if (Math.max(Math.abs((j & 7) - (s & 7)), Math.abs((j >> 3) - (s >> 3))) <= h) out.push(j);
  return out;
});
function makeTables() {
  const T = {}, i64 = (n) => new BigUint64Array(n), sum = (list) => list.reduce((m, j) => (j < 0 ? m : m | bit(j)), 0n);
  const line = (s, dirs) => { let m = 0n; for (const [a, b] of dirs) for (let x = (s & 7) + a, y = (s >> 3) + b; at(x, y) >= 0; x += a, y += b) m |= bit(at(x, y)); return m; };
  T.KN = i64(65); T.KG = i64(65); T.OR = i64(65); T.BX = i64(192); T.D1 = i64(64); T.D2 = i64(64); T.RM = i64(64); T.PCT = i64(128);
  for (let s = 0; s < 64; s++) {
    const f = s & 7, r = s >> 3, all = (D) => sum(D.map(([a, b]) => at(f + a, r + b)));
    T.KN[s] = all(JUMP); T.KG[s] = all(STEP); T.OR[s] = all(STEP.slice(0, 4));
    T.D1[s] = line(s, [[1, 1], [-1, -1]]); T.D2[s] = line(s, [[1, -1], [-1, 1]]); T.RM[s] = line(s, [[1, 0], [-1, 0]]);
    for (let c = 0; c < 2; c++) T.PCT[64 * c + s] = sum([at(f - 1, r + (c ? -1 : 1)), at(f + 1, r + (c ? -1 : 1))]);
  }
  BOX.forEach((b, i) => { T.BX[i] = sum(b); });
  // útoky po řadě z pole q (0–7) při obsazených polích o; sloupec se do řady převádí násobením
  const slide = (q, o) => { let m = 0; for (const d of [-1, 1]) for (let x = q + d; x >= 0 && x < 8; x += d) { m |= 1 << x; if (o & (1 << x)) break; } return m; };
  T.FILL = i64(512); T.AF = i64(512);
  for (let q = 0; q < 8; q++) for (let k = 0; k < 64; k++) {
    const a = slide(q, k << 1); let fill = 0n, col = 0n, out = 0n;
    for (let r = 0; r < 8; r++) { fill |= BigInt(a) << BigInt(8 * r); if (a & (1 << r)) out |= bit(8 * r); if (r > 0 && r < 7 && k & (1 << (r - 1))) col |= bit(8 * r); }
    T.FILL[q * 64 + k] = fill; T.AF[q * 64 + Number(BigInt.asUintN(64, col * 0x0080402010080400n) >> 58n)] = out;
  }
  // otisk pozice (pevná řada náhodných čísel)
  let zs = 0x9E3779B9 | 0;
  const z32 = () => { zs = (zs + 0x6D2B79F5) | 0; let t = Math.imul(zs ^ (zs >>> 15), 1 | zs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (t ^ (t >>> 14)) | 0; };
  const fillZ = (n) => { const Z = i64(n); for (let i = 0; i < n; i++) { const l = z32(), h = z32(); Z[i] = big(l, h); } return Z; };
  T.Z = fillZ(4096); T.ZE = fillZ(64);
  const [tl, th, cl, ch, wl0, wl1, wh0, wh1] = Array.from({ length: 8 }, z32);
  T.ZX = BigUint64Array.of(big(tl, th), big(cl, ch), big(wl0, wh0), big(wl1, wh1));
  T.HEAD = Uint8Array.from({ length: 80 }, (_, c) => (c > 64 || c <= 8 ? 0 : c <= 10 ? 1 : c <= 12 ? 2 : c <= 15 ? 3 : c <= 19 ? 4 : c <= 23 ? 5 : c <= 27 ? 6 : 7));
  T.CLS = new Int32Array(128); T.VAL = new Int32Array(64); // vstupní řádky sítě | hodnoty figurek pro řazení tahů
  const cls = (x) => { const t = KIND[(x >> 1) & 7], p = x & PEN ? 1 : 0; return { P: p, N: 2 + p, C: 4, B: 5 + p, R: x & HOT ? 8 : 7, Q: 10 + p, K: 12 }[t]; };
  const val = { P: [100, 85], N: [280, 240], C: [320, 320], B: [330, 260], R: [0, 0], Q: [450, 430], K: [420, 420] };
  for (let x = 2; x < 64; x++) {
    if (!((x >> 1) & 7)) continue;
    T.VAL[x] = val[KIND[(x >> 1) & 7]][x & PEN ? 1 : 0];
    for (let v = 0; v < 2; v++) T.CLS[(v << 6) | x] = (((x & 1) === v ? 0 : 13) + cls(x)) * 256;
  }
  T.IX = new Uint16Array(2048); for (let m = 0; m < 256; m++) for (let j = 0, k = 0; j < 8; j++) if (m & (1 << j)) T.IX[m * 8 + k++] = j;
  T.KBT = Int32Array.of(0, 1, 1, 2, 2, 3, 3, 3);
  // zkracování pozdních tahů a ostatní meze hledání, jak vyšly z ladění
  T.LMR = new Int8Array(4096); for (let d = 1; d < 64; d++) for (let i = 1; i < 64; i++) T.LMR[d * 64 + i] = Math.floor((41 + 100 * Math.log(d) * Math.log(i) / 1.91) / 100);
  T.PAR = Int32Array.of(220, 76, 6, 114, 106, 2, 4, 4, 1, 0, 6, 1, 0, 16000, 0, 1, 0, 0, 0, 0, 0, 0, 0, 42, 41, 191, 3, 5, 0, 1, 0, 0, 0, 14, 0, 0);
  return T;
}
const ASP = 42;

// ---------- síť ----------
export async function loadNet(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('síť se nestáhla: ' + r.status);
  const b = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = ROWS * H1;
  if (b.length !== 2 * n + 4 * HEADS) throw new Error('jiný tvar sítě');
  const W = new Int16Array(n);
  for (let k = 0, i = 0; k < H1; k++) for (let row = 0; row < ROWS; row++, i++) W[row * H1 + k] = (b[i] << 8) | b[n + i];
  // k řádku Hranice se přičtou řádky všech polí jejího dosahu; počítá se modulo 2^16
  for (let side = 0; side < 2; side++) for (let i = 64; i < 192; i++) {
    const to = ((side * 13 + 6 + (i >> 6)) * 256 + (i & 63)) * H1;
    for (const j of BOX[i]) { const from = (6656 + 64 * side + j) * H1; for (let k = 0; k < H1; k++) W[to + k] += W[from + k]; }
  }
  const head = new Float32Array(b.slice(2 * n).buffer);
  for (let k = 0; k < H1 * H2; k++) head[k] /= 4096;
  return { W, head };
}

const al = (x) => (x + 63) & ~63, sqName = (i) => 'abcdefgh'[i & 7] + ((i >> 3) + 1);

export class Mind {
  constructor(net, bits = 18) { // bits = velikost tabulky pozic
    const H = H1 * 2, rB = al(END), pW2 = al(rB + ROWS * H), pB2 = pW2 + H1 * H2 * 4, pW3 = pB2 + H2 * 4, pB3 = pW3 + H2 * 4, aB = al(pB3 + 16), tB = al(aB + 256 * H);
    const m = new WebAssembly.Memory({ initial: Math.ceil((tB + (16 << bits)) / 65536) });
    const x = this.x = new WebAssembly.Instance(new WebAssembly.Module(BIN), { e: { m, now: () => performance.now() } }).exports;
    new Int16Array(m.buffer, rB, net.W.length).set(net.W);
    new Float32Array(m.buffer, pW2, HEADS).set(net.head);
    const set = { rB, H, sB: rB, nin: ROWS - 1, pW2, pB2, pW3, pB3, pU: aB, pV: aB, pH: H, h1: H1, H2: H2 * 4, zrc: 0, att: 0, kb: 0, tail_: 0, head_: 0, aB, tB, tMask: (1 << bits) - 1 };
    for (const k in set) x[k].value = set[k];
    const A = { i64: BigUint64Array, i32: Int32Array, u8: Uint8Array, u16: Uint16Array, i8: Int8Array, i16: Int16Array, f32: Float32Array };
    this.a = {}; for (const k in MEM) this.a[k] = new A[MEM[k][1]](m.buffer, MEM[k][0], MEM[k][2]);
    const T = makeTables(); for (const k in T) this.a[k].set(T[k]);
    x.ttClear(); x.newGame();
  }
  // Postaví pozici z engine.js jako kořen hledání
  load(st) {
    const { bd } = this.a;
    let l = 0, h = 0;
    st.board.forEach((p, i) => { bd[i] = p ? (p.c === 'w' ? 0 : 1) | (CODE[p.t] << 1) | (p.pen ? PEN : 0) | (p.t === 'R' && rookHeat(p) > 1 ? HOT : 0) : 0; });
    if (st.conclave) for (const i of st.conclave.options) { if (i < 32) l |= 1 << i; else h |= 1 << (i & 31); }
    this.con = !!st.conclave;
    this.x.root(st.turn === 'w' ? 0 : 1, st.ep, (st.crusade.w ? 1 : 0) | (st.crusade.b ? 2 : 0), 0, l, h);
  }
  // Pozice, které už v partii byly: opakování nikam nevede, hledání se mu proto vyhne
  history(states) {
    this.x.newGame();
    for (const st of states) { if (st.conclave) continue; this.load(st); const z = this.a.S[CONST.HS]; this.x.push(Number(z & 0xffffffffn) | 0, Number(z >> 32n) | 0); }
  }
  list() { // všechny akce v kořeni, stejný zápis jako engine.js
    const { mv, S, act } = this.a, out = [];
    if (this.con) { for (let i = 0; i < 64; i++) if ((S[CONST.CO] >> BigInt(i)) & 1n) out.push(i); return out; }
    const n = this.x.gen(0, 0);
    return act[0] ? Array.from(mv.subarray(0, n)) : [];
  }
  name(m) {
    if (this.con) return '@' + sqName(m);
    const pr = (m >> 15) & 7, aux = (m >> 20) & 127;
    return sqName(m & 63) + sqName((m >> 6) & 63) + (pr ? KIND[pr].toLowerCase() : '') + (((m >> 18) & 3) !== 2 && aux ? '>' + sqName(aux - 1) : '');
  }
  // Nejlepší akce v pozici st. score = setiny Poutníka z pohledu hráče na tahu (WIN − půltahy = vynucená výhra)
  think(st, { nodes = 1e9, ms = 0 } = {}) {
    this.load(st);
    const x = this.x, { mv, bd, prev, evS, X, LMR } = this.a, con = this.con, pope = !con && x.popeHit(0, X[0]);
    x.limit.value = nodes; x.tEnd.value = ms ? performance.now() + ms : 0; x.smpAt.value = 0; x.begin();
    const list = this.list(), n = list.length;
    if (!n) return { action: null, score: -WIN, depth: 0, nodes: 0 };
    if (!con) { // seřadit: nejdřív tah z tabulky, braní a tahy, které se osvědčily
      x.score(0, n, x.ttMove(0));
      for (let i = 0; i < n; i++) x.next(0, i, n);
      for (let i = 0; i < n; i++) list[i] = mv[i];
      if (!pope) evS[0] = x.evaluate(0);
    }
    let res = { move: list[0], score: con ? 0 : x.evaluate(0), depth: 0 }, stop = 0;
    for (let d = 1; d <= 60; d++) {
      x.rootD.value = d;
      let lo = -INF, hi = INF, w = ASP, best, bm;
      if (d >= 4 && Math.abs(res.score) < MATE) { lo = res.score - w; hi = res.score + w; }
      for (;;) {
        let alpha = lo; best = -INF; bm = 0;
        for (let i = 0; i < n; i++) {
          const m = list[i];
          x.nodes.value++;
          prev[1] = con ? 0 : (((bd[m & 63] >> 1) & 7) << 6) | ((m >> 6) & 63);
          let v;
          if (con) { x.makeCon(0, m); v = x.pvs(1, d, alpha, hi, 1); }
          else if (x.make(0, m)) v = WIN - 1;
          else if (!i) v = -x.pvs(1, d - 1, -hi, -alpha, 1);
          else {
            const quiet = !((m >> 12) & 63), r = quiet && d >= 3 && i >= 4 ? Math.max(0, Math.min(d - 2, LMR[Math.min(63, d) * 64 + Math.min(63, i)] - 1)) : 0;
            v = -x.pvs(1, d - 1 - r, -alpha - 1, -alpha, 1, 1);
            if (r && v > alpha && !x.stop.value) v = -x.pvs(1, d - 1, -alpha - 1, -alpha, 1, 1);
            if (v > alpha && v < hi && !x.stop.value) v = -x.pvs(1, d - 1, -hi, -alpha, 1);
          }
          stop = x.stop.value;
          if (stop) break;
          if (v > best) {
            best = v;
            if (v > alpha) {
              alpha = v; bm = m;
              if (i) { list.splice(i, 1); list.unshift(m); } // nejlepší tah dopředu; platí, i když se kolo nedokončí
              if (d > 1 && v > lo && v < hi) res = { move: m, score: v, depth: d };
              if (v >= hi) break;
            }
          }
        }
        if (stop) break;
        if (best <= lo) { lo = Math.max(-INF, lo - w * 2); w *= 4; } else if (best >= hi) { hi = Math.min(INF, hi + w * 2); w *= 4; } else break;
        if (w > 2000) { lo = -INF; hi = INF; }
      }
      if (stop) break;
      res = { move: bm, score: best, depth: d };
      x.store(0, d, best, 3, con ? 0 : bm, con ? 0 : x.evaluate(0));
      if (x.nodes.value >= nodes || (Math.abs(best) > MATE && d > WIN - Math.abs(best)) || (n === 1 && d >= 4)) break;
    }
    return { action: this.name(res.move), score: res.score, depth: res.depth, nodes: x.nodes.value };
  }
}
