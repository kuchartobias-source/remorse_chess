// Shadery baziliky. Světlo: slunce okny (se stínem), závěsný věnec nad stolem (se stínem), dvě skupiny svíček, zlatý odlesk konchy a teplé přítmí.
export const VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv; layout(location=3) in float aMat; layout(location=4) in float aAo;
uniform mat4 uVP, uM;
out vec3 vP, vN, vL; out vec2 vUv; flat out int vMat; out float vAo; invariant gl_Position;
void main() {
  vec4 p = uM * vec4(aPos, 1.); vL = aPos; vP = p.xyz; vN = mat3(uM) * aNor; vUv = aUv; vMat = int(aMat + .5); vAo = aAo;
  gl_Position = uVP * p;
}`;

export const FS = `
in vec3 vP, vN, vL; in vec2 vUv; flat in int vMat; in float vAo;
uniform float uFine; // o kolik jemnější bude hotový obraz než tenhle snímek (skládá se jich víc, viz FS_MIX): podle toho se berou textury a drobné vzory
uniform mat4 uSM, uSun; // kde je bod v mapách stínů: počítá se až tady, a jen tam, kam světlo svítí
uniform vec4 uA[64], uB[64]; // barva + drsnost; kov, lak, vlastní svit, průsvit
uniform vec3 uEye, uLamp, uLampCol, uSunDir, uSunCol, uCandCol, uBody, uTrim, uFace, uAccent, uGlowCol, uLo, uHi; // uLo, uHi: jak velká je místnost (kvůli odleskům)
uniform vec3 uAim, uTone; uniform vec2 uCone; // kam lampa svítí (směr od plochy k ní) a jak úzce; uTone: barva přítmí
uniform vec4 uCandL, uCandR, uNav, uConch; uniform float uS, uReflK, uNightR; // svíčky: místo a kolik jich svítí; uNav převádí stůl do lodi; konch: střed a poloměr; uS: kolik polí má jednotka
uniform vec4 uSpot[3]; uniform float uDusk; // Boží světlo z kampaně: x, z, poloměr, síla
uniform float uGlow, uAlpha, uLit, uDim, uTime, uExpo, uFlash, uMirror, uFloorY, uHeat, uStay; uniform vec2 uRes; // uStay: 0 = věc se od minulého snímku pohnula
uniform vec4 uBox[24]; uniform int uBoxN;
uniform float uCrypt; // v kryptě se v kovu zrcadlí bílá klenba a svíčky na náhrobcích, ne zlatý strop lodi
uniform vec3 uGlint; // věc v jediném paprsku ve tmě: jak je vidět, od jaké výšky slábne a jak rychle
uniform vec4 uAura[6], uVeil; uniform float uCorn, uOwn; // přítmí v lodi: světlá místa (x, y na zdi, poloměr, jak silná); kolik světla mají zdi, zeď nad římsou, podlaha a stůl; výška římsy; kolik ho má nejmíň věc, která se zrovna kreslí
uniform vec4 uNight[4]; uniform float uGild, uWinX; // andělé ve tmě: x, y, půl výšky, síla
uniform sampler2D uGrain, uDecal, uFloor, uBoard, uAO, uMarks, uRefl, uFresco; uniform sampler2DShadow uShadow, uSunMap;
out vec4 oC;
// Jediné „discard“ v shaderu vypne kartě přednostní zahazování zakrytých bodů a celá scéna je o 15 % dražší. Plné plochy proto mají vlastní program bez něj;
// s DIRY se kreslí jen malby s průhlednými místy, zrcadlo podlahy a předměty na fotkách.
#ifdef DIRY
#define HOLE(x) if (x) discard;
#else
#define HOLE(x)
#endif
const float PI = 3.14159265;

// Překladač ve Windows počítá všechno, co se ptá sousedních bodů (texture, dFdx, fwidth), ve VŠECH větvích naráz. Změny mezi sousedy se proto
// spočítají jednou nahoře a ve větvích se čte jen textureLod a textureGrad: každý bod pak platí jen za svůj materiál a snímek je o třetinu levnější.
vec3 dPx, dPy; // o kolik se místo na ploše liší v sousedním bodě obrazu
float lodOf(vec2 a, vec2 b) { return .5 * log2(max(dot(a, a), dot(b, b)) * 262144. + 1e-9); }
#define DX(v) (dFdx(v) * uFine)
#define DY(v) (dFdy(v) * uFine) // hrubost pro zrno 512 × 512
float p5(float x) { float y = x * x; return y * y * x; }
float pcf(sampler2DShadow t, vec4 v, float bias, float r) {
  vec3 s = v.xyz / v.w * .5 + .5; s.z -= bias; if (s.x < 0. || s.y < 0. || s.x > 1. || s.y > 1. || s.z > 1.) return 1.;
  float k = textureLod(t, s, 0.) * 2.; k += textureLod(t, s + vec3(r, r * .4, 0.), 0.); k += textureLod(t, s + vec3(-r, -r * .4, 0.), 0.); k += textureLod(t, s + vec3(-r * .4, r, 0.), 0.); k += textureLod(t, s + vec3(r * .4, -r, 0.), 0.); return k / 6.;
}
float sdBox(vec3 p, vec3 c, vec3 h) { vec3 q = abs(p - c) - h; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
vec3 bump(vec3 n, float hx, float hy, float k) {
  vec3 a = cross(dPy, n), b = cross(n, dPx); float det = dot(dPx, a);
  return normalize(abs(det) * n - sign(det) * (hx * a + hy * b) * k);
}
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float cov(float d) { float w = fwidth(d); return clamp(.5 - d / max(w, 1e-5), 0., 1.); }
float bx(vec2 q, vec2 b) { vec2 d = abs(q) - b; return max(d.x, d.y); }

// Co se zrcadlí v lesklých věcech: loď baziliky s okny nahoře, zlatým stropem, zlatou konchou vpředu a mozaikovou podlahou
vec3 nave(vec3 p, vec3 d, float r, vec3 ex, vec3 ey) { // ex, ey: o kolik se odražený paprsek liší v sousedních bodech
  p = p * uNav.w + uNav.xyz; vec3 lo = uLo - vec3(0., 0., 4.), hi = uHi, t = max((lo - p) / d, (hi - p) / d); float k = min(min(t.x, t.y), t.z); vec3 h = p + d * k, c; vec3 ax = t.x <= min(t.y, t.z) ? vec3(1., 0., 0.) : t.y <= t.z ? vec3(0., 1., 0.) : vec3(0., 0., 1.); ex = dPx * uNav.w + ex * k; ey = dPy * uNav.w + ey * k; float da = dot(d, ax); ex -= d * (dot(ex, ax) / da); ey -= d * (dot(ey, ax) / da);
  float b = .5 + r * 7. + min(5., length(abs(ex) + abs(ey)) * .8); // na oblých sloupech se okna mačkají k sobě: ať se slijí, ne blikají
  if (uCrypt > 0.) {
    float y = h.y - uFloorY, q = .10 + r * r * 5.; c = t.y <= min(t.x, t.z) ? (d.y > 0. ? vec3(.40, .35, .29) : vec3(.17, .135, .10)) : mix(vec3(.10, .08, .075), vec3(.44, .375, .30), smoothstep(1.7 - b * .25, 3.4 + b * .25, y));
    { float n = (fract(h.z / 3.6 + .06) - .5) * 3.6, s = d.x < 0. ? h.x - lo.x : hi.x - h.x; c += vec3(1., .58, .24) * (d.x < 0. ? uCandL.w : uCandR.w) * 2.6 * min(1., .5 / q) / (1. + (n * n + s * s + (y - 3.) * (y - 3.) * .5) / q); } // řada svíček: na drsné malbě se rozplyne a na rohu místnosti se neutne (s: jak daleko od boční stěny)
    return c * uDim * dot(uTone, vec3(.4));
  }
  if (t.y <= t.x && t.y <= t.z) {
    if (d.y > 0.) { vec2 q = abs(fract(h.xz / 7.) - .5); c = mix(vec3(.30, .19, .07), vec3(.95, .66, .24), smoothstep(-b, b, (max(q.x, q.y) - .36) * 7.)) * .85; }
    else c = vec3(.20, .155, .12);
  } else {
    float up = smoothstep(12. - b, 12. + b, h.y), side = t.x < t.z ? h.z : h.x, w = smoothstep(b, -b, abs(fract(side / 9.) - .5) * 9. - 1.7) * smoothstep(b, -b, abs(h.y - 18.) - 4.);
    { vec2 e = min(h.xz - lo.xz, hi.xz - h.xz); w *= smoothstep(0., 2.5 + b, t.x < t.z ? e.y : e.x); } // okno se v rohu místnosti nesmí uříznout: na oblé stěně by z toho byla svislá hrana
    c = mix(vec3(.30, .235, .175), vec3(.44, .36, .265), up) * (.72 + .28 * smoothstep(-6., 10., h.y));
    if (d.z > 0. || t.x < t.z) c += vec3(1., .88, .66) * w * mix(3.4, 1.1, clamp(r * 1.7, 0., 1.)); else c = mix(c, vec3(1.25, .84, .30), smoothstep(b + 1., -b, length(h.xy - uConch.xy) - uConch.w) * .9 * uGild * smoothstep(0., -.35, d.z)); // zlatá koncha se na oblé stěně objevuje postupně, ne hranou
  }
  return c * uDim * uTone;
}
vec3 amb(vec3 n) { return (mix(vec3(.115, .082, .060), vec3(.235, .200, .165), n.y * .5 + .5) + vec3(.13, .085, .03) * max(0., -n.z)) * uDim * uTone; }

vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
// Kolik světla zbylo v přítmí na místě p (v lodi). Světlá místa se překrývají měkce, žádné nemá viditelný okraj.
float veil(vec3 p, bool ground) {
  float k = ground ? uVeil.z : p.z > 1.5 ? uVeil.w : mix(uVeil.x, uVeil.y, smoothstep(-.6, 1.2, p.y - uCorn));
  for (int i = 0; i < 6; i++) { vec3 d = (p - vec3(uAura[i].xy, -10.)) * vec3(1., 1., .6) / uAura[i].z; k += max(uAura[i].w - k, 0.) * smoothstep(1., 0., dot(d, d)); }
  return k;
}
vec4 decal(vec2 uv, vec2 a, vec2 b) { vec4 t = textureGrad(uDecal, uv, a, b); return vec4(lin(t.rgb / max(t.a, .001)), t.a); }

void main() {
  int m = vMat; vec4 A = uA[m], B = uB[m]; vec3 col = A.rgb, N = normalize(vN), emi = vec3(0.); float ro = A.a, me = B.x, coat = B.y, ao = vAo, thru = B.w; vec4 mk = vec4(0.);
  dPx = DX(vP); dPy = DY(vP); vec3 fP = abs(dPx) + abs(dPy); vec2 dUx = DX(vUv), dUy = DY(vUv);
  vec3 V = normalize(uEye - vP); float al = 1., px = length(fP), near_ = smoothstep(.012, .003, px) * smoothstep(.0008, .0026, px) * smoothstep(.1, .5, dot(N, V)); // drobný reliéf jen zblízka a zepředu: zdálky, z ostrého úhlu a těsně u oka by z něj bylo zrnění
  HOLE(uMirror > .5 && vP.y < uFloorY + .01)
#ifdef ROOM
  {
    vec3 an = abs(N); bool sx = an.x > .6, sy = an.y > .6; vec2 w = sx ? vP.zy : sy ? vP.xz : vP.xy, wx = sx ? dPx.zy : sy ? dPx.xz : dPx.xy, wy = sx ? dPy.zy : sy ? dPy.xz : dPy.xy; float lw = lodOf(wx, wy), hgt = 0., hk = 0.; // hgt, hk: drobný reliéf a jak moc je znát
    vec4 g1 = textureLod(uGrain, w * .031, lw - 5.01), g2 = textureLod(uGrain, w * .17 + .37, lw - 2.556), g3 = textureLod(uGrain, w * .63, lw - .667); vec2 g1x = DX(g1.gb), g1y = DY(g1.gb), g2x = DX(g2.rg), g2y = DY(g2.rg);
    float bl = g1.g * .6 + g2.g * .4, fine = g3.r, vein = 0., vein2 = 0.; if (m <= 12 || m == 14 || m == 33 || m == 40 || m == 52) { vein = 1. - abs(textureLod(uGrain, w * .045 + (g2.rg - .5) * .16, lodOf(wx * .045 + g2x * .16, wy * .045 + g2y * .16)).g * 2. - 1.); if (m != 40) vein2 = 1. - abs(textureLod(uGrain, w * .11 + (g1.gb - .5) * .3, lodOf(wx * .11 + g1x * .3, wy * .11 + g1y * .3)).b * 2. - 1.); }
    if (m == 52) { vec2 blk = w / vec2(4.2, 2.6); blk.x += .5 * mod(floor(blk.y), 2.); vec2 e = abs(fract(blk) - .5); float j = smoothstep(.006, .0, min((.5 - e.x) * 4.2, (.5 - e.y) * 2.6) - .012), t = h21(floor(blk)); col *= (.74 + .2 * t) * (.78 + .42 * bl); col = mix(col, vec3(.62, .55, .47), smoothstep(.80, 1., vein) * .30 + smoothstep(.93, 1., vein2) * .16); col *= 1. - .45 * j; }
    else if (m == 10 || m == 11 || m == 33) { col *= .86 + .24 * bl; col = mix(col, uA[11].rgb * .72, smoothstep(.90, 1., vein) * .34 + smoothstep(.95, 1., vein2) * .16); ro += (fine - .5) * .1; }
    else if (m == 12 || m == 14) { col *= .55 + .95 * bl; col = mix(col, m == 12 ? vec3(.22, .36, .28) : vec3(.58, .45, .30), smoothstep(.80, 1., vein) * .30 + smoothstep(.90, 1., vein2) * .16); }
    else if (m == 13) { col *= .7 + .6 * bl; col += vec3(.30, .20, .17) * step(.735, textureLod(uGrain, w * 1.9, lw + .926).r); }
    else if (m == 15) { // podlaha
      vec2 q = vP.xz / 12. + .5; col = lin(textureGrad(uFloor, vec2(q.x, -q.y), vec2(dPx.x, -dPx.z) / 12., vec2(dPy.x, -dPy.z) / 12.).rgb) * (.86 + .3 * bl); float worn = smoothstep(.45, .75, g1.b); ro = mix(.16, .34, worn) + .1 * fine; hgt = g3.a * .006 + g1.g * .10; hk = 1.;
    } else if (m == 17) { // zlatá mozaika bez obrázku: kostky různě nakloněné
      vec2 c = w / .16, id = floor(c), f = fract(c) - .5; float h = h21(id), gr = smoothstep(.5, .42, max(abs(f.x), abs(f.y))); float far = smoothstep(.12, .5, length(abs(wx) + abs(wy)) / .16); col = mix(vec3(.10, .07, .03), col * mix(.55 + .8 * h, .9, far * .6) * (.8 + .4 * bl), mix(gr, .84, far)); N = normalize(N + (vec3(h21(id + 3.1), h21(id + 7.7), h21(id + 1.3)) - .5) * .34 * (1. - .75 * far)); ro = .34; }
    else if (m == 28 || m == 29) { // malba z velkého plátna; 29 = mozaika složená z kostek
      if (m == 29) { vec2 px = vUv * vec2(4096., 3072.), c = px / 7.5, id = floor(c), f = fract(c) - .5; vec4 t = textureLod(uDecal, (id + .5) * 7.5 / vec2(4096., 3072.), 0.); float far = smoothstep(.35, .8, length((abs(dUx) + abs(dUy)) * vec2(4096., 3072.)) / 7.5); vec3 k = lin(t.rgb), s = lin(textureGrad(uDecal, vUv, dUx, dUy).rgb); float h = h21(id), gr = smoothstep(.5, .40, max(abs(f.x), abs(f.y)));
        col = mix(mix(vec3(.05, .04, .03), k * (.72 + .55 * h), gr), s * .92, far); float gold = smoothstep(.10, .32, k.r - k.b * 1.4) * smoothstep(.05, .2, k.g); N = normalize(N + (vec3(h21(id + 3.1), h21(id + 7.7), h21(id + 1.3)) - .5) * .30 * (1. - far)); ro = mix(.42, .30, gold); me = gold * .55; coat = .25; }
      else { vec4 t = decal(vUv, dUx, dUy); HOLE(t.a < .5) col = t.rgb * (.88 + .22 * bl); }
    } else if (m == 30) { vec4 t = decal(vUv, dUx, dUy); HOLE(t.a < .5) float wv = textureLod(uGrain, w * 2.1, lw + 1.07).r; col = t.rgb * (.80 + .36 * wv); hgt = wv * .02; hk = near_; } // látka
    else if (m == 31) { vec4 t = decal(vUv, dUx, dUy); HOLE(t.a < .4) col = t.rgb; float g = smoothstep(.10, .34, col.r - col.b * 1.5) * smoothstep(.08, .2, col.g) * step(col.g, col.r); me = g * .6; ro = mix(.5, .34, g); } // malba na zlatě
    else if (m == 20 || m == 21) { vec2 q = sy ? vP.zx : w, qx = sy ? dPx.zx : wx, qy = sy ? dPy.zx : wy; float gr = textureLod(uGrain, vec2(q.x * .6, q.y * .05) + g2.rg * .05, lodOf(qx * vec2(.6, .05) + g2x * .05, qy * vec2(.6, .05) + g2y * .05)).g, l = textureLod(uGrain, vec2(q.x * 2.7, q.y * .16), lodOf(qx * vec2(2.7, .16), qy * vec2(2.7, .16))).r; col *= (.55 + .75 * gr) * (.75 + .5 * l); float flat_ = smoothstep(.12, .6, dot(N, V)); ro += (l - .5) * .2 * flat_; hgt = l * .008 + gr * .014; hk = near_ * flat_; } // léta v dřevě z ostrého úhlu nejsou znát, jinak by se v nich okna trhala na proužky
    else if (m == 22 || m == 23 || m == 16) { float wv = textureLod(uGrain, w * 1.4, lw + .485).r; col *= .72 + .5 * wv; float rim = pow(1. - max(dot(N, V), 0.), 2.5); emi += col * rim * .22 * uDim; } // samet
    else if (m == 24 || m == 25) { col *= .82 + .34 * bl; hgt = g3.a * .015; hk = near_; }
    else if (m == 26) { col *= .6 + .8 * g3.g; hgt = g3.a * .03; hk = near_; }
    else if (m == 27) { emi += vec3(1., .52, .18) * smoothstep(-1.1, 0., vL.y) * uLit * .9; } // vosk prosvítá pod plamenem
    else if (m == 32) { col *= .55 + .9 * textureLod(uGrain, w * 3., lw + 1.585).r; }
    else if (m == 37) { vec2 q = abs(fract(vP.xz / 5.) - .5); float e = max(q.x, q.y), f = length(fract(vP.xz / 5.) - .5); col = mix(vec3(.05, .09, .22), col, max(step(.38, e), step(f, .2) * (.6 + .4 * sin(atan(fract(vP.z / 5.) - .5, fract(vP.x / 5.) - .5) * 8.)))); me = .5; } // kazetový strop
    else if (m == 39) { vec2 q = vec2(vP.z, vP.y) / .78, c = fract(q) - .5, e = fract(q + .5) - .5; float d = min(length(c) - .36, length(e) - .10), aa = (fP.z + fP.y) / .78, hole = smoothstep(aa, -aa, d); emi = mix(vec3(.30, .23, .15), mix(vec3(1.25, .92, .52), vec3(1.5, 1.28, .92), bl), hole) * uSunCol.r * .62; } // okno: mramorová mřížka s alabastrem
    else if (m == 40) { col *= .90 + .16 * bl; col = mix(col, col * vec3(.80, .74, .66), smoothstep(.88, 1., vein) * .5); ro += (fine - .5) * .12; } // sochy
    else if (m == 41) { emi = A.rgb * (.4 + 2.2 * uLit); col = A.rgb; } // svítící zlato (svatozář)
    else if (m == 56 || m == 59) { col = lin(textureGrad(uFresco, vUv, dUx, dUy).rgb) * (.80 + .34 * bl); if (m == 59) ro = mix(.20, .38, smoothstep(.45, .75, g1.b)) + .1 * fine; } // malba přes celou stěnu a leštěná podlaha (krypta a kaple)
    else if (m == 54) { emi += vec3(1.1, .16, .05) * (.22 + .9 * pow(1. - max(dot(N, V), 0.), 1.6)); } // hořící srdce v rukou Serafína
    else if (m == 57) emi = A.rgb * 1.6; // měsíc
    else if (m == 58) { col *= uLit; emi = A.rgb * uLit * (1.2 + .25 * sin(uTime * 2.3 + vP.x * 5.)); } // uhlí: dokud nežhne, je v okénkách a v očích tma
    else if (m == 60) { vec3 t = lin(textureGrad(uFresco, vUv, dUx, dUy).rgb); emi = t * 1.35 * uDim; col = t * .3; } // barevné sklo
    else if (m != 38) { col *= .90 + .2 * bl; ro = clamp(ro + (fine - .5) * .1, .05, 1.); }
    float hx = DX(hgt), hy = DY(hgt); if (hk > 0.) N = bump(N, hx, hy, hk);
    if (uGlint.x > 0.) emi += col * uGlint.x * clamp(1. - (vP.y - uGlint.y) * uGlint.z, 0., 1.) * (.05 + .55 * pow(max(dot(N, normalize(vec3(-.4, .45, .8))), 0.), 1.4)); // kolem ní není nic, co by na ni vrhalo světlo
    float cy = vP.y - uFloorY; if (cy < 5. && (m == 15 || m == 52 || m == 13 || m == 59)) for (int i = 0; i < uBoxN; i++) { float d = sdBox(vP, uBox[i * 2].xyz, uBox[i * 2 + 1].xyz); ao *= 1. - uBox[i * 2].w * exp(-max(d, 0.) * .9); } // stíny pod věcmi: vysoko na zdi už nejsou
    ao *= 1. - .34 * exp(-cy * .55) * (1. - an.y); if (m == 15) ao *= 1. - .30 * smoothstep(-6., -12., vP.z);
  }
#else
  if (m == 36) { // šachovnice
    vec4 t = texture(uBoard, vUv, log2(uFine)); col = lin(t.rgb); ro = .20; coat = .55; ao *= texture(uAO, vUv).r; vec2 g = vec2(vL.x + 4., 4. - vL.z);
    vec4 q1 = texture(uGrain, vP.xz * .21); ro += (q1.g - .5) * .16;
    if (g.x > 0. && g.y > 0. && g.x < 8. && g.y < 8.) {
      vec4 k = texelFetch(uMarks, ivec2(g), 0); int f = int(k.r * 255. + .5), f2 = int(k.g * 255. + .5); float s = k.a; vec2 u = fract(g) * 2. - 1.; float r = length(u), sq = bx(u, vec2(.97)), pulse = .78 + .22 * sin(uTime * 4.2);
      vec2 e = abs(u); N = normalize(N + vec3(u.x * smoothstep(.95, 1., e.x), 0., -u.y * smoothstep(.95, 1., e.y)) * .35);
      #define INK(C, W) { float w_ = clamp((W), 0., 1.); mk = vec4(mk.rgb * (1. - w_) + (C) * w_, mk.a + (1. - mk.a) * w_); }
      float fr = cov(bx(u, vec2(.95))) - cov(bx(u, vec2(.85))), full = cov(sq);
      if ((f2 & 1) != 0) { float a = atan(u.y, u.x) + floor(g.x) * 1.7 + floor(g.y) * 2.9, j = .5 + .5 * sin(a * 5.) * sin(a * 3. + 1.3); INK(vec3(.012, .009, .008), smoothstep(.95 + .2 * j, .25, r) * .8 * s) } // spáleniště
      if ((f & 1) != 0) INK(vec3(.80, .52, .10), (.30 + .5 * fr) * full)                      // poslední tah
      if ((f & 16) != 0) INK(vec3(1.05, .30, .04), (.20 + .45 * fr) * full)                   // dosah hranic
      if ((f & 32) != 0) INK(vec3(.36, .10, .62), (.18 + .5 * step(.5, fract((u.x + u.y) * 2.5))) * .55 * full) // dosah obou
      if ((f & 128) != 0) INK(vec3(.10, .26, .75), (.28 + .6 * fr) * full)                    // předtah
      if ((f & 2) != 0) INK(vec3(1.25, .82, .20), (.24 + .85 * fr) * full)                    // vybraná figura
      if ((f & 64) != 0) INK(vec3(1.3, .74, .12), ((.16 + .9 * fr) * pulse) * full)           // nabízená volba
      if ((f & 8) != 0) INK(vec3(1.05, .04, .02), (.18 + .75 * smoothstep(.35, 1.25, r)) * pulse * full) // ohrožený Papež
      if ((f2 & 2) != 0) INK(vec3(.05, .25, .10), cov(r - .17) * .85)                         // tah
      if ((f2 & 4) != 0) INK(vec3(.95, .05, .02), cov(abs(r - .80) - .085) * .95)             // braní
      if ((f2 & 8) != 0) INK(vec3(1.2, .68, .10), cov(abs(r - .80) - .085) * .95)             // braní bez viny, obřad
      if ((f2 & 16) != 0) INK(vec3(.55, .22, .80), cov(abs(r - .80) - .085) * .95)            // pokání
      if ((f2 & 32) != 0) INK(vec3(.95, .80, .42), cov(abs(r - .34) - .05) * .9)              // zvláštní tah
      if ((f2 & 64) != 0) INK(vec3(.42, .44, .48), cov(abs(r - .88) - .05) * step(.35, fract(atan(u.y, u.x) * 1.9099)) * .95) // kdo drží Papeže v Zajetí
      if ((f2 & 128) != 0) INK(vec3(.10, .26, .75), fr * step(.45, fract((u.x + u.y) * 2.)) * full) // podmíněný předtah
    }
  } else if (m == 0) { col = uBody; ro = .30; coat = .55; vec2 w = vec2(atan(vL.x, vL.z) * .3, vL.y); vec4 g = texture(uGrain, w * 1.1); col *= .86 + .28 * g.g; }
  else if (m == 1) { col = uTrim; } else if (m == 3) col = uAccent; else if (m == 5) col = uFace;
  if (m != 36 && uHeat > 0.) emi += vec3(1.1, .24, .03) * uHeat * smoothstep(.75, .0, vL.y) * (.7 + .3 * sin(uTime * 7. + vP.x * 5.));
#endif
  vec3 Nc = m == 20 || m == 21 ? normalize(vN) : N; // lak na dřevě je hladký, i když jsou pod ním léta: v těch by se okna zblízka rozpadla na zrní
  float nv = max(dot(N, V), .02); vec3 F0 = mix(vec3(.04), col, me), dif = col * (1. - me), c = vec3(0.);
  float a = max(ro * ro, .014), a2 = a * a, kk = a * .5 + .04;
  #define LIGHT(Lv, Ic) { vec3 L_ = Lv, H = normalize(L_ + V); float nl = max(dot(N, L_), 0.), nh = max(dot(N, H), 0.), vh = max(dot(V, H), 0.), dn = nh * nh * (a2 - 1.) + 1., D = a2 / (PI * dn * dn), G = .25 / ((nv * (1. - kk) + kk) * (nl * (1. - kk) + kk)); vec3 F = F0 + (1. - F0) * p5(1. - vh); vec3 l = (Ic) * nl; c += dif * l * .70 + l * min(D * G, 9.) * F; if (coat > .01) { float ch = max(dot(Nc, H), 0.), cd = ch * ch * (.0024 - 1.) + 1.; c += l * min(.0024 / (PI * cd * cd) * .25, 7.) * (.04 + .96 * p5(1. - vh)) * coat; } }
  // věnec svíček nad stolem
  { vec3 L = uLamp - vP; float d2 = dot(L, L); L /= sqrt(d2); float cone = smoothstep(uCone.x, uCone.y, dot(L, uAim)); if (cone > .001 && dot(N, L) > 0.) LIGHT(L, uLampCol * cone * pcf(uShadow, uSM * vec4(vP, 1.), .0011, 1.7 / 2048.) * 46. / (d2 * uS * uS + 6.)) }
  // slunce vysokými okny vlevo
  if (uSunCol.r > .001) { vec3 q = vP * uNav.w + uNav.xyz; q += uSunDir * ((-uWinX - q.x) / uSunDir.x); float z = fract(q.z / 9. + .28) - .5, win = smoothstep(.24, .17, abs(z)) * smoothstep(9., 10.5, q.y) * smoothstep(24.5, 23., q.y - 1.5 * (1. - z * z * 20.)); if (win > .01) LIGHT(uSunDir, uSunCol * win * pcf(uSunMap, uSun * vec4(vP, 1.), .0016, 1.3 / 2048.)) }
#ifdef ROOM
  { vec3 L = uCandL.xyz - vP; float d2 = dot(L, L); LIGHT(L / sqrt(d2), uCandCol * uCandL.w / (d2 * .12 + 1.4)) } { vec3 L = uCandR.xyz - vP; float d2 = dot(L, L); LIGHT(L / sqrt(d2), uCandCol * uCandR.w / (d2 * .12 + 1.4)) }
  { vec3 L = vec3(uConch.x, uConch.y + 2.5, uConch.z) - vP; float d2 = dot(L, L); float wr = dot(N, L / sqrt(d2)) * .5 + .5; c += dif * vec3(1., .66, .26) * wr * wr * uDim * uGild * 1.5 / (d2 * .035 + 1.6) * ao; } // zlatý odlesk konchy
#endif
  c *= mix(1., ao, .55);
  vec3 R = reflect(-V, N); float so = clamp(pow(nv + ao, exp2(-16. * ro - 1.)) - 1. + ao, 0., 1.); vec3 Fr = F0 + (max(vec3(1. - ro), F0) - F0) * p5(1. - nv); vec3 Rx = DX(R), Ry = DY(R), Rc = reflect(-V, Nc), Cx = DX(Rc), Cy = DY(Rc);
  c += dif * amb(N) * ao; if (thru > 0.) c += dif * thru * uDim * .4;
#ifdef ROOM
  if ((m == 15 || m == 59) && uMirror < .5) { vec2 s = gl_FragCoord.xy / uRes + N.xz * .05; vec4 rf = textureLod(uRefl, s, max(0., ro * 5. - 2.)); rf += textureLod(uRefl, s + vec2(.0, .012), max(0., ro * 6. - 2.)); rf *= .5; vec3 e = rf.rgb * rf.rgb * 1.35; c += mix(nave(vP, R, ro, Rx, Ry), e, rf.a * uReflK) * (.05 + .75 * pow(1. - nv, 3.6)) * ao * (m == 59 ? .5 : 1.); }
  else
#endif
  { c += nave(vP, R, ro, Rx, Ry) * Fr * so; if (coat > .01 && uMirror < .5) c += nave(vP, Rc, .04, Cx, Cy) * (.04 + .96 * p5(1. - max(dot(Nc, V), .02))) * coat * so; }
#ifndef ROOM
  if (m == 36) { float keep = .45 + .55 * clamp(dot(c, vec3(.4)) / max(dot(col, vec3(.4)), .02), 0., 1.6) * .7; c = c * (1. - mk.a) + mk.rgb * keep * uDim; }
#endif
#ifndef ROOM
  if (uDusk + uSpot[0].w > .001) { float sp = 0., op = 0.; for (int i = 0; i < 3; i++) { float k = smoothstep(uSpot[i].z * 1.22, uSpot[i].z * .5, distance(vP.xz, uSpot[i].xy)); op = max(op, k * step(.01, uSpot[i].w)); sp = max(sp, k * uSpot[i].w); } c *= 1. - uDusk * (1. - op); c += dif * vec3(1., .86, .60) * sp * .55 * max(N.y * .6 + .4, 0.); }
#endif
#ifdef ROOM
  if (vP.z < -8.4) for (int i = 0; i < 4; i++) if (uNight[i].w != 0.) c *= 1. - uNight[i].w * smoothstep(uNightR + .1, uNightR - .25, abs(vP.x - uNight[i].x)) * smoothstep(0., .5, uNight[i].z - abs(vP.y - uNight[i].y));
#endif
  float light = 1.; if (uVeil.x < .999) { light = veil(vP * uNav.w + uNav.xyz, m == 15); light = max(light, uOwn); light = mix(light, max(light, 1.), min(uGlow * 5., 1.)); c *= light * mix(vec3(1.06, .95, .83), vec3(1.), min(light, 1.)); } // na co hráč ukáže, to se rozsvítí celé
  c += emi; c += c * uGlow * 1.3 + uGlowCol * uGlow * (.03 + .3 * pow(1. - nv, 3.)); c += vec3(1., .8, .55) * uFlash * (dif * 2.5 + .1);
  // prach v paprscích a lehký opar dozadu
#ifdef ROOM
  { float d = length(vP - uEye), f = 1. - exp(-max(d - 14., 0.) * .0085); c = mix(c, vec3(.42, .31, .19) * uDim * uTone * light, f * .55); }
#endif
  c *= uExpo; c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  oC = vec4(c * uAlpha * al, uAlpha * al * uStay);
}`;

// Jen hloubka: díky ní se každý bod obrazu počítá jednou
export const VS_Z = `
layout(location=0) in vec3 aPos; uniform mat4 uVP, uM; invariant gl_Position; void main() { vec4 p = uM * vec4(aPos, 1.); gl_Position = uVP * p; }`;

export const VS_SH = `
layout(location=0) in vec3 aPos; uniform mat4 uSM, uM; void main() { gl_Position = uSM * uM * vec4(aPos, 1.); }`;
export const FS_SH = `void main() {}`;

// Živý oheň přes hotový obraz: šest křídel a srdce v kapli se hýbou pořád, a kvůli nim by se jinak musela pořád dokola kreslit celá místnost.
// 62 = pero: vUv.x vzdálenost od srdce, vUv.y krycí peří, vE okraj pera; stejné přechody barev jako v kreslené místnosti. Jinak srdce.
export const VS_LIVE = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv; layout(location=3) in float aMat;
uniform mat4 uVP, uM; out vec3 vN, vP; out vec2 vUv; out float vE; flat out int vMat;
void main() { vec4 p = uM * vec4(aPos, 1.); vP = p.xyz; vN = mat3(uM) * aNor; vUv = aUv; vE = aNor.x; vMat = int(aMat + .5); gl_Position = uVP * p; }`;
export const FS_LIVE = `
in vec3 vN, vP; in vec2 vUv; in float vE; flat in int vMat; uniform vec3 uEye; uniform float uAlpha; uniform sampler2D uDepth; uniform vec2 uK; out vec4 oC;
void main() {
  if (gl_FragCoord.z > texture(uDepth, gl_FragCoord.xy * uK).r + .00002) discard; vec3 c; float al = 1.;
  if (vMat == 62) {
    float r = vUv.x, s = step(.5, vUv.y); vec3 w = mix(mix(mix(mix(vec3(4., 3.6, .83), vec3(3., .79, .148), clamp(r / .26, 0., 1.)), vec3(3., .23, .045), clamp((r - .26) / .29, 0., 1.)), vec3(1.35, .07, .02), clamp((r - .55) / .27, 0., 1.)), vec3(.41, .027, .02), clamp((r - .82) / .18, 0., 1.));
    al = mix(mix(.96, .74, smoothstep(.55, .82, r)) * smoothstep(1., .84, r), mix(.95, .1, clamp(r / .28 - 1., 0., 1.)) * smoothstep(.58, .5, r), s) * clamp((1. - abs(vE)) / max(fwidth(vE), .001), 0., 1.); c = mix(w, mix(vec3(4., 1.6, .3), vec3(3., .43, .067), clamp(r / .28 - 1., 0., 1.)), s);
  } else {
    vec3 N = normalize(vN), V = normalize(uEye - vP), L = normalize(vec3(-.35, .6, .7)); float nv = max(dot(N, V), 0.);
    c = vec3(.55, .008, .012) * (.25 + .9 * max(dot(N, L), 0.)) + vec3(1.1, .16, .05) * (.22 + .9 * pow(1. - nv, 1.6)) + vec3(1., .82, .6) * pow(max(dot(N, normalize(L + V)), 0.), 60.) * .8;
  }
  al *= uAlpha; c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); oC = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)) * al, al);
}`;

// Měkké zatmavení pod figurami do malé textury
export const VS_AO = `
layout(location=0) in vec2 aP; uniform vec4 uQ; out vec2 vU; void main() { vU = aP; gl_Position = vec4(uQ.xy + aP * uQ.zw, 0., 1.); }`;
export const FS_AO = `
in vec2 vU; uniform float uK; out vec4 oC; void main() { float d = length(vU) * 2. - 1.; oC = vec4(vec3(1. - uK * smoothstep(1., -.35, d)), 1.); }`;

// Přenesení hotového obrazu na stránku
export const VS_Q = `
layout(location=0) in vec2 aP; out vec2 vU; void main() { vU = aP * .5 + .5; gl_Position = vec4(aP, 0., 1.); }`;
export const FS_Q = `
in vec2 vU; uniform sampler2D uT; uniform float uVig; uniform vec2 uK; out vec4 oC; void main() { vec4 c = texture(uT, gl_FragCoord.xy * uK); vec2 q = vU - .5; c.rgb *= 1. - uVig * smoothstep(.12, .62, dot(q, q) * 1.5); oC = vec4(c.rgb, 1.); }`;

// Skládání obrazu. Za jeden snímek se spočítá jen část bodů, pokaždé o zlomek bodu jinde; tady se přimíchají k tomu, co už je hotové, přesunutému podle pohybu kamery.
// Stojí-li obraz, průměruje se (uN = kolik snímků už v něm je) a hrany i drobné vzory jsou za chvilku ostřejší, než by zvládl jediný plný snímek.
export const FS_MIX = `
uniform sampler2D uT, uZ, uH; uniform mat4 uBack; uniform vec2 uR, uJ, uO; uniform float uN, uNew, uWide; uniform int uMode; out vec4 oC; // uR: kolik bodů má snímek, uJ: jeho posun, uO: 1 / velikost obrazu; uMode 0 = nic hotového není, 1 = pohyb, 2 = klid
vec3 was(vec2 uv) { // hotový obraz mezi body, bez rozmazání (Catmull–Rom pěti čteními)
  vec2 p = uv / uO, c = floor(p - .5) + .5, f = p - c, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w = w1 + w2, a = (c - 1.) * uO, b = (c + w2 / w) * uO, d = (c + 2.) * uO;
  vec4 s = vec4(texture(uH, vec2(b.x, a.y)).rgb, 1.) * w.x * w0.y + vec4(texture(uH, vec2(a.x, b.y)).rgb, 1.) * w0.x * w.y + vec4(texture(uH, b).rgb, 1.) * w.x * w.y + vec4(texture(uH, vec2(d.x, b.y)).rgb, 1.) * w3.x * w.y + vec4(texture(uH, vec2(b.x, d.y)).rgb, 1.) * w.x * w3.y; return s.rgb / s.a; }
void main() {
  vec2 uv = gl_FragCoord.xy * uO, p = uv * uR + uJ, k = uR * uO; ivec2 i = ivec2(floor(p)), hi = ivec2(uR) - 1; vec3 s = vec3(0.), m1 = s, m2 = s, lo = vec3(9.), up = vec3(-9.); float W = 0., z = 1., stay = 1., a = uMode == 2 ? 3.6 : 2., full = k.x * k.y * 3.1416 / a; // stay: 0 = tady se od minulého snímku něco pohnulo (značí si to snímek i hotový obraz v průhlednosti)
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { ivec2 q = clamp(i + ivec2(x, y), ivec2(0), hi); vec4 e = texelFetch(uT, q, 0); vec3 c = e.rgb; stay = min(stay, e.a); vec2 d = (vec2(i + ivec2(x, y)) + .5 - p) / k; float w = exp(-a * dot(d, d)); s += c * w; W += w; if (uMode == 1) { m1 += c; m2 += c * c; lo = min(lo, c); up = max(up, c); if (x == 0 || y == 0) z = min(z, texelFetch(uZ, q, 0).r); } }
  s /= W; if (uMode == 0) { oC = vec4(s, 1.); return; }
  vec4 H = texelFetch(uH, ivec2(gl_FragCoord.xy), 0);
  if (uMode == 2) { float n = H.a > .9 ? uN : H.a * 3. + .35; oC = vec4(mix(H.rgb, s, W / (n * full + W)), min(H.a + .34, 1.)); return; }
  vec4 h = uBack * vec4(uv * 2. - 1., z * 2. - 1., 1.); vec2 o = h.xy / h.w * .5 + .5; if (h.w <= 0. || o.x < 0. || o.y < 0. || o.x > 1. || o.y > 1.) { oC = vec4(s, 1.); return; }
  bool go = min(stay, texture(uH, o).a) < .9; float wide = go ? 1. : uWide, now = go ? .45 : uNew; m1 /= 9.; m2 = sqrt(max(m2 / 9. - m1 * m1, 0.)) * wide; vec3 far = (up - lo) * max(wide - 1.25, 0.) * .5;
  oC = vec4(mix(clamp(wide > 1.3 ? H.rgb : was(o), max(lo - far, m1 - m2), min(up + far, m1 + m2)), s, clamp(now * W / full, .02, 1.)), stay < .9 ? 0. : 1.); // stojí-li kamera (uWide > 1.3), drží se hotový obraz víc
}`;

// Uložené pozadí i s hloubkou zpátky do vyhlazovaného plátna: při tahu se pak kreslí jen deska a figury
export const FS_BG = `
uniform sampler2D uT, uZ; uniform float uK; out vec4 oC; void main() { ivec2 q = ivec2(gl_FragCoord.xy); oC = vec4(texelFetch(uT, q, 0).rgb * uK, 1.); gl_FragDepth = texelFetch(uZ, q, 0).r; }`;

// Plameny, dým, záře, paprsky, jiskry, řetězy světla. Hloubka se porovnává s uloženou scénou, proto se dají kreslit přes hotový obraz.
export const VS_FX = `
layout(location=0) in vec2 aP; uniform mat4 uVP; uniform vec3 uO, uX, uY; uniform float uRot, uTap; out vec2 vU; out float vZ; // uTap: o kolik je sloup světla nahoře užší než dole
void main() { vU = vec2(aP.x * (1. + uTap * aP.y), aP.y); float c = cos(uRot), s = sin(uRot); vec2 r = vec2(vU.x * c - vU.y * s, vU.x * s + vU.y * c); gl_Position = uVP * vec4(uO + uX * r.x + uY * r.y, 1.); }`;
export const FS_FX = `
in vec2 vU; uniform vec4 uCol; uniform float uKind, uSeed, uT, uNear, uFar, uTap; uniform sampler2D uDepth; uniform float uTest; uniform vec2 uK; out vec4 oC;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float seen = 1.; if (uTest > .5) { // plameny mají i u věcí, za které mizí, hladký okraj; záři stačí nejbližší bod
    if (uKind > 2.5) { vec2 p = gl_FragCoord.xy * uK * vec2(textureSize(uDepth, 0)) - .5, f = fract(p); ivec2 i = max(ivec2(floor(p)), ivec2(0)); vec4 s = step(vec4(gl_FragCoord.z - .00002), vec4(texelFetch(uDepth, i, 0).r, texelFetch(uDepth, i + ivec2(1, 0), 0).r, texelFetch(uDepth, i + ivec2(0, 1), 0).r, texelFetch(uDepth, i + ivec2(1, 1), 0).r)); seen = mix(mix(s.x, s.y, f.x), mix(s.z, s.w, f.x), f.y); if (seen < .01) discard; }
    else if (gl_FragCoord.z > texture(uDepth, gl_FragCoord.xy * uK).r + .00002) discard;
  }
  float r = length(vU), a = 0.; vec3 c = uCol.rgb; float add = 0.;
  if (uKind < .5) { float k = n(vU * 2.6 + uSeed) * .6 + n(vU * 5.7 - uSeed) * .4; a = smoothstep(1., .15, r + (k - .5) * .9) * (.55 + .45 * k); }            // dým
  else if (uKind < 1.5) { a = pow(max(0., 1. - r), 2.2); add = 1.; }                                                                                         // záře
  else if (uKind < 2.5) a = smoothstep(1., .93, r) * smoothstep(.78, .92, r);                                                                                // kruh
  else if (uKind < 3.5) { // plamen svíčky nebo ohně
    vec2 p = vU; float y = p.y * .5 + .5, wob = (n(vec2(uSeed, uT * 2.1 + y * 1.6)) - .5) * y * y * uCol.a; p.x += wob; float w = .62 * sqrt(max(y, 0.)) * pow(max(1. - y, 0.), .75) * 1.55, d = abs(p.x) / max(w, .001); a = smoothstep(1., .35, d) * smoothstep(0., .08, y);
    float core = smoothstep(.75, .0, d) * smoothstep(.95, .25, y); c = mix(vec3(1., .42, .08), vec3(1., .93, .66), core); c = mix(vec3(.25, .35, 1.), c, smoothstep(.02, .22, y)); oC = vec4(c * a * uCol.r, a * uCol.g) * seen; return;
  } else if (uKind < 4.5) { a = (1. - smoothstep(.2, 1., abs(vU.x) / max(1. + uTap * vU.y, .01))) * smoothstep(-1., -.72, vU.y) * smoothstep(1., .55, vU.y); a *= .6 + .4 * n(vec2(vU.x * 3., uT * .12 + uSeed)) ; add = 1.; }  // světelný sloup
  else if (uKind < 5.5) { float s = max(abs(vU.x) * 9., abs(vU.y)) , q = max(abs(vU.y) * 9., abs(vU.x)); a = max(pow(max(0., 1. - s), 1.5), pow(max(0., 1. - q), 1.5)) + pow(max(0., 1. - r), 4.); add = 1.; }  // hvězdička
  else if (uKind < 6.5) { float k = n(vec2(vU.x * 3.4 + uSeed, vU.y * 1.7 - uT * 2.6)) * .6 + n(vec2(vU.x * 7. - uSeed, vU.y * 3.1 - uT * 4.4)) * .4, y = vU.y * .5 + .5; a = smoothstep(.0, .45, k * 1.25 - y * .95 - abs(vU.x) * abs(vU.x) * .75 + .18) * smoothstep(0., .10, y); c = mix(vec3(.95, .16, .02), vec3(1., .86, .38), smoothstep(.25, .85, k * 1.3 - y * .8)); oC = vec4(c * a * uCol.a * 1.2, a * uCol.a * .5) * seen; return; } // oheň
  else if (uKind > 7.5) { // oheň srdce: jazyky vyrůstají každý odjinud a každý jinak vysoko, dole se ztrácejí do srdce, takže nemají společnou patu
    vec2 p = vec2(vU.x, vU.y * .5 + .5); float hot = 0.;
    for (int i = 0; i < 9; i++) { float k = float(i), s = k * 7.31 + uSeed, u = (k - 4.) / 4., live = n(vec2(s, uT * 1.7)), x0 = u * .40 + .05 * sin(s * 3.), y0 = .06 + .10 * sin(min(abs(u) * 2.6, 3.14)) + .04 * sin(s * 5.), H = (.80 - .50 * abs(u)) * (.62 + .55 * live), y = (p.y - y0) / H;
      if (y <= 0. || y >= 1.) continue; float sway = (n(vec2(s + y * 1.9 - uT * 1.9, s)) - .5) * .42 * y + u * .10 * y * (1. - y) * 2., w = (.15 - .04 * abs(u)) * 2.1 * sqrt(y) * pow(1. - y, .8), d = abs(p.x - x0 - sway) / max(w, .001); float f = (1. - smoothstep(.25, 1., d)) * smoothstep(0., .30, y) * (1. - .45 * y); hot = hot + f - hot * f * .75; }
    a = smoothstep(.04, .42, hot); c = mix(vec3(.93, .17, .02), vec3(1., .55, .07), smoothstep(.12, .55, hot)); c = mix(c, vec3(1., .93, .62), smoothstep(.55, 1.05, hot)); oC = vec4(c * a * uCol.a, a * uCol.a * .86) * seen; return;
  }
  else { a = step(max(abs(vU.x), abs(vU.y)), 1.) * smoothstep(1., .7, r); }                                                                                    // kapka, popel
  oC = vec4(c * uCol.a * a, add > .5 ? 0. : uCol.a * a);
}`;
