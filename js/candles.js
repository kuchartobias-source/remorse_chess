// Schizma – svíčky na úvodu: šest oltářních svícnů po stranách stolce.
// Na každé svíčce je vyrytý jeden znak z lemu Kodexu. Co všechno svíčky umějí, se v aplikaci nikde nepíše.
import { PLACE, inOrder, sign } from './signs.js?v=78';
import { curtain, sheet } from './puzzle.js?v=78';
import { tap } from './sound.js?v=78';

const FLAME = '<i class="cd-fl"><svg viewBox="0 0 34 20"><path d="M17 3C13.6 8.4 12.8 11 12.8 13.2A4.2 4.2 0 0 0 21.2 13.2C21.2 10.8 19.7 7.8 17 3Z" fill="#ef8f1c"/><path d="M17 8C15.5 10.7 15.2 12 15.2 13.4A1.8 1.8 0 0 0 18.8 13.4C18.8 11.9 18.2 10.2 17 8Z" fill="#fff0a6"/></svg></i>'; // hýbe se obal, ne kresba: na to stačí grafická karta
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
   ${h > 30 ? `<ellipse cx="17" cy="${WAX + h * 0.2}" rx="5" ry="3.600" fill="#e3bb5c"/><ellipse cx="17" cy="${WAX + h * 0.52}" rx="4" ry="2.800" fill="#e3bb5c"/>` : h > 20 ? `<ellipse cx="17" cy="${WAX + h * 0.28}" rx="4.600" ry="3.200" fill="#e3bb5c"/>` : ''}
   <path d="M15.400 ${y(14)}L7 ${y(4)}H27L18.600 ${y(14)}Z" fill="#c9983c"/><path d="M4.500 ${y(4)}H29.500V${y(0.6)}H4.500Z" fill="#e3bb5c"/>
  </g></svg>${FLAME}`;
}

// Výšky svícnů zleva doprava, v jednotkách obrázku stolce vysokého 406; ke stolci stoupají.
// Na telefonu je pod nadpisem méně místa: nízké svícny, zato velké svíčky, aby šly znaky přečíst a trefit prstem. Smějí stát i před stolcem.
const ROW = [60, 85, 110, 110, 85, 60], LOW = [15, 25, 35, 35, 25, 15];

export function setupCandles({ $, sfx, calmMotion, quest, secret = () => {} }) {
  const lobby = $('lobby');
  sheet('candles'); sheet('puzzle');
  const layer = document.createElement('div');
  layer.className = 'candles';
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = ROW.map((h, i) => `<div class="cdl"><u></u>${stick(h, PLACE[i])}<b class="cd-smk"></b><i class="cd-hit"></i></div>`).join('');
  lobby.appendChild(layer);
  let row = ROW;
  const six = [...layer.children];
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
    const cx = (r.l + r.r) / 2, want = wide ? ROW : LOW;
    if (row !== want) { row = want; six.forEach((e, i) => { e.querySelector('svg').outerHTML = `${stick(row[i], PLACE[i]).split('</svg>')[0]}</svg>`; }); } // plamen je druhý obrázek a zůstává
    let s, room; // měřítko a volné místo od osy do strany
    if (wide) {
      s = Math.max(0.5, Math.min(1.15, (r.b - r.t) / 406));
      room = Math.min(cx - box($('btn-rules2').querySelector('.tome-t')).r, box($('btn-history').querySelector('.tome-t')).l - cx) - 6;
    } else {
      const side = box(lobby.querySelector('.cards')).l; // telefon naležato: vpravo vedle stolce jsou tlačítka
      room = Math.min(lobby.offsetWidth / 2, cx, side > cx ? side - cx : Infinity) - 2;
      s = Math.max(0.4, Math.min(1.05, (r.b - box(lobby.querySelector('.hero .sub')).b - 2) / (LOW[2] + WAX))); // bez svíček by se hra nedala dohrát, proto se neschovají nikdy
    }
    const far = Math.min(291, room / s - 17), gap = wide ? Math.max(23, Math.min(48, (far - 186) / 2)) : Math.max(28, Math.min(42, far * 0.26)), xs = [far, far - gap, far - 2 * gap]; // na počítači stojí vedle stolce (186)
    layer.style.setProperty('--tap', `${(gap * s).toFixed(1)}px`);
    six.forEach((e, i) => {
      const H = row[i] + WAX, x = i < 3 ? -xs[i] : xs[5 - i];
      e.style.cssText = `left:${(cx + (x - 17) * s).toFixed(1)}px;top:${(r.b - H * s).toFixed(1)}px;width:${(34 * s).toFixed(1)}px;height:${(H * s).toFixed(1)}px`;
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
  let busy = false;

  const kindle = async () => { sfx.light(0); for (const k of [[2, 3], [1, 4], [0, 5]]) { k.forEach((i) => light(six[i])); await wait(190); } };
  const relight = async () => {
    curtain.lift();
    await kindle();
    await wait(700);
    curtain.hide();
  };

  // Zhaslo všech šest: ve správném pořadí přijde tma, jinak se svíce po chvíli samy rozhoří a nic se nestane
  async function allOut() {
    busy = true;
    const right = inOrder(gone.map((e) => PLACE[six.indexOf(e)]));
    await wait(right ? 500 : 900);
    if (right) return tenebrae();
    await kindle();
    busy = false;
  }

  // Temné hodinky: svíce zhasly v pořadí, které píše lem Kodexu. Ve tmě se ukážou klíče a pak zůstanou v rohu.
  async function tenebrae() {
    busy = true;
    quest.set('klice', true, true);
    await quest.reveal('klice', 'Budiž světlo.');
    await relight();
    busy = false;
    secret('teneb');
  }

  tap(layer, (ev) => {
    const e = ev.target.closest('.cdl');
    if (!e || busy) return;
    if (isOut(e)) { light(e); sfx.kindle(); return; }
    snuff(e); sfx.snuff();
    if (six.every(isOut)) allOut();
  });
}
