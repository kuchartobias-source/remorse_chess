// Schizma – rádce v pracovním vlákně: nejlepší tah v pozici (Rada) a rozbor celé partie
import * as E from './engine.js?v=67';
import { Mind, loadNet, supported } from './mind-core.js?v=67';
import { review } from './analysis.js?v=67';

let mind = null, running = 0; // running = číslo rozboru, který právě běží
const ready = () => mind || (mind = loadNet(new URL('../model/mind.bin?n=1', import.meta.url).href).then((net) => new Mind(net)).catch((e) => { mind = null; throw e; }));
const breathe = () => new Promise((r) => setTimeout(r, 0)); // mezi pozicemi se přečtou nové zprávy (třeba že rozbor už nikdo nechce)

self.onmessage = async ({ data: { id, type, actions, ms } }) => {
  if (type === 'stop') { running = 0; return; }
  const say = (x) => self.postMessage({ id, ...x });
  try {
    if (!supported()) { say({ ok: false, old: true }); return; }
    if (type === 'review') running = id;
    const M = await ready(), states = [E.initialState()];
    for (const a of actions) states.push(E.applyAction(states[states.length - 1], a).state);
    const think = (i, limit) => { M.history(states.slice(0, i)); return M.think(states[i], limit); };
    if (type === 'best') { say({ ok: true, ...think(actions.length, { ms }) }); return; }
    const alive = () => running === id;
    let told = 0;
    const r = await review(states, actions, async (i, deep) => { await breathe(); return think(i, deep ? { ms: 700, nodes: 400000 } : { ms: 60, nodes: 25000 }); }, {
      alive,
      step: (part, p) => { if (performance.now() - told > 150 || part === 1) { told = performance.now(); say({ part, p }); } },
    });
    say(r ? { ok: true, ...r } : { ok: false, stopped: true });
  } catch (e) {
    say({ ok: false, error: String((e && e.message) || e) });
  }
};
