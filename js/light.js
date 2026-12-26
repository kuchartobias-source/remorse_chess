// Schizma – měkká světla v místnostech za dveřmi. Záře ani kužel nemají žádnou hranu, a tak na ně stačí malý obrázek, který
// roztáhne grafická karta. Přechod v CSS by prohlížeč kreslil v plném rozlišení obrazovky a na velkých plochách by to zdrželo
// příchod do místnosti. Aby to tak opravdu udělal, musí mít obrázek přesně stejný poměr stran jako plocha, na kterou se
// roztáhne, a vlastní vrstvu (v css/room.css).
const picture = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d', { willReadFrequently: true })); // hned se z něj čte, takže patří do obyčejné paměti
  return c.toDataURL();
};
const fill = (f, stops) => { for (const [at, r, g, b, a] of stops) f.addColorStop(at, `rgba(${r}, ${g}, ${b}, ${a})`); return f; };

// Kruhová záře. Přechod od středu ke kraji: [[kde, červená, zelená, modrá, krytí], …]
export const halo = (stops, n = 64) => picture(n, n, (g) => {
  g.fillStyle = fill(g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2), stops);
  g.fillRect(0, 0, n, n);
});

// Kužel světla shora na ploše w × h: vrchol má ve výšce top nad ní, half je polovina jeho úhlu; k podlaze slábne
export const cone = (w, h, top, half, [r, g, b], power) => picture(w / 5, h / 5, (c) => {
  c.fillStyle = fill(c.createLinearGradient(0, 0, 1, 0), Array.from({ length: 25 }, (_, i) => [i / 24, r, g, b, (power * Math.sin((Math.PI * i) / 24) ** 1.5).toFixed(4)]));
  for (let y = 0; y < h / 5; y++) {
    const at = (y * 5) / h, wide = Math.tan(half) * (y + top / 5);
    c.globalAlpha = at < 0.4 ? 1 : at < 0.86 ? 1 - (0.38 * (at - 0.4)) / 0.46 : 0.62 * Math.max(0, (0.99 - at) / 0.13);
    c.setTransform(2 * wide, 0, 0, 1, w / 10 - wide, y);
    c.fillRect(0, 0, 1, 1);
  }
});

// Šikmý paprsek na ploše w × h z místa p dolů do místa q: na začátku je z poloviny široký a, na konci b, a dovnitř ve třech stupních sílí
export const ray = (w, h, p, q, a, b, stops) => picture(w / 5, h / 5, (g) => {
  const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy), nx = (dy / len) * a, ny = (-dx / len) * a, foot = (b * len) / dy;
  g.filter = 'blur(1px)';
  g.scale(0.2, 0.2);
  g.fillStyle = fill(g.createLinearGradient(...p, ...q), stops);
  g.globalAlpha = 0.4;
  for (const k of [1, 0.8, 0.58]) {
    g.beginPath();
    for (const [x, y] of [[p[0] - nx * k, p[1] - ny * k], [p[0] + nx * k, p[1] + ny * k], [q[0] + foot * k, q[1]], [q[0] - foot * k, q[1]]]) g.lineTo(x, y);
    g.fill();
  }
});

export const shine = (src, cls = '') => `<img class="${cls}" src="${src}" alt="">`;
