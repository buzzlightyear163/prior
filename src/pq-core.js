import * as S from '@noble/post-quantum/slh-dsa.js';
export const ALGS = {
  'SLH-DSA-SHA2-128s': S.slh_dsa_sha2_128s,
  'SLH-DSA-SHA2-128f': S.slh_dsa_sha2_128f,
  'SLH-DSA-SHA2-192s': S.slh_dsa_sha2_192s,
  'SLH-DSA-SHA2-256s': S.slh_dsa_sha2_256s,
};
export function run(op, alg, a) {
  const A = ALGS[alg]; if (!A) throw new Error('unknown alg ' + alg);
  const t = performance.now(); let out;
  if (op === 'keygen') { const k = A.keygen(a.seed); out = { publicKey: k.publicKey, secretKey: k.secretKey }; }
  else if (op === 'sign') out = { signature: A.sign(a.msg, a.secretKey) };
  else if (op === 'verify') out = { ok: A.verify(a.sig, a.msg, a.publicKey) };
  else throw new Error('unknown op ' + op);
  out.ms = performance.now() - t; return out;
}
