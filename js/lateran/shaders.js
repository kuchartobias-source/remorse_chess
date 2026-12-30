// Shadery baziliky. Světlo: slunce okny (se stínem), závěsný věnec nad stolem (se stínem), dvě skupiny svíček, zlatý odlesk konchy a teplé přítmí.
export const VS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv; layout(location=3) in float aMat; layout(location=4) in float aAo;
uniform mat4 uVP, uM, uSM, uSun;
out vec3 vP, vN, vL; out vec2 vUv; flat out int vMat; out vec4 vS, vD; out float vAo; invariant gl_Position;
void main() {
  vec4 p = uM * vec4(aPos, 1.); vL = aPos; vP = p.xyz; vN = mat3(uM) * aNor; vUv = aUv; vMat = int(aMat + .5); vAo = aAo; vS = uSM * p; vD = uSun * p;
  gl_Position = uVP * p;
}`;

export const FS = `
in vec3 vP, vN, vL; in vec2 vUv; flat in int vMat; in vec4 vS, vD; in float vAo;
uniform vec4 uA[64], uB[64]; // barva + drsnost; kov, lak, vlastní svit, průsvit
uniform vec3 uEye, uLamp, uLampCol, uSunDir, uSunCol, uCandCol, uBody, uTrim, uFace, uAccent, uGlowCol, uLo, uHi; // uLo, uHi: jak velká je místnost (kvůli odleskům)
uniform vec3 uAim, uTone; uniform vec2 uCone; // kam lampa svítí (směr od plochy k ní) a jak úzce; uTone: barva přítmí
uniform vec4 uCandL, uCandR, uNav, uConch; uniform float uS, uReflK, uNightR; // svíčky: místo a kolik jich svítí; uNav převádí stůl do lodi; konch: střed a poloměr; uS: kolik polí má jednotka
uniform vec4 uSpot[3]; uniform float uDusk; // Boží světlo z kampaně: x, z, poloměr, síla
uniform float uGlow, uAlpha, uLit, uDim, uTime, uExpo, uFlash, uMirror, uFloorY, uHeat; uniform vec2 uRes;
uniform vec4 uBox[24]; uniform int uBoxN;
uniform vec4 uNight[4]; uniform float uGild, uWinX; // andělé ve tmě: x, y, půl výšky, síla
uniform sampler2D uGrain, uDecal, uFloor, uBoard, uAO, uMarks, uRefl, uFresco; uniform sampler2DShadow uShadow, uSunMap;
out vec4 oC;
const float PI = 3.14159265;

float pcf(sampler2DShadow t, vec4 v, float bias, float r) {
  vec3 s = v.xyz / v.w * .5 + .5; s.z -= bias; if (s.x < 0. || s.y < 0. || s.x > 1. || s.y > 1. || s.z > 1.) return 1.;
  float k = texture(t, s) * 2.; k += texture(t, s + vec3(r, r * .4, 0.)); k += texture(t, s + vec3(-r, -r * .4, 0.)); k += texture(t, s + vec3(-r * .4, r, 0.)); k += texture(t, s + vec3(r * .4, -r, 0.)); return k / 6.;
}
float sdBox(vec3 p, vec3 c, vec3 h) { vec3 q = abs(p - c) - h; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
vec3 bump(vec3 n, float h, float k) {
  vec3 dx = dFdx(vP), dy = dFdy(vP); float hx = dFdx(h), hy = dFdy(h); vec3 a = cross(dy, n), b = cross(n, dx); float det = dot(dx, a);
  return normalize(abs(det) * n - sign(det) * (hx * a + hy * b) * k);
}
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float cov(float d) { float w = fwidth(d); return clamp(.5 - d / max(w, 1e-5), 0., 1.); }
float bx(vec2 q, vec2 b) { vec2 d = abs(q) - b; return max(d.x, d.y); }

// Co se zrcadlí v lesklých věcech: loď baziliky s okny nahoře, zlatým stropem, zlatou konchou vpředu a mozaikovou podlahou
vec3 nave(vec3 p, vec3 d, float r) {
  p = p * uNav.w + uNav.xyz; vec3 lo = uLo - vec3(0., 0., 4.), hi = uHi, t = max((lo - p) / d, (hi - p) / d); float k = min(min(t.x, t.y), t.z); vec3 h = p + d * k, c; float b = .5 + r * 7. + min(5., length(fwidth(h)) * .8); // na oblých sloupech se okna mačkají k sobě: ať se slijí, ne blikají
  if (t.y <= t.x && t.y <= t.z) {
    if (d.y > 0.) { vec2 q = abs(fract(h.xz / 7.) - .5); c = mix(vec3(.30, .19, .07), vec3(.95, .66, .24), smoothstep(-b, b, (max(q.x, q.y) - .36) * 7.)) * .85; }
    else c = vec3(.20, .155, .12);
  } else {
    float up = smoothstep(12. - b, 12. + b, h.y), side = t.x < t.z ? h.z : h.x, w = smoothstep(b, -b, abs(fract(side / 9.) - .5) * 9. - 1.7) * smoothstep(b, -b, abs(h.y - 18.) - 4.);
    c = mix(vec3(.30, .235, .175), vec3(.44, .36, .265), up) * (.72 + .28 * smoothstep(-6., 10., h.y));
    if (d.z > 0. || t.x < t.z) c += vec3(1., .88, .66) * w * mix(3.4, 1.1, clamp(r * 1.7, 0., 1.)); else c = mix(c, vec3(1.25, .84, .30), smoothstep(b + 1., -b, length(h.xy - uConch.xy) - uConch.w) * .9 * uGild);
  }
  return c * uDim * uTone;
}
vec3 amb(vec3 n) { return (mix(vec3(.115, .082, .060), vec3(.235, .200, .165), n.y * .5 + .5) + vec3(.13, .085, .03) * max(0., -n.z)) * uDim * uTone; }

vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec4 decal(vec2 uv) { vec4 t = texture(uDecal, uv); return vec4(lin(t.rgb / max(t.a, .001)), t.a); }

void main() {
  int m = vMat; vec4 A = uA[m], B = uB[m]; vec3 col = A.rgb, N = normalize(vN), emi = vec3(0.); float ro = A.a, me = B.x, coat = B.y, ao = vAo, thru = B.w; vec4 mk = vec4(0.);
  vec3 V = normalize(uEye - vP); float al = 1., px = length(fwidth(vP)), near_ = smoothstep(.012, .003, px) * smoothstep(.0008, .0026, px) * smoothstep(.1, .5, dot(N, V)); // drobný reliéf jen zblízka a zepředu: zdálky, z ostrého úhlu a těsně u oka by z něj bylo zrnění
  if (uMirror > .5 && vP.y < uFloorY + .01) discard;
#ifdef ROOM
  {
    vec3 an = abs(N); vec2 w = an.x > .6 ? vP.zy : an.y > .6 ? vP.xz : vP.xy; vec4 g1 = texture(uGrain, w * .031), g2 = texture(uGrain, w * .17 + .37), g3 = texture(uGrain, w * .63);
    float bl = g1.g * .6 + g2.g * .4, fine = g3.r, vein = 0., vein2 = 0.; if (m <= 12 || m == 14 || m == 33 || m == 40 || m == 52) { vein = 1. - abs(texture(uGrain, w * .045 + (g2.rg - .5) * .16).g * 2. - 1.); if (m != 40) vein2 = 1. - abs(texture(uGrain, w * .11 + (g1.gb - .5) * .3).b * 2. - 1.); }
    if (m == 52) { vec2 blk = w / vec2(4.2, 2.6); blk.x += .5 * mod(floor(blk.y), 2.); vec2 e = abs(fract(blk) - .5); float j = smoothstep(.006, .0, min((.5 - e.x) * 4.2, (.5 - e.y) * 2.6) - .012), t = h21(floor(blk)); col *= (.74 + .2 * t) * (.78 + .42 * bl); col = mix(col, vec3(.62, .55, .47), smoothstep(.80, 1., vein) * .30 + smoothstep(.93, 1., vein2) * .16); col *= 1. - .45 * j; }
    else if (m == 10 || m == 11 || m == 33) { col *= .86 + .24 * bl; col = mix(col, uA[11].rgb * .72, smoothstep(.90, 1., vein) * .34 + smoothstep(.95, 1., vein2) * .16); ro += (fine - .5) * .1; }
    else if (m == 12 || m == 14) { col *= .55 + .95 * bl; col = mix(col, m == 12 ? vec3(.22, .36, .28) : vec3(.58, .45, .30), smoothstep(.80, 1., vein) * .30 + smoothstep(.90, 1., vein2) * .16); }
    else if (m == 13) { col *= .7 + .6 * bl; col += vec3(.30, .20, .17) * step(.735, texture(uGrain, w * 1.9).r); }
    else if (m == 15) { // podlaha
      vec2 q = vP.xz / 12. + .5; col = lin(texture(uFloor, vec2(q.x, -q.y)).rgb) * (.86 + .3 * bl); float worn = smoothstep(.45, .75, g1.b); ro = mix(.16, .34, worn) + .1 * fine; vec2 f = abs(fract(vP.xz / 12. ) - .5); N = bump(N, g3.a * .006 + g1.g * .10, 1.);
    } else if (m == 17) { // zlatá mozaika bez obrázku: kostky různě nakloněné
      vec2 c = w / .16, id = floor(c), f = fract(c) - .5; float h = h21(id), gr = smoothstep(.5, .42, max(abs(f.x), abs(f.y))); float far = smoothstep(.12, .5, length(fwidth(c))); col = mix(vec3(.10, .07, .03), col * mix(.55 + .8 * h, .9, far * .6) * (.8 + .4 * bl), mix(gr, .84, far)); N = normalize(N + (vec3(h21(id + 3.1), h21(id + 7.7), h21(id + 1.3)) - .5) * .34 * (1. - .75 * far)); ro = .34; }
    else if (m == 28 || m == 29) { // malba z velkého plátna; 29 = mozaika složená z kostek
      if (m == 29) { vec2 px = vUv * vec2(4096., 3072.), c = px / 7.5, id = floor(c), f = fract(c) - .5; vec4 t = texture(uDecal, (id + .5) * 7.5 / vec2(4096., 3072.)); float far = smoothstep(.35, .8, length(fwidth(c))); vec3 k = lin(t.rgb), s = lin(texture(uDecal, vUv).rgb); float h = h21(id), gr = smoothstep(.5, .40, max(abs(f.x), abs(f.y)));
        col = mix(mix(vec3(.05, .04, .03), k * (.72 + .55 * h), gr), s * .92, far); float gold = smoothstep(.10, .32, k.r - k.b * 1.4) * smoothstep(.05, .2, k.g); N = normalize(N + (vec3(h21(id + 3.1), h21(id + 7.7), h21(id + 1.3)) - .5) * .30 * (1. - far)); ro = mix(.42, .30, gold); me = gold * .55; coat = .25; }
      else { vec4 t = decal(vUv); if (t.a < .5) discard; col = t.rgb * (.88 + .22 * bl); }
    } else if (m == 30) { vec4 t = decal(vUv); if (t.a < .5) discard; float wv = texture(uGrain, w * 2.1).r; col = t.rgb * (.80 + .36 * wv); N = bump(N, wv * .02, near_); } // látka
    else if (m == 31) { vec4 t = decal(vUv); if (t.a < .4) discard; col = t.rgb; float g = smoothstep(.10, .34, col.r - col.b * 1.5) * smoothstep(.08, .2, col.g) * step(col.g, col.r); me = g * .6; ro = mix(.5, .34, g); } // malba na zlatě
    else if (m == 20 || m == 21) { vec2 q = an.y > .6 ? vP.zx : w; float gr = texture(uGrain, vec2(q.x * .6, q.y * .05) + g2.rg * .05).g, l = texture(uGrain, vec2(q.x * 2.7, q.y * .16)).r; col *= (.55 + .75 * gr) * (.75 + .5 * l); float flat_ = smoothstep(.12, .6, dot(N, V)); ro += (l - .5) * .2 * flat_; N = bump(N, l * .008 + gr * .014, near_ * flat_); } // léta v dřevě z ostrého úhlu nejsou znát, jinak by se v nich okna trhala na proužky
    else if (m == 22 || m == 23) { float wv = texture(uGrain, w * 1.4).r; col *= .72 + .5 * wv; float rim = pow(1. - max(dot(N, V), 0.), 2.5); emi += col * rim * .22 * uDim; } // samet
    else if (m == 24 || m == 25) { col *= .82 + .34 * bl; N = bump(N, g3.a * .015, near_); }
    else if (m == 26) { col *= .6 + .8 * g3.g; N = bump(N, g3.a * .03, near_); }
    else if (m == 27) { emi += vec3(1., .52, .18) * smoothstep(-1.1, 0., vL.y) * uLit * .9; } // vosk prosvítá pod plamenem
    else if (m == 32) { col *= .55 + .9 * texture(uGrain, w * 3.).r; }
    else if (m == 37) { vec2 q = abs(fract(vP.xz / 5.) - .5); float e = max(q.x, q.y), f = length(fract(vP.xz / 5.) - .5); col = mix(vec3(.05, .09, .22), col, max(step(.38, e), step(f, .2) * (.6 + .4 * sin(atan(fract(vP.z / 5.) - .5, fract(vP.x / 5.) - .5) * 8.)))); me = .5; } // kazetový strop
    else if (m == 39) { vec2 q = vec2(vP.z, vP.y) / .78, c = fract(q) - .5, e = fract(q + .5) - .5; float d = min(length(c) - .36, length(e) - .10), aa = fwidth(q.x) + fwidth(q.y), hole = smoothstep(aa, -aa, d); emi = mix(vec3(.30, .23, .15), mix(vec3(1.25, .92, .52), vec3(1.5, 1.28, .92), bl), hole) * uSunCol.r * .62; } // okno: mramorová mřížka s alabastrem
    else if (m == 40) { col *= .90 + .16 * bl; col = mix(col, col * vec3(.80, .74, .66), smoothstep(.88, 1., vein) * .5); ro += (fine - .5) * .12; } // sochy
    else if (m == 41) { emi = A.rgb * (.4 + 2.2 * uLit); col = A.rgb; } // svítící zlato (svatozář)
    else if (m == 54) { emi += vec3(1.1, .16, .05) * (.22 + .9 * pow(1. - max(dot(N, V), 0.), 1.6)); } // hořící srdce
    else if (m == 55) { vec2 q = vP.xz * 1.7; float t_ = uTime * .8; N = normalize(N + vec3(sin(q.x * 1.3 + q.y + t_) + .6 * sin(q.y * 2.3 - q.x * .7 - t_ * 1.4), 0., cos(q.y * 1.7 - q.x * .6 + t_ * .9) + .6 * sin(q.x * 2.9 + t_ * 1.2)) * .035); } // voda
    else if (m == 56 || m == 59) { col = lin(texture(uFresco, vUv).rgb) * (.80 + .34 * bl); if (m == 59) ro = mix(.20, .38, smoothstep(.45, .75, g1.b)) + .1 * fine; } // malba přes celou stěnu a leštěná podlaha (krypta a kaple)
    else if (m == 57 || m == 58) { emi = A.rgb * (m == 57 ? 1.6 : 1.2 + .25 * sin(uTime * 2.3 + vP.x * 5.)); } // měsíc a žhavé uhlí
    else if (m == 62) { float r = vUv.x, s = step(.5, vUv.y); vec3 w = mix(mix(mix(mix(vec3(4., 3.6, .83), vec3(3., .79, .148), clamp(r / .26, 0., 1.)), vec3(3., .23, .045), clamp((r - .26) / .29, 0., 1.)), vec3(1.35, .07, .02), clamp((r - .55) / .27, 0., 1.)), vec3(.41, .027, .02), clamp((r - .82) / .18, 0., 1.)); al = mix(mix(.96, .74, smoothstep(.55, .82, r)) * smoothstep(1., .84, r), mix(.95, .1, clamp(r / .28 - 1., 0., 1.)) * smoothstep(.58, .5, r), s); emi = mix(w, mix(vec3(4., 1.6, .3), vec3(3., .43, .067), clamp(r / .28 - 1., 0., 1.)), s); col = vec3(0.); } // křídla z ohně: stejné přechody barev jako v kreslené místnosti
    else if (m == 63) { col = uA[int(vUv.x + .5)].rgb; emi = col * vUv.y * (.05 + .55 * pow(max(dot(N, normalize(vec3(-.4, .45, .8))), 0.), 1.4)); } // věc v jediném paprsku ve tmě: kolem ní není nic, co by na ni vrhalo světlo; vUv.x = z čeho je
    else if (m == 60) { vec3 t = lin(texture(uFresco, vUv).rgb); emi = t * 1.35 * uDim; col = t * .3; } // barevné sklo
    else if (m != 38) { col *= .90 + .2 * bl; ro = clamp(ro + (fine - .5) * .1, .05, 1.); }
    float cy = vP.y - uFloorY; if (cy < 5. && (m == 15 || m == 52 || m == 13 || m == 59)) for (int i = 0; i < uBoxN; i++) { float d = sdBox(vP, uBox[i * 2].xyz, uBox[i * 2 + 1].xyz); ao *= 1. - uBox[i * 2].w * exp(-max(d, 0.) * .9); } // stíny pod věcmi: vysoko na zdi už nejsou
    ao *= 1. - .34 * exp(-cy * .55) * (1. - an.y); if (m == 15) ao *= 1. - .30 * smoothstep(-6., -12., vP.z);
  }
#else
  if (m == 36) { // šachovnice
    vec4 t = texture(uBoard, vUv); col = lin(t.rgb); ro = .20; coat = .55; ao *= texture(uAO, vUv).r; vec2 g = vec2(vL.x + 4., 4. - vL.z);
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
  #define LIGHT(Lv, Ic) { vec3 L_ = Lv, H = normalize(L_ + V); float nl = max(dot(N, L_), 0.), nh = max(dot(N, H), 0.), vh = max(dot(V, H), 0.), dn = nh * nh * (a2 - 1.) + 1., D = a2 / (PI * dn * dn), G = .25 / ((nv * (1. - kk) + kk) * (nl * (1. - kk) + kk)); vec3 F = F0 + (1. - F0) * pow(1. - vh, 5.); vec3 l = (Ic) * nl; c += dif * l * .70 + l * min(D * G, 9.) * F; if (coat > .01) { float ch = max(dot(Nc, H), 0.), cd = ch * ch * (.0024 - 1.) + 1.; c += l * min(.0024 / (PI * cd * cd) * .25, 7.) * (.04 + .96 * pow(1. - vh, 5.)) * coat; } }
  // věnec svíček nad stolem
  { vec3 L = uLamp - vP; float d2 = dot(L, L); L /= sqrt(d2); float cone = smoothstep(uCone.x, uCone.y, dot(L, uAim)); if (cone > .001 && dot(N, L) > 0.) LIGHT(L, uLampCol * cone * pcf(uShadow, vS, .0011, 1.7 / 2048.) * 46. / (d2 * uS * uS + 6.)) }
  // slunce vysokými okny vlevo
  if (uSunCol.r > .001) { vec3 q = vP * uNav.w + uNav.xyz; q += uSunDir * ((-uWinX - q.x) / uSunDir.x); float z = fract(q.z / 9. + .28) - .5, win = smoothstep(.24, .17, abs(z)) * smoothstep(9., 10.5, q.y) * smoothstep(24.5, 23., q.y - 1.5 * (1. - z * z * 20.)); if (win > .01) LIGHT(uSunDir, uSunCol * win * pcf(uSunMap, vD, .0016, 1.3 / 2048.)) }
#ifdef ROOM
  { vec3 L = uCandL.xyz - vP; float d2 = dot(L, L); LIGHT(L / sqrt(d2), uCandCol * uCandL.w / (d2 * .12 + 1.4)) } { vec3 L = uCandR.xyz - vP; float d2 = dot(L, L); LIGHT(L / sqrt(d2), uCandCol * uCandR.w / (d2 * .12 + 1.4)) }
  { vec3 L = vec3(uConch.x, uConch.y + 2.5, uConch.z) - vP; float d2 = dot(L, L); float wr = dot(N, L / sqrt(d2)) * .5 + .5; c += dif * vec3(1., .66, .26) * wr * wr * uDim * uGild * 1.5 / (d2 * .035 + 1.6) * ao; } // zlatý odlesk konchy
#endif
  c *= mix(1., ao, .55);
  vec3 R = reflect(-V, N); float so = clamp(pow(nv + ao, exp2(-16. * ro - 1.)) - 1. + ao, 0., 1.); vec3 Fr = F0 + (max(vec3(1. - ro), F0) - F0) * pow(1. - nv, 5.);
  c += dif * amb(N) * ao; if (thru > 0.) c += dif * thru * uDim * .4;
#ifdef ROOM
  if ((m == 15 || m == 59) && uMirror < .5) { vec2 s = gl_FragCoord.xy / uRes + N.xz * .05; vec4 rf = texture(uRefl, s, ro * 5.); rf += texture(uRefl, s + vec2(.0, .012), ro * 6.); rf *= .5; vec3 e = rf.rgb * rf.rgb * 1.35; c += mix(nave(vP, R, ro), e, rf.a * uReflK) * (.05 + .75 * pow(1. - nv, 3.6)) * ao * (m == 59 ? .5 : 1.); }
  else
#endif
  { c += nave(vP, R, ro) * Fr * so; if (coat > .01 && uMirror < .5) c += nave(vP, reflect(-V, Nc), .04) * (.04 + .96 * pow(1. - max(dot(Nc, V), .02), 5.)) * coat * so; }
#ifndef ROOM
  if (m == 36) { float keep = .45 + .55 * clamp(dot(c, vec3(.4)) / max(dot(col, vec3(.4)), .02), 0., 1.6) * .7; c = c * (1. - mk.a) + mk.rgb * keep * uDim; }
#endif
#ifndef ROOM
  if (uDusk + uSpot[0].w > .001) { float sp = 0., op = 0.; for (int i = 0; i < 3; i++) { float k = smoothstep(uSpot[i].z * 1.22, uSpot[i].z * .5, distance(vP.xz, uSpot[i].xy)); op = max(op, k * step(.01, uSpot[i].w)); sp = max(sp, k * uSpot[i].w); } c *= 1. - uDusk * (1. - op); c += dif * vec3(1., .86, .60) * sp * .55 * max(N.y * .6 + .4, 0.); }
#endif
#ifdef ROOM
  if (vP.z < -8.4) for (int i = 0; i < 4; i++) if (uNight[i].w != 0.) c *= 1. - uNight[i].w * smoothstep(uNightR + .1, uNightR - .25, abs(vP.x - uNight[i].x)) * smoothstep(0., .5, uNight[i].z - abs(vP.y - uNight[i].y));
#endif
  c += emi; c += c * uGlow * 1.3 + uGlowCol * uGlow * (.03 + .3 * pow(1. - nv, 3.)); c += vec3(1., .8, .55) * uFlash * (dif * 2.5 + .1);
  // prach v paprscích a lehký opar dozadu
#ifdef ROOM
  { float d = length(vP - uEye), f = 1. - exp(-max(d - 14., 0.) * .0085); c = mix(c, vec3(.42, .31, .19) * uDim * uTone, f * .55); }
#endif
  c *= uExpo; c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  oC = vec4(c * uAlpha * al, uAlpha * al);
}`;

// Jen hloubka: díky ní se každý bod obrazu počítá jednou
export const VS_Z = `
layout(location=0) in vec3 aPos; uniform mat4 uVP, uM; invariant gl_Position; void main() { vec4 p = uM * vec4(aPos, 1.); gl_Position = uVP * p; }`;

export const VS_SH = `
layout(location=0) in vec3 aPos; uniform mat4 uSM, uM; void main() { gl_Position = uSM * uM * vec4(aPos, 1.); }`;
export const FS_SH = `void main() {}`;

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
  if (uTest > .5) { float z = texture(uDepth, gl_FragCoord.xy * uK).r; if (gl_FragCoord.z > z + .00002) discard; }
  float r = length(vU), a = 0.; vec3 c = uCol.rgb; float add = 0.;
  if (uKind < .5) { float k = n(vU * 2.6 + uSeed) * .6 + n(vU * 5.7 - uSeed) * .4; a = smoothstep(1., .15, r + (k - .5) * .9) * (.55 + .45 * k); }            // dým
  else if (uKind < 1.5) { a = pow(max(0., 1. - r), 2.2); add = 1.; }                                                                                         // záře
  else if (uKind < 2.5) a = smoothstep(1., .93, r) * smoothstep(.78, .92, r);                                                                                // kruh
  else if (uKind < 3.5) { // plamen svíčky nebo ohně
    vec2 p = vU; float y = p.y * .5 + .5, wob = (n(vec2(uSeed, uT * 2.1 + y * 1.6)) - .5) * y * y * uCol.a; p.x += wob; float w = .62 * sqrt(max(y, 0.)) * pow(max(1. - y, 0.), .75) * 1.55, d = abs(p.x) / max(w, .001); a = smoothstep(1., .35, d) * smoothstep(0., .08, y);
    float core = smoothstep(.75, .0, d) * smoothstep(.95, .25, y); c = mix(vec3(1., .42, .08), vec3(1., .93, .66), core); c = mix(vec3(.25, .35, 1.), c, smoothstep(.02, .22, y)); oC = vec4(c * a * uCol.r, a * uCol.g); return;
  } else if (uKind < 4.5) { a = (1. - smoothstep(.2, 1., abs(vU.x) / max(1. + uTap * vU.y, .01))) * smoothstep(-1., -.72, vU.y) * smoothstep(1., .55, vU.y); a *= .6 + .4 * n(vec2(vU.x * 3., uT * .12 + uSeed)) ; add = 1.; }  // světelný sloup
  else if (uKind < 5.5) { float s = max(abs(vU.x) * 9., abs(vU.y)) , q = max(abs(vU.y) * 9., abs(vU.x)); a = max(pow(max(0., 1. - s), 1.5), pow(max(0., 1. - q), 1.5)) + pow(max(0., 1. - r), 4.); add = 1.; }  // hvězdička
  else if (uKind < 6.5) { float k = n(vec2(vU.x * 3.4 + uSeed, vU.y * 1.7 - uT * 2.6)) * .6 + n(vec2(vU.x * 7. - uSeed, vU.y * 3.1 - uT * 4.4)) * .4, y = vU.y * .5 + .5; a = smoothstep(.0, .45, k * 1.25 - y * .95 - abs(vU.x) * abs(vU.x) * .75 + .18) * smoothstep(0., .10, y); c = mix(vec3(.95, .16, .02), vec3(1., .86, .38), smoothstep(.25, .85, k * 1.3 - y * .8)); oC = vec4(c * a * uCol.a * 1.2, a * uCol.a * .5); return; } // oheň
  else { a = step(max(abs(vU.x), abs(vU.y)), 1.) * smoothstep(1., .7, r); }                                                                                    // kapka, popel
  oC = vec4(c * uCol.a * a, add > .5 ? 0. : uCol.a * a);
}`;
