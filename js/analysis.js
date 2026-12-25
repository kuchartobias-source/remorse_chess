// Schizma – rozbor dohrané partie: šance na výhru po každém tahu a nejvýš tři tahy, ve kterých se partie zlomila. Bez DOM.

// Skóre rádce → šance na výhru (0–1). Měřítko podle počtu figurek na desce vyšlo z partií, na kterých se síť učila.
const SCALE = [1710, 1540, 1410, 1290, 1250, 1200, 1170, 1120, 1080, 1070, 1050, 1030]; // pro 6 a méně, 7, 8 … 17 figurek; dál 1000
export const chance = (score, men) => 0.5 + 0.5 * Math.tanh(score / (men > 17 ? 1000 : SCALE[Math.max(0, men - 6)]));

const CHECK = 6, WORTH = 0.07; // kolik podezřelých tahů se propočítá důkladně a od jaké ztráty
export const BREAK = 0.12;     // o kolik musí tah zhoršit šanci, aby se počítal za zlom
const TURNS = 3;

// states = pozice před každým tahem a po posledním; think(i, deep) = nejlepší akce a skóre pozice i z pohledu hráče na tahu.
// Vrací { p: šance bílého v každé pozici, best: nejlepší akce, turns: [{ ply, color, loss, from, to, best }] }, nebo null, když alive() řekne dost.
export async function review(states, actions, think, { step = () => {}, alive = () => true } = {}) {
  const n = actions.length, p = Array(n + 1).fill(0.5), best = Array(n).fill(null), sure = new Set();
  const total = n + 1 + 2 * Math.min(CHECK, n);
  let done = 0;
  const look = async (i, deep) => {
    const st = states[i];
    if (st.result) { p[i] = st.result.winner === 'w' ? 1 : st.result.winner === 'b' ? 0 : 0.5; return; }
    const r = await think(i, deep), c = chance(r.score, st.board.filter(Boolean).length);
    p[i] = st.turn === 'w' ? c : 1 - c;
    if (i < n) best[i] = r.action;
  };
  // O kolik klesla šance toho, kdo táhl, a zůstalo to tak i po soupeřově odpovědi: chyba, kterou soupeř hned oplatil, partii nezlomila
  const back = actions.map((_, i) => { let j = i + 1; while (j < n && states[j].turn === states[i].turn) j++; while (j < n && states[j].turn !== states[i].turn) j++; return j; });
  const drop = (i) => { const s = states[i].turn === 'w' ? 1 : -1; return Math.min((p[i] - p[i + 1]) * s, (p[i] - p[back[i]]) * s); };
  const loss = (i) => (best[i] === actions[i] ? 0 : Math.max(0, drop(i)));    // nejlepší tah chybou není, i kdyby hodnocení kolísalo
  for (let i = n; i >= 0; i--) { // odzadu: co se ukázalo v pozdější pozici, pomůže správně ohodnotit tu dřívější
    await look(i, false);
    if (!alive()) return null;
    step(++done / total, p);
  }
  // Podezřelé tahy se propočítají důkladně. Když se tím hodnocení pozice změní, může být chyba o tah dřív, proto se vybírá znovu.
  for (let k = 0; k < CHECK; k++) {
    let at = -1, most = WORTH;
    for (let i = 0; i < n; i++) if (!(sure.has(i) && sure.has(i + 1)) && drop(i) > most) { most = drop(i); at = i; }
    if (at < 0) break;
    for (const i of [at + 1, at]) {
      if (!sure.has(i)) { await look(i, true); sure.add(i); }
      if (!alive()) return null;
      step(++done / total, p);
    }
  }
  const turns = [];
  for (let i = 0; i < n; i++) if (sure.has(i) && sure.has(i + 1) && loss(i) >= BREAK) turns.push({ ply: i, color: states[i].turn, loss: loss(i), from: p[i], to: p[i + 1], best: best[i] });
  turns.sort((a, b) => b.loss - a.loss);
  step(1, p);
  return { p, best, turns: turns.slice(0, TURNS).sort((a, b) => a.ply - b.ply) };
}
