// Schizma – vyprávění: co se v tahu stalo, česky (partie, záznamy i výuka)
import * as E from './engine.js?v=59';

export const NAME = E.NAMES;
export const PLAYER = { w: 'Bílý', b: 'Černý' };
export const SIDE_GEN = { w: 'bílé', b: 'černé' };
export const ACC = { K: 'Papeže', Q: 'Inkvizitora', R: 'Hranici', B: 'Kardinála', N: 'Misionáře', C: 'Křižáka', P: 'Poutníka' };
export const GEN = { K: 'Papeže', B: 'Kardinála' };
export const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const adj = (c, t) => (t === 'R' ? (c === 'w' ? 'bílá' : 'černá') : (c === 'w' ? 'bílý' : 'černý'));

// Události jednoho tahu → věty (mohou obsahovat <b>); brief = jen to nejdůležitější, kratšími slovy (svitek kampaně)
export function narrate(evs, brief = false) {
  if (brief) return inShort(evs);
  const out = [];
  const mv = evs.find((e) => e.type === 'move');
  const cap = evs.find((e) => e.type === 'capture');
  if (cap) {
    const A = cap1(`${adj(cap.by.c, cap.by.t)} ${NAME[cap.by.t]}`);
    const V = ACC[cap.piece.t];
    const at = E.sqName(cap.sq);
    out.push({
      penance: `${A} zabil ${V} na ${at} a propadá Pokání.`,
      burn: `${A} upálil ${V} na ${at} – v dosahu Hranice, bez Pokání.`,
      execute: `${A} nechal na ${at} popravit ${V} na hranici.`,
      crusade: `${A} pobil ${V} na ${at}. Křižák Pokání nezná.`,
      inquisition: `${A} zajal ${V} na ${at} a zahajuje Inkvizici – musí k Hranici, než bude smět znovu brát.`,
      ambush: `${A} přepadl Inkvizitora na ${at} během Inkvizice – bez Pokání.`,
      ep: `${A} svedl soupeřova Poutníka na ${at} ze správné cesty – Svedení, bez Pokání.`,
    }[cap.kind]);
  } else if (mv && mv.piece.t === 'R') {
    out.push(`${cap1(adj(mv.piece.c, 'R'))} Hranice se přenesla ${E.sqName(mv.from)}–${E.sqName(mv.to)}.`);
  } else if (mv) {
    out.push(`${cap1(adj(mv.piece.c, mv.piece.t))} ${NAME[mv.piece.t]} táhne ${E.sqName(mv.from)}–${E.sqName(mv.to)}.`);
  }
  const crusadeOf = (id) => evs.find((x) => x.type === 'crusade' && x.ids.includes(id));
  const promoted = evs.find((x) => x.type === 'promote');
  const told = [...evs].sort((x, y) => (y.type === 'freed') - (x.type === 'freed')); // nejdřív osvobození, pak zpověď, kterou umožnilo
  for (const e of told) {
    if (e.type === 'promote') out.push(`Spása! Poutník se na ${E.sqName(e.sq)} proměnil v ${crusadeOf(e.id) ? ACC.C : ACC[e.t]}${e.cleansed ? ' a je očištěn od Pokání' : ''}.`);
    if (e.type === 'crusade' && promoted && e.ids.length === 1 && e.ids[0] === promoted.id) continue;
    if (e.type === 'absolve') out.push(`${NAME[e.t]} na ${E.sqName(e.sq)} se vyzpovídal u ${GEN[e.byT]} a získal rozhřešení.`);
    if (e.type === 'popeFall') out.push(`${PLAYER[e.color]} Papež padl!`);
    if (e.type === 'conclave') out.push(`Habemus papam! ${cap1(adj(e.color, 'B'))} Kardinál na ${E.sqName(e.sq)} usedá na papežský stolec.`);
    if (e.type === 'crusade') {
      const lost = e.cause === 'inquisitor' ? 'Inkvizitora' : 'posledního Kardinála';
      out.push(e.ids.length
        ? `${PLAYER[e.color]} přišel o ${lost} – Křížová výprava! Misionáři se natrvalo stávají Křižáky. Deus vult!`
        : `${PLAYER[e.color]} přišel o ${lost} – vyhlašuje Křížovou výpravu. Deus vult!`);
    }
    if (e.type === 'inqDone') {
      out.push(e.raised
        ? `Inkvizice dokončena – zajatec je upálen u ${SIDE_GEN[e.color]} Hranice na ${E.sqName(e.rook)}, její Žár stoupá na ${e.level}. úroveň.`
        : `Inkvizice dokončena u Hranice na ${E.sqName(e.rook)} – její Žár už je na maximu.`);
    }
    if (e.type === 'inqFoiled') out.push(`Inkvizitor padl uprostřed Inkvizice – zajatec je předčasně popraven, Žár se nezvýší.`);
    if (e.type === 'captive') out.push(`<b>Zajetí!</b> ${PLAYER[e.color]} ${NAME[e.t]} na ${E.sqName(e.sq)} je v Zajetí ${e.by.length > 1 ? 'Křižáků' : 'Křižáka'} – nesmí se pohnout ani zpovídat${e.t === 'B' ? ' a nemůže do Konkláve' : ''}.`);
    if (e.type === 'freed') out.push(`${PLAYER[e.color]} ${NAME[e.t] || 'hodnostář'} na ${E.sqName(e.sq)} je opět volný.`);
    if (e.type === 'monitum') out.push(`<b>Ignis!</b> ${PLAYER[e.color]} Papež na ${E.sqName(e.sq)} stojí v dosahu soupeřovy Hranice – hrozí mu poprava.`);
  }
  return out;
}

function inShort(evs) {
  const out = [], of = (t) => evs.filter((e) => e.type === t), name = (e, sq) => `${NAME[e.t]} na ${E.sqName(sq)}`;
  const mv = of('move')[0], cap = of('capture')[0];
  let shriven = null; // zpověď toho, kdo právě zabil, se řekne jedním dechem
  if (cap) {
    const A = cap1(`${adj(cap.by.c, cap.by.t)} ${NAME[cap.by.t]}`), V = ACC[cap.piece.t], at = E.sqName(cap.sq);
    shriven = cap.kind === 'penance' ? of('absolve').find((e) => e.id === cap.by.id) : null;
    out.push({
      penance: shriven ? `${A} zabil ${V} na ${at} a hned se u ${GEN[shriven.byT]} vyzpovídal.` : `${A} zabil ${V} na ${at} a propadá Pokání.`,
      burn: `${A} upálil ${V} na ${at}.`,
      execute: `${A} upálil ${V} na ${at}.`,
      crusade: `${A} pobil ${V} na ${at}.`,
      inquisition: `${A} zajal ${V} na ${at}. Teď musí k Hranici.`,
      ambush: `${A} přepadl Inkvizitora na ${at}, bez Pokání. Zajatec zemřel s ním.`,
      ep: `${A} svedl Poutníka na ${at}, bez Pokání.`,
    }[cap.kind]);
  } else if (mv) {
    out.push(mv.piece.t === 'R' ? `${cap1(adj(mv.piece.c, 'R'))} Hranice skočila na ${E.sqName(mv.to)}.` : `${cap1(adj(mv.piece.c, mv.piece.t))} ${NAME[mv.piece.t]} táhl na ${E.sqName(mv.to)}.`);
  }
  for (const e of of('promote')) out.push(`Spása! Z Poutníka na ${E.sqName(e.sq)} je ${NAME[evs.some((x) => x.type === 'crusade' && x.ids.includes(e.id)) ? 'C' : e.t]}${e.cleansed ? ' bez viny' : ''}.`);
  for (const e of of('freed')) out.push(`${PLAYER[e.color]} ${NAME[e.t] || 'zajatec'} na ${E.sqName(e.sq)} je opět volný.`);
  const heard = of('absolve').filter((e) => e !== shriven);
  if (heard.length === 1) out.push(`${name(heard[0], heard[0].sq)} se vyzpovídal u ${GEN[heard[0].byT]}.`);
  else if (heard.length) out.push(`Vyzpovídali se: ${heard.map((e) => name(e, e.sq)).join(' a ')}.`);
  for (const e of of('popeFall')) out.push(`${PLAYER[e.color]} Papež padl!`);
  for (const e of of('conclave')) out.push(`Habemus papam! ${cap1(adj(e.color, 'B'))} Kardinál na ${E.sqName(e.sq)} usedá na papežský stolec.`);
  for (const e of of('crusade')) out.push(`${PLAYER[e.color]} přišel o ${e.cause === 'inquisitor' ? 'posledního Inkvizitora' : 'posledního Kardinála'}. Křížová výprava!${e.ids.length ? ' Z Misionářů jsou Křižáci.' : ''}`);
  for (const e of of('inqDone')) out.push(e.raised ? `Zajatec shořel a Žár Hranice na ${E.sqName(e.rook)} vzrostl.` : 'Zajatec shořel, Žár už je nejvyšší.');
  const held = of('captive');
  if (held.length) out.push(`<b>Zajetí!</b> ${held.map((e, i) => `${i ? '' : PLAYER[e.color] + ' '}${name(e, e.sq)}`).join(' a ')} se ${held.length > 1 ? 'nesmějí' : 'nesmí'} ani hnout.`);
  for (const e of of('monitum')) out.push(`<b>Ignis!</b> ${PLAYER[e.color]} Papež na ${E.sqName(e.sq)} stojí v dosahu ${e.color === 'b' ? 'tvé' : 'černé'} Hranice.`);
  return out;
}
