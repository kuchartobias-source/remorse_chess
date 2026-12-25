// Schizma – partie s náhodným hráčem nesmí uvíznout: kdo je 3 minuty pryč nebo 5 minut netáhne, prohrává.
// Bez DOM. O výsledku rozhoduje ten, kdo zůstal; ten, komu dojde čas na tah, prohlásí prohru i sám.
const local = typeof location !== 'undefined' && /^(localhost|127\.|\[::1\])/.test(location.hostname);
const speed = (local && +new URLSearchParams(location.search).get('limit')) || 1; // jen pro zkoušky: ?limit=20 je dvacetkrát rychlejší
export const AWAY = 180000 / speed, IDLE = 300000 / speed;
export const WARN = 120000 / speed, LAST = 60000 / speed; // od kdy je odpočet vidět a kdy upozorní zvukem
export const BACK = 60000 / speed; // kdo se vrátí dřív, tomu čas na tah běžel dál (obnovená stránka)
const SLACK = Math.max(1500, 10000 / speed); // o tolik déle čeká soupeř, aby tah zahraný v poslední vteřině stihl dorazit
const WAKE = Math.max(8000, 20000 / speed);  // po uspání stránky nebo výpadku se nejdřív zjistí, co se mezitím stalo

// mine = jsem na tahu, turn = jak dlouho už tenhle tah trvá, away = jak dlouho je soupeř pryč (0 = je tu),
// awake = jak dlouho je moje stránka bez přerušení vzhůru a připojená (vše v ms). Vrací null, nebo kdo prohrál a proč.
export function verdict({ mine, turn, away, awake }) {
  if (awake < WAKE) return null;
  if (away >= AWAY) return { loser: 'foe', why: 'away' };
  if (!mine && turn >= IDLE + SLACK) return { loser: 'foe', why: 'idle' };
  if (mine && !away && turn >= IDLE) return { loser: 'me', why: 'idle' };
  return null;
}

// Platí rozsudek, který poslal soupeř? n = kolik půltahů viděl. Můj tah, který už nestihl přijít, nerozhoduje; jeho vlastní ano.
export const holds = (n, colors, loser) => Number.isInteger(n) && n >= 2 && n <= colors.length && colors.slice(n).every((c) => c === loser);

export const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
