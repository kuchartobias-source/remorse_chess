// Schizma – spojení s rádcem (mind-worker.js). Vlákno i síť se načtou, až když o radu nebo rozbor někdo poprvé požádá.
let worker = null, seq = 0;
const wait = new Map();

function open() {
  if (worker) return worker;
  worker = new Worker(new URL('./mind-worker.js?v=68', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    const q = wait.get(data.id);
    if (!q) return;
    if (data.part != null) { if (q.step) q.step(data); return; }
    wait.delete(data.id);
    if (data.ok) q.yes(data); else q.no(Object.assign(new Error(data.error || 'rádce neodpověděl'), { old: !!data.old, stopped: !!data.stopped }));
  };
  worker.onerror = (e) => { // vlákno se nespustilo (starý prohlížeč, výpadek při stahování)
    worker = null;
    for (const q of wait.values()) q.no(new Error((e && e.message) || 'rádce se nespustil'));
    wait.clear();
  };
  return worker;
}

const ask = (msg, step) => new Promise((yes, no) => {
  const id = ++seq;
  wait.set(id, { yes, no, step });
  try { open().postMessage({ ...msg, id }); } catch (e) { wait.delete(id); no(e); }
});

export const best = (actions, ms = 700) => ask({ type: 'best', actions, ms });
export const review = (actions, step) => ask({ type: 'review', actions }, step);
export const stop = () => { if (worker) worker.postMessage({ type: 'stop' }); };
