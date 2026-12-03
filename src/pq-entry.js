import { run, ALGS } from './pq-core.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { ed25519 } from '@noble/curves/ed25519.js';
import { base58 } from '@scure/base';
import WORKER from './pq-worker.out.js';
let w = null, seq = 0; const pend = new Map();
function worker() {
  if (w !== null) return w;
  try {
    w = new Worker(URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' })));
    w.onmessage = (e) => { const p = pend.get(e.data.id); if (!p) return; pend.delete(e.data.id); e.data.ok ? p.res(e.data.r) : p.rej(new Error(e.data.e)); };
    w.onerror = () => { w = false; for (const [id, p] of pend) { pend.delete(id); p.retry(); } };
  } catch (err) { w = false; }
  return w;
}
/** async: runs SLH-DSA in a worker when possible (keeps the page moving), else on the main thread */
function call(op, alg, a) {
  return new Promise((res, rej) => {
    const local = () => { try { res(run(op, alg, a)); } catch (e) { rej(e); } };
    const wk = worker(); if (!wk) return setTimeout(local, 30);
    const id = ++seq; pend.set(id, { res, rej, retry: local }); wk.postMessage({ id, op, alg, a });
  });
}
const rand = (n) => crypto.getRandomValues(new Uint8Array(n));
window.PQLIB = {
  algs: Object.keys(ALGS),
  sizes: Object.fromEntries(Object.entries(ALGS).map(([k, A]) => [k, A.lengths || {}])),
  keygen: (alg) => call('keygen', alg, { seed: rand(ALGS[alg].lengths.seed || 48) }),
  sign: (alg, msg, secretKey) => call('sign', alg, { msg, secretKey }),
  verify: (alg, sig, msg, publicKey) => call('verify', alg, { sig, msg, publicKey }),
  sha256, ed25519, base58, rand,
  hex: (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join(''),
  unhex: (h) => new Uint8Array((h.match(/../g) || []).map((x) => parseInt(x, 16))),
};
