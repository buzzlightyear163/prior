#!/usr/bin/env node
// PRIOR claim verifier. Checks a claim file offline, then (with --chain) finds its slot on Solana.
//   npm i @noble/post-quantum @noble/hashes @noble/curves @scure/base
//   node verify.mjs prior-xxxx.json [--chain] [--rpc https://solana-rpc.publicnode.com]
import { readFileSync } from 'node:fs';
import * as SLH from '@noble/post-quantum/slh-dsa.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { ed25519 } from '@noble/curves/ed25519.js';
import { base58 } from '@scure/base';

const REGISTRY = 'PRiorRegistry111111111111111111111111111111';
const ALGS = { 'SLH-DSA-SHA2-128s': SLH.slh_dsa_sha2_128s, 'SLH-DSA-SHA2-128f': SLH.slh_dsa_sha2_128f, 'SLH-DSA-SHA2-192s': SLH.slh_dsa_sha2_192s, 'SLH-DSA-SHA2-256s': SLH.slh_dsa_sha2_256s };
const args = process.argv.slice(2), file = args.find((a) => !a.startsWith('--'));
const rpc = args.includes('--rpc') ? args[args.indexOf('--rpc') + 1] : 'https://solana-rpc.publicnode.com';
if (!file) { console.log('usage: node verify.mjs <claim.json> [--chain] [--rpc <url>]'); process.exit(2); }
const hex = (b) => Buffer.from(b).toString('hex'), unhex = (h) => new Uint8Array(Buffer.from(h, 'hex')), te = new TextEncoder();
const c = JSON.parse(readFileSync(file, 'utf8'));
const m = /^PRIOR claim v1\nwallet: ([1-9A-HJ-NP-Za-km-z]{32,44})\nkey: (SLH-DSA-[A-Za-z0-9-]+) ([0-9a-f]+)\ntime: ([0-9TZ:.\-]+)\nI bind this wallet to this post-quantum key\.$/.exec(c.statement || '');
let ok = true; const out = (name, pass, note = '') => { ok &&= pass; console.log(`${pass ? 'PASS' : 'FAIL'}  ${name.padEnd(26)} ${note}`); };
out('statement', !!m, m ? 'PRIOR claim v1' : 'not a PRIOR claim');
if (!m) process.exit(1);
const [, wallet, alg, pk] = m, msg = te.encode(c.statement);
out('wallet matches', wallet === c.wallet, wallet);
const commit = hex(sha256(msg)); out('commitment', commit === c.commitment, commit);
const A = ALGS[alg]; out('post-quantum signature', !!A && A.verify(unhex(c.pqSignature), msg, unhex(pk)), alg);
let ed = false; try { ed = ed25519.verify(base58.decode(c.walletSignature), msg, base58.decode(wallet)); } catch {}
out('wallet signature', ed, 'ed25519');
if (args.includes('--chain')) {
  const call = async (method, params) => (await (await fetch(rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json()).result;
  let before, hits = [];
  for (let p = 0; p < 20; p++) {
    const page = await call('getSignaturesForAddress', [REGISTRY, { limit: 1000, before }]);
    hits.push(...page.filter((x) => !x.err && (x.memo || '').includes('prior:v1:' + commit)));
    if (page.length < 1000) break; before = page[page.length - 1].signature;
  }
  if (!hits.length) out('on chain', false, 'commitment not in the registry');
  else {
    const h = hits.sort((a, b) => a.slot - b.slot)[0], t = await call('getTransaction', [h.signature, { encoding: 'json', maxSupportedTransactionVersion: 0 }]);
    const signer = t.transaction.message.accountKeys[0];
    out('on chain', signer === wallet, `slot ${h.slot} · ${h.signature}`);
  }
}
console.log(ok ? '\nValid.' : '\nNot valid.'); process.exit(ok ? 0 : 1);
