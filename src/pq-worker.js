import { run } from './pq-core.js';
self.onmessage = (e) => { const { id, op, alg, a } = e.data; try { self.postMessage({ id, ok: true, r: run(op, alg, a) }); } catch (err) { self.postMessage({ id, ok: false, e: String(err && err.message || err) }); } };
