// Schizma – svíčky na úvodu: šest oltářních svícnů po stranách stolce, sedmá svíce až po sedmi dnech výuky.
// Na každé svíčce je vyrytý jeden znak z lemu Kodexu. Co všechno svíčky umějí, se v aplikaci nikde nepíše.
import { PLACE, inOrder, sign } from './signs.js?v=66';

// Pravá klatba má pevné pořadí: zvon, kniha, svíce. Cokoli jiného mezi tím obřad zruší.
export function rite(limit = 90000, now = Date.now) {
  const ORDER = ['zvon', 'kniha', 'svice'];
  let n = 0, t0 = 0;
  return (what) => {
    if (n && now() - t0 > limit) n = 0;
    if (what === ORDER[n]) n++;
    else n = what === ORDER[0] ? 1 : 0;
    if (n === 1) t0 = now();
    if (n < ORDER.length) return false;
    n = 0;
    return true;
  };
}

const FLAME = '<svg class="cd-fl" viewBox="0 0 34 20"><path d="M17 3C13.6 8.4 12.8 11 12.8 13.2A4.2 4.2 0 0 0 21.2 13.2C21.2 10.8 19.7 7.8 17 3Z" fill="#ef8f1c"/><path d="M17 8C15.5 10.7 15.2 12 15.2 13.4A1.8 1.8 0 0 0 18.8 13.4C18.8 11.9 18.2 10.2 17 8Z" fill="#fff0a6"/></svg>';
const WICK = '<path d="M17 20.500V15.500" stroke="#2a1608" stroke-width="1.300"/>';

// h = výška svícnu bez svíčky, g = vyrytý znak; kreslí se v jednotkách, velikost určí měřítko
const WAX = 72;
function stick(h, g) {
  const H = h + WAX, y = (v) => H - v;
  return `<svg viewBox="0 0 34 ${H}">${WICK}
  <path d="M9 21.900Q9.500 19.400 12.300 20.100Q17 21.200 21 19.900Q25 18.900 25 21.900V68H9Z" fill="#efe2c2" stroke="#6b5334" stroke-width=".8"/>
  <path d="M10.600 22V27.500Q11.500 29.500 12.400 27.500V23.500" fill="#fff8e4" stroke="#b79c6c" stroke-width=".5"/><path d="M23.300 22V68" stroke="#c3a878" stroke-width="2.400" opacity=".55"/>
  <g class="cd-sign">${sign(g, 17.100, 46.300, 0.78, '#fffdf4')}${sign(g, 16.700, 45.800, 0.78, '#8a5526')}</g>
  <g stroke="#3a2208" stroke-width=".9" stroke-linejoin="round">
   <path d="M5.500 67.500H28.500L25.500 71.500H8.500Z" fill="#e3bb5c"/><path d="M15.400 71.500H18.600V${y(13)}H15.400Z" fill="#c9983c"/>
   <ellipse cx="17" cy="${WAX + h * 0.2}" rx="5" ry="3.600" fill="#e3bb5c"/><ellipse cx="17" cy="${WAX + h * 0.52}" rx="4" ry="2.800" fill="#e3bb5c"/>
   <path d="M15.400 ${y(14)}L7 ${y(4)}H27L18.600 ${y(14)}Z" fill="#c9983c"/><path d="M4.500 ${y(4)}H29.500V${y(0.6)}H4.500Z" fill="#e3bb5c"/>
  </g></svg>${FLAME}`;
}

// Paškál: tlustá velikonoční svíce s křížem a pěti zrny kadidla, stojí u stolce na zemi
const PASCHAL = 150;
const paschal = () => `<svg viewBox="0 0 34 ${PASCHAL}">${WICK}
  <path d="M9 22.500Q9.500 19.500 13 20.300Q17 21.300 21 20Q25 19 25 22.500V132H9Z" fill="#f4ead0" stroke="#6b5334" stroke-width=".9"/>
  <path d="M11 23V36Q12.200 39 13.400 36V26" fill="#fffaf0" stroke="#b79c6c" stroke-width=".5"/><path d="M22.600 24V131" stroke="#cbb285" stroke-width="2.400" opacity=".6"/>
  <path d="M15.700 52H18.300V62H23V64.600H18.300V84H15.700V64.600H11V62H15.700Z" fill="#a3201a"/>
  <g fill="#e3bb5c" stroke="#3a2208" stroke-width=".4"><circle cx="17" cy="54" r="1.200"/><circle cx="17" cy="63.300" r="1.200"/><circle cx="17" cy="80" r="1.200"/><circle cx="12.600" cy="63.300" r="1.200"/><circle cx="21.400" cy="63.300" r="1.200"/></g>
  <path d="M9 96H25M9 99H25" stroke="#a3201a" stroke-width="1.100"/>
  <g stroke="#3a2208" stroke-width=".9" stroke-linejoin="round"><path d="M5.500 130H28.500L26 136H8Z" fill="#e3bb5c"/><path d="M12 136H22L24 143H10Z" fill="#c9983c"/><path d="M4 143H30V149H4Z" fill="#e3bb5c"/></g></svg>${FLAME}`;

// Výšky svícnů zleva doprava, v jednotkách obrázku stolce vysokého 406; ke stolci stoupají
const ROW = [60, 85, 110, 110, 85, 60];

export function setupCandles({ $, sfx, unlock, calmMotion, seventh, secret = () => {} }) {
  const lobby = $('lobby'), title = lobby.querySelector('.hero h1'), name = title.textContent;
  if (!document.querySelector('link[href*="candles.css"]')) {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = new URL('../css/candles.css?v=66', import.meta.url).href;
    document.head.appendChild(l);
  }
  const layer = document.createElement('div');
  layer.className = 'candles';
  layer.setAttribute('aria-hidden', 'true');
  const defs = ROW.map((h, i) => ({ H: h + WAX, svg: stick(h, PLACE[i]) }));
  if (seventh) defs.push({ H: PASCHAL, svg: paschal(), holy: true });
  layer.innerHTML = defs.map((c) => `<div class="cdl${c.holy ? ' holy' : ''}"><u></u>${c.svg}<b class="cd-smk"></b><i class="cd-hit"></i></div>`).join('');
  lobby.appendChild(layer);
  const els = [...layer.children], six = els.slice(0, 6), dark = document.createElement('div');
  dark.className = 'cd-dark';
  dark.hidden = true;
  document.body.appendChild(dark);
  const wait = (ms) => new Promise((r) => setTimeout(r, calmMotion() ? Math.min(ms, 60) : ms));

  // ---------- místo: po stranách stolce; na telefonu po stranách stolce pod nadpisem ----------
  const throne = lobby.querySelector('.throne'), hero = lobby.querySelector('.hero');
  const box = (e) => { // poloha v úvodu bez vlivu animací (offsetTop ignoruje transformace)
    let x = 0, y = 0;
    for (let n = e; n && n !== lobby; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
    return { l: x, t: y, r: x + e.offsetWidth, b: y + e.offsetHeight };
  };
  const place = () => {
    if (lobby.dataset.step !== 'home') return; // v dalších krocích zůstanou, kde jsou
    const wide = throne.offsetWidth > 0, r = box(wide ? throne : hero);
    if (r.b === r.t) return;
    const cx = (r.l + r.r) / 2;
    let s, room; // měřítko a volné místo od osy do strany
    if (wide) {
      s = Math.max(0.5, Math.min(1.15, (r.b - r.t) / 406));
      room = Math.min(cx - box($('btn-rules2').querySelector('.tome-t')).r, box($('btn-history').querySelector('.tome-t')).l - cx) - 6;
    } else {
      const side = box(lobby.querySelector('.cards')).l; // telefon naležato: vpravo vedle stolce jsou tlačítka
      room = Math.min(lobby.offsetWidth / 2, cx, side > cx ? side - cx : Infinity) - 2;
      s = Math.min(0.66, room / 308, (r.b - box(lobby.querySelector('.hero .sub')).b - 2) / 182);
    }
    layer.hidden = s < 0.4;
    const far = Math.min(291, room / s - 17), near = Math.max(wide ? 186 : 178, far - 96), xs = [far, (far + near) / 2, near];
    els.forEach((e, i) => {
      const c = defs[i], x = c.holy ? 154 : i < 3 ? -xs[i] : xs[5 - i];
      e.style.cssText = `left:${(cx + (x - 17) * s).toFixed(1)}px;top:${(r.b - c.H * s).toFixed(1)}px;width:${(34 * s).toFixed(1)}px;height:${(c.H * s).toFixed(1)}px`;
    });
    layer.classList.add('set');
  };
  const ro = new ResizeObserver(place);
  ro.observe(throne); ro.observe(hero); ro.observe(lobby);
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', place); // šířka nápisů Kodex a Kronika závisí na písmu
  new MutationObserver(() => requestAnimationFrame(place)).observe(lobby, { attributes: true, attributeFilter: ['data-step'] });
  place();

  // ---------- zhasnout a rozsvítit ----------
  const isOut = (e) => e.classList.contains('out');
  let gone = []; // zhaslé svíce v pořadí, v jakém zhasly
  const snuff = (e) => { gone.push(e); e.classList.add('out', 'fume'); setTimeout(() => e.classList.remove('fume'), 2400); };
  const light = (e) => { gone = gone.filter((x) => x !== e); e.classList.remove('out', 'fume'); };
  const cast = rite();
  let busy = false;

  const show = (html, cls) => {
    const p = els[6] && els[6].getBoundingClientRect(); // paškál nikdy nezhasne: ve tmě svítí jen on
    dark.className = 'cd-dark ' + cls + (p ? ' holy' : '');
    if (p) { dark.style.setProperty('--px', p.left + p.width / 2 + 'px'); dark.style.setProperty('--py', p.top + p.height * 0.08 + 'px'); }
    dark.innerHTML = html;
    dark.hidden = false;
    void dark.offsetWidth;
    dark.classList.add('on');
  };
  // Tma trvá, dokud hráč něco neudělá. První klepnutí nebo klávesa ji jen rozptýlí.
  const untilTouched = () => new Promise((done) => {
    const go = (e) => {
      if (e.type === 'keydown' && /^(Shift|Control|Alt|Meta)$/.test(e.key)) return;
      if (e.type === 'click') { e.preventDefault(); e.stopPropagation(); } // klávesy (F5, Tab…) fungují dál
      document.removeEventListener('click', go, true);
      document.removeEventListener('keydown', go, true);
      done();
    };
    document.addEventListener('click', go, true);
    document.addEventListener('keydown', go, true);
  });
  const kindle = async () => { sfx.light(0); for (const k of [[2, 3], [1, 4], [0, 5]]) { k.forEach((i) => light(six[i])); await wait(190); } };
  const relight = async () => {
    dark.classList.remove('on');
    await kindle();
    await wait(700);
    dark.hidden = true;
  };

  // Zhaslo všech šest: ve správném pořadí přijde tma, jinak se svíce po chvíli samy rozhoří a nic se nestane
  async function allOut() {
    busy = true;
    const right = inOrder(gone.filter((e) => six.includes(e)).map((e) => PLACE[six.indexOf(e)]));
    await wait(right ? 500 : 900);
    if (right) return tenebrae();
    await kindle();
    busy = false;
  }

  // Temné hodinky: svíce zhasly v pořadí, které píše lem Kodexu
  async function tenebrae() {
    busy = true;
    show('<p>Zvon, kniha a svíce.<br>Kdo zná pořadí, zná klatbu.</p>', 'teneb');
    sfx.sede(0.3);
    await wait(900);
    await untilTouched();
    dark.innerHTML = '<p class="fiat">Budiž světlo.</p>';
    await wait(1100);
    await relight();
    busy = false;
    secret('teneb');
  }

  // Klatba: Papež vyloučí hráče, vzdoropapež Papeže, a nadpis se rozštěpí
  async function excommunicate() {
    busy = true;
    sfx.anathema(0.2);
    for (const i of [0, 5, 1, 4, 2, 3]) { if (!isOut(six[i])) { snuff(six[i]); await wait(130); } }
    show(`<div class="bula"><h2>Klatba</h2><p>Zvon dozněl, kniha se zavřela, svíce zhasla. Tímto tě vylučujeme z církve.</p><p class="sig">Papež</p>
      <p class="anti">My zas vylučujeme Papeže.</p><p class="sig anti">Vzdoropapež</p></div>`, 'klatba');
    await wait(2400);
    split(true);
    await untilTouched();
    await relight();
    busy = false;
    secret('klatba');
  }
  function split(on) {
    title.classList.toggle('schism', on);
    title.innerHTML = on ? `<span class="both"><span class="rome">${name}</span><span class="avignon" aria-hidden="true">${name}</span></span>` : name;
  }
  title.addEventListener('click', () => { if (!busy && title.classList.contains('schism')) { split(false); unlock(); sfx.amen(0); } });

  layer.addEventListener('click', (ev) => {
    const e = ev.target.closest('.cdl');
    if (!e || busy) return;
    unlock();
    if (e.classList.contains('holy')) { // zhasne a sama se zase rozhoří
      if (isOut(e)) return;
      snuff(e); sfx.extinguish(0);
      setTimeout(() => light(e), 1500);
      return;
    }
    if (isOut(e)) { light(e); sfx.ignis(0); cast(''); return; }
    snuff(e); sfx.extinguish(0);
    if (cast('svice')) excommunicate();
    else if (six.every(isOut)) allOut();
  });
  $('btn-sound').addEventListener('click', () => cast('zvon'));
  $('history').addEventListener('close', () => cast('kniha'));
}
