// Schizma – tělesa pro prostorové kresby: dveře s klíčem (door.js) a věci v místnostech (crypt.js, chapel.js).
// Všechno se počítá z místa, kde má hráč oko, a promítá do roviny, na kterou se kreslí. Stěny mají jas podle toho,
// jak se stáčejí ke světlu, a kolem těles je tmavá linka jako u figurek. Osa x doprava, y dolů, z k hráči.
export const steps = (a, b, n) => { const out = []; for (let i = 0; i <= n; i++) out.push(a + ((b - a) * i) / n); return out; };
export const mix = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const digits = new Array(60000); // převod čísla na text je při tisících bodů na snímek to nejdražší, a tak se každá desetina převede jen jednou
const num = (v) => { const i = Math.round(v * 10) + 30000; return digits[i] || (digits[i] = String((i - 30000) / 10)); };
export const pts = (list) => { let s = ''; for (let i = 0; i < list.length; i++) s += (i ? 'L' : '') + num(list[i][0]) + ' ' + num(list[i][1]); return s; }; // body cesty
export const line = (list) => 'M' + pts(list);
export const area = (list) => list.reduce((s, [x, y], i) => { const [a, b] = list[(i + 1) % list.length]; return s + x * b - a * y; }, 0) / 2;
export const facing = (list) => area(list) > 0;
export const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// Pohled z oka na rovinu v hloubce depth; lamp je směr ke světlu
export const lens = (eye, depth = 0, lamp = [-0.466, -0.671, 0.577]) => ({
  eye, lamp,
  see: (x, y, z) => { const k = (eye[2] - depth) / (eye[2] - z); return [eye[0] + (x - eye[0]) * k, eye[1] + (y - eye[1]) * k]; },
  size: (z) => (eye[2] - depth) / (eye[2] - z),
});

// křivky z cest rozložené na body, aby se daly promítnout
const bezier = (P, t) => { let p = P; while (p.length > 1) p = p.slice(1).map((q, i) => [p[i][0] + (q[0] - p[i][0]) * t, p[i][1] + (q[1] - p[i][1]) * t]); return p[0]; };
export function flat(d, fine = 6) {
  const out = [];
  let x = 0, y = 0, cur;
  for (const [, c, a] of d.matchAll(/([MLHVCQZ])([^MLHVCQZ]*)/g)) {
    const n = (a.match(/-?[\d.]+/g) || []).map(Number), step = c === 'Q' ? 4 : 6;
    if (c === 'M') out.push((cur = [[(x = n[0]), (y = n[1])]]));
    else if (c === 'L') for (let i = 0; i < n.length; i += 2) cur.push([(x = n[i]), (y = n[i + 1])]);
    else if (c === 'H') cur.push([(x = n[0]), y]);
    else if (c === 'V') cur.push([x, (y = n[0])]);
    else if (c !== 'Z') for (let i = 0; i < n.length; i += step) {
      const P = [[x, y]];
      for (let j = 0; j < step; j += 2) P.push([n[i + j], n[i + j + 1]]);
      for (let s = 1; s <= fine; s++) cur.push(bezier(P, s / fine));
      [x, y] = P[P.length - 1];
    }
  }
  return out;
}
export const ring = (x, y, r, n = 12) => [steps(0, 2 * Math.PI, n).slice(1).map((a) => [x + r * Math.cos(a), y + r * Math.sin(a)])];

// barva látky m při jasu b; jas stěny s normálou n. Odstínů je málo, stačí je spočítat jednou.
const hue = (m, b) => (b > 0.4 ? mix(m.base, m.lit, Math.min(1, (b - 0.4) * 1.5)) : b > -0.25 ? mix(m.dim, m.base, (b + 0.25) / 0.65) : mix(m.dim, m.line, Math.min(0.5, -0.25 - b)));
const tones = new Map();
export const tone = (m, n, lamp) => {
  const i = Math.round(dot(n, lamp) * 8), key = m.base + i;
  if (!tones.has(key)) tones.set(key, hue(m, i / 8));
  return tones.get(key);
};

// Hranol: obrys s otvory vytažený do hloubky. at(x, y, s) je místo v prostoru: x, y na obrysu, s = 0 na zadním konci a 1 na předním.
// Vrací cesty [obrys, stěny po odstínech, čelo].
export function prism(cam, rings, at, m) {
  const { see, eye, lamp } = cam, [x0, y0] = rings[0][0], tip = at(x0, y0, 1), low = at(x0, y0, 0), cap = dot(minus(tip, low), minus(eye, tip)) > 0 ? 1 : 0;
  const sides = new Map();
  let around = '', face = '';
  rings.forEach((R, i) => {
    const N = R.length, back = R.map(([x, y]) => see(...at(x, y, 1 - cap))), front = R.map(([x, y]) => see(...at(x, y, cap)));
    const way = (area(R) > 0 ? 1 : -1) * (i ? -1 : 1);
    const wall = R.map(([x, y], j) => { // jas stěny, nebo nic, když je odvrácená
      const [a, b] = R[(j + 1) % N], n = unit(minus(at(x + (b - y) * way, y - (a - x) * way, 0), at(x, y, 0)));
      return dot(n, minus(eye, at((x + a) / 2, (y + b) / 2, 0.5))) > 0 ? tone(m, n, lamp) : '';
    });
    face += `M${pts(front)}Z`;
    const start = wall.findIndex((c, j) => c && !wall[(j + N - 1) % N]), run = (from, to) => Array.from({ length: to - from + 1 }, (_, k) => (from + k) % N);
    if (start < 0) return;
    for (let k = start; k < start + N;) { // sousední stěny stejného jasu jsou jeden pruh
      const c = wall[k % N];
      let e = k + 1;
      while (e < start + N && wall[e % N] === c) e++;
      if (c) { const r = run(k, e); sides.set(c, `${sides.get(c) || ''}M${pts([...r.map((q) => back[q]), ...r.reverse().map((q) => front[q])])}Z`); }
      k = e;
    }
    for (let k = start; k < start + N;) { // obrys viditelných stěn
      let e = k;
      while (e < start + N && wall[e % N]) e++;
      if (e > k) { around += `M${pts([front[k % N], ...run(k, e).map((q) => back[q]), front[e % N]])}`; k = e; } else k++;
    }
  });
  return { around: around + face, sides: [...sides], face, front: tone(m, unit(cap ? minus(tip, low) : minus(low, tip)), lamp) };
}
// Hranoly jedné tloušťky, které se nepřekrývají, se skládají do společných cest: čím méně prvků, tím levnější překreslení
export const prismsSVG = (list, m, { edge = 0.95, inner = 0.6 } = {}) => {
  const sides = new Map(), faces = new Map(), add = (to, c, d) => to.set(c, (to.get(c) || '') + d);
  let around = '';
  for (const p of list) { around += p.around; for (const [c, d] of p.sides) add(sides, c, d); add(faces, p.front, p.face); }
  return `<path d="${around}" fill="none" stroke="${m.line}" stroke-width="${2 * edge}" stroke-linejoin="round"/>${[...sides].map(([c, d]) => `<path d="${d}" fill="${c}" stroke="${c}" stroke-width=".35"/>`).join('')}${[...faces].map(([c, d]) => `<path d="${d}" fill="${c}" fill-rule="evenodd" stroke="${m.line}" stroke-width="${inner}" stroke-linejoin="round"/>`).join('')}`;
};
export const prismSVG = (cam, rings, at, m, o) => prismsSVG([prism(cam, rings, at, m)], m, o);

// ---------- oblá tělesa ----------
const TAU = 2 * Math.PI;
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const poly = (list) => line(list) + 'Z';
const circles = new Map(); // jednotková kružnice o n bodech; počítá se jednou
const circle = (n) => { if (!circles.has(n)) circles.set(n, steps(0, TAU, n).slice(0, -1).map((a) => [Math.cos(a), Math.sin(a)])); return circles.get(n); };
// Obrys koule roztažené podél tří navzájem kolmých os ax (vektory i s délkou) kolem středu c
export function blob({ eye, see }, c, ax, n = 20) {
  const o = minus(eye, c), e = ax.map((a) => dot(o, a) / dot(a, a)), q = dot(e, e), r = Math.sqrt(Math.max(0, 1 - 1 / q)); // v soustavě, kde je to jednotková koule
  const w = unit(e), u = unit(cross(Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], w)), v = cross(w, u), [A, B, C] = ax;
  return circle(n).map(([i, j]) => {
    const a = e[0] / q + r * (u[0] * i + v[0] * j), b = e[1] / q + r * (u[1] * i + v[1] * j), d = e[2] / q + r * (u[2] * i + v[2] * j);
    return see(c[0] + a * A[0] + b * B[0] + d * C[0], c[1] + a * A[1] + b * B[1] + d * C[1], c[2] + a * A[2] + b * B[2] + d * C[2]);
  });
}
// Kroužek se středem c a poloosami u, v
export const disc = ({ see }, c, u, v, n = 14) => circle(n).map(([a, b]) => see(c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, c[2] + u[2] * a + v[2] * b));
// Vodorovný kroužek o poloměru r ve výšce y kolem osy (x, z)
export const hoop = (cam, x, y, z, r, n = 28) => disc(cam, [x, y, z], [r, 0, 0], [0, 0, r], n);
// Nejmenší vypuklý obal bodů
export function hull(list) {
  const p = [...list].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (q) => { const h = []; for (const c of q) { while (h.length > 1) { const [a, b] = [h[h.length - 2], h[h.length - 1]]; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) break; h.pop(); } h.push(c); } h.pop(); return h; };
  return [...half(p), ...half(p.reverse())];
}

// Těleso točené kolem svislé osy (x, z): profil je seznam [poloměr, výška nad patou]. Každý pás mezi dvěma kroužky je obal obou
// a od nejvzdálenějšího k výšce očí se kreslí přes sebe. Jas po obvodu dává vodorovný přechod podle sklonu stěny.
const SLOPES = 4; // tolik sklonů od svislé stěny k vodorovné ploše má svůj přechod
export const roundDefs = (id, m, lamp) => Array.from({ length: 2 * SLOPES + 1 }, (_, i) => {
  const up = (i - SLOPES) / SLOPES, side = Math.sqrt(1 - up * up);
  return `<linearGradient id="${id}${i}">${steps(-1, 1, 10).map((u) => `<stop offset="${((u + 1) / 2).toFixed(2)}" stop-color="${hue(m, dot([u * side, -up, Math.sqrt(1 - u * u) * side], lamp))}"/>`).join('')}</linearGradient>`;
}).join('');
export function lathe(cam, { x, z, foot }, id, profile, { ink = '#17141b', edge = 1.5, thin = 0.7 } = {}) {
  const high = foot - cam.eye[1], parts = []; // v jaké výšce nad patou je oko
  for (let i = 1; i < profile.length; i++) {
    const [r0, h0] = profile[i - 1], [r1, h1] = profile[i], up = (r0 - r1) / (Math.hypot(r0 - r1, h1 - h0) || 1);
    if (h0 === h1 && (up > 0) !== (high > h0)) continue; // vodorovná plocha odvrácená od oka
    parts.push({ d: poly(hull([...(r0 ? hoop(cam, x, foot - h0, z, r0) : [cam.see(x, foot - h0, z)]), ...(r1 ? hoop(cam, x, foot - h1, z, r1) : [cam.see(x, foot - h1, z)])])), far: Math.abs((h0 + h1) / 2 - high), fill: `url(#${id}${Math.round((up + 1) * SLOPES)})` });
  }
  parts.sort((a, b) => b.far - a.far);
  return { around: parts.map((p) => p.d).join(''), body: parts.map((p) => `<path d="${p.d}" fill="${p.fill}" stroke="${ink}" stroke-width="${thin}"/>`).join(''), ink, edge };
}
// viditelná část kroužku na točeném tělese, třeba rytá linka
export const rim = (cam, x, y, z, r, n = 40) => {
  const out = [];
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i * Math.PI) / n + Math.atan2(cam.eye[0] - x, cam.eye[2] - z), k = Math.acos(Math.min(1, r / Math.hypot(cam.eye[0] - x, cam.eye[2] - z))) / (Math.PI / 2), t = (a - Math.atan2(cam.eye[0] - x, cam.eye[2] - z)) * k + Math.atan2(cam.eye[0] - x, cam.eye[2] - z); out.push(cam.see(x + r * Math.sin(t), y, z + r * Math.cos(t))); }
  return line(out);
};

// Díl věže o n stěnách kolem svislé osy: od poloměru r0 ve výšce h0 po r1 ve výšce h1. Vrací stěny otočené k oku, každou s jasem
// podle jejího natočení. on(q, k) přikreslí, co je na stěně: q(u, v) je místo na ní, u od −1 do 1 na šířku a v od 0 dole do 1 nahoře.
export function facets(cam, { x, z, foot }, n, turn, [r0, h0], [r1, h1], m, on) {
  const at = (r, a, h) => cam.see(x + r * Math.sin(a), foot - h, z + r * Math.cos(a)), slope = (r0 - r1) / Math.hypot(r0 - r1, h1 - h0), side = Math.sqrt(1 - slope * slope), k0 = r0 * Math.cos(Math.PI / n);
  let out = '';
  for (let k = 0; k < n; k++) {
    const a = turn + ((k + 0.5) * TAU) / n, b = a + TAU / n, c = (a + b) / 2, e = [Math.sin(c) * side, -slope, Math.cos(c) * side];
    if (dot(e, minus(cam.eye, [x + k0 * Math.sin(c), foot - h0, z + k0 * Math.cos(c)])) <= 0) continue;
    out += `<path d="${poly([at(r0, a, h0), at(r0, b, h0), at(r1, b, h1), at(r1, a, h1)])}" fill="${tone(m, e, cam.lamp)}"/>`;
    if (on) on((u, v) => { const r = r0 + (r1 - r0) * v, h = h0 + (h1 - h0) * v, p = at(r, a, h), q = at(r, b, h), t = (u + 1) / 2; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }, k);
  }
  return `<g stroke="${m.line}" stroke-width="1.300" stroke-linejoin="round">${out}</g>`;
}
// ---------- překreslování podle oka ----------
// Rovinu, na které je těleso nakreslené, natáčí s pohledem sám prohlížeč. Znovu nakreslit je potřeba, až když se to, co je před ní
// a za ní, posune o víc než půl bodu. a, b: odkud je kresba a odkud se hledí; c: střed tělesa; r: jak daleko od roviny sahá.
const FOCUS = 760; // vzdálenost oka od průmětny (perspective v room.css)
export function moved(a, b, c, r) {
  if (!a) return true;
  const d = a[2] - c[2], e = b[2] - c[2], k = r / (d - r), l = r / (e - r);
  return (Math.max(Math.abs((a[0] - c[0]) * k - (b[0] - c[0]) * l), Math.abs((a[1] - c[1]) * k - (b[1] - c[1]) * l), Math.abs(k - l) * r) * FOCUS) / e > 0.55;
}
// Na pomalém zařízení se kresby doženou, až na ně dojde čas: jobs je seznam [má se kreslit?, nakresli] a v jednom snímku se kreslí
// jen `budget` milisekund, zbytek v dalších. run(true) nakreslí všechno hned, follow se volá při každé změně pohledu.
export function painter(jobs, budget = 3) {
  let raf = 0, next = 0;
  const run = (all) => {
    const t = performance.now();
    raf = 0;
    for (let i = 0; i < jobs.length; i++) {
      const k = (next + i) % jobs.length, [due, draw] = jobs[k];
      if (!due()) continue;
      draw();
      if (!all && performance.now() - t > budget) { next = k + 1; raf = requestAnimationFrame(() => run()); return; }
    }
  };
  return { run, follow() { if (!raf) run(); } };
}

// Kresba ve vlastním stínovém stromu: mění se s každým pohledem a zbytku stránky se její změny netýkají. hit: klepnout jde právě na ni.
export function canvas(el, w, h, defs = '', hit = false) {
  const r = el.attachShadow({ mode: 'open' });
  r.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" style="display:block;overflow:visible" aria-hidden="true"><defs>${defs}</defs><g${hit ? ' pointer-events="auto"' : ''}></g></svg>`;
  return r.querySelector('g');
}
