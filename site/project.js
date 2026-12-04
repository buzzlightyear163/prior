/* project.js — PRIOR: CONFIG, Solana clock, registry reader, wallet, claims and the witness network. Shared by every page. */
/* ---------------- CONFIG: change per project ---------------- */
window.CONFIG = {
  name: 'PRIOR',
  ca: 'D2foxsumKNzDuSPJavf66LmtVXNRnvJDum2VBdYhpump',  // pump.fun mint; empty hides the CA chip and the buy links
  ticker: '$PRIOR',
  x: 'https://x.com/',                      // the project's X account
  launchpad: 'pump.fun',
  supply: 1000000000,
  feeSplit: [['Witness servers and RPC', 50], ['Buyback and burn of $PRIOR', 50]],
  burns: [],                                // [{ sig: '…', amount: 1234567, time: '2026-12-10T12:00:00Z' }]
  claimFee: { sol: 0.002, to: '', fromSlot: 0 },  // fee per claim to the buyback wallet; empty `to` = off (no fee is charged)
  systemProgram: '11111111111111111111111111111111',
  rpc: ['https://solana-rpc.publicnode.com', 'https://api.mainnet-beta.solana.com'],
  registry: 'PRiorRegistry111111111111111111111111111111',
  memoProgram: 'Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo',
  computeBudget: 'ComputeBudget111111111111111111111111111111',
  memoPrefix: 'prior:v1:',
  alg: 'SLH-DSA-SHA2-128s',
  slotMs: 400,              // Solana slot target
  roundSlots: 10,           // one anchor round = 10 Solana slots, about 4 s
  window: 15,               // one term = 15 rounds with the same leader region, about 1 minute
  quorum: 5,
  regions: [['FRA', 'Frankfurt'], ['NYC', 'New York'], ['TYO', 'Tokyo'], ['SGP', 'Singapore'], ['SAO', 'São Paulo']],
  witnesses: [['fra-1', 0], ['fra-2', 0], ['nyc-1', 1], ['nyc-2', 1], ['tyo-1', 2], ['sgp-1', 3], ['sao-1', 4]],
  steps: [
    ['Forge', 'Your browser makes a fresh SLH-DSA key. It never leaves the page.'],
    ['Bind', 'Your wallet and the new key sign the same claim: this wallet, this key, this time.'],
    ['Commit', 'Only a 32-byte hash of the claim goes on chain, in one Memo transaction.'],
    ['Land', 'Solana orders it in a slot. That slot is your timestamp.'],
    ['Witness', 'Witnesses fold every claim of the round into a hash tree and sign the root.'],
    ['Reveal', 'After Q-day you show the key and both signatures. The earliest claim wins.'],
  ],
};
window.QS = new URLSearchParams(location.search);

/* ---------------- base58 (tiny) ---------------- */
window.B58 = (() => {
  const A = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz', M = {};
  for (let i = 0; i < A.length; i++) M[A[i]] = i;
  const enc = (b) => { let z = 0; while (z < b.length && b[z] === 0) z++; const d = []; for (let i = z; i < b.length; i++) { let c = b[i]; for (let j = 0; j < d.length; j++) { c += d[j] << 8; d[j] = c % 58; c = (c / 58) | 0; } while (c) { d.push(c % 58); c = (c / 58) | 0; } } return '1'.repeat(z) + d.reverse().map((x) => A[x]).join(''); };
  const dec = (s) => { let z = 0; while (z < s.length && s[z] === '1') z++; const b = []; for (let i = z; i < s.length; i++) { let c = M[s[i]]; if (c === undefined) throw new Error('bad base58'); for (let j = 0; j < b.length; j++) { c += b[j] * 58; b[j] = c & 255; c >>= 8; } while (c) { b.push(c & 255); c >>= 8; } } return new Uint8Array([...new Array(z).fill(0), ...b.reverse()]); };
  const ok = (s) => { try { return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s) && dec(s).length === 32; } catch (e) { return false; } };
  return { enc, dec, ok };
})();
window.HEX = { enc: (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join(''), dec: (h) => new Uint8Array((String(h).match(/../g) || []).map((x) => parseInt(x, 16))) };

/* ---------------- SOL: the live Solana slot (public RPC, interpolated between polls) ---------------- */
window.SOL = (() => {
  const seed = QS.get('seed');
  let ref = { slot: seed ? 477000000 + 1000 * +seed : 477040000 + Math.floor((Date.now() - Date.UTC(2026, 11, 3, 15, 56)) / 385), t: Date.now() }, live = false, ms = 385, best = 0, fails = 0;
  async function rpc(method, params = []) {
    let err;
    for (let k = 0; k < CONFIG.rpc.length; k++) {
      const i = (best + k) % CONFIG.rpc.length;
      try {
        const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 9000);
        const r = await fetch(CONFIG.rpc[i], { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
        clearTimeout(to);
        const j = await r.json(); if (j.error) throw new Error(j.error.message || 'RPC error');
        best = i; return j.result;
      } catch (e) { err = e; }
    }
    throw err || new Error('RPC unreachable');
  }
  const poll = async () => {
    try { const t0 = performance.now(), s = await rpc('getSlot', [{ commitment: 'confirmed' }]); SOL.rtt = performance.now() - t0; const now = Date.now(); if (live && s > ref.slot) ms = Math.min(600, Math.max(300, .85 * ms + .15 * ((now - ref.t) / (s - ref.slot)))); if (!live || s > ref.slot + Math.floor((now - ref.t) / ms) - 3) ref = { slot: s, t: now }; live = true; fails = 0; }
    catch (e) { fails++; if (fails > 2) live = false; }
  };
  const SOL = { rpc, slot: () => ref.slot + Math.floor((Date.now() - ref.t) / ms), live: () => live, slotMs: () => ms, rtt: 0 };
  if (!seed) { poll(); setInterval(() => !document.hidden && poll(), 5000); }
  return SOL;
})();

/* ---------------- REG: the registry, read from Solana (real) ---------------- */
window.REG = (() => {
  const re = new RegExp(CONFIG.memoPrefix.replace(/[:]/g, ':') + '([0-9a-f]{64})');
  let all = null, loading = null, signers = {};
  try { signers = JSON.parse(localStorage.getItem('prior.signers') || '{}'); } catch (e) {}
  const save = () => { try { localStorage.setItem('prior.signers', JSON.stringify(signers)); } catch (e) {} };
  const parse = (x) => { const m = re.exec(x.memo || ''); return { sig: x.signature, slot: x.slot, time: x.blockTime ? x.blockTime * 1000 : null, err: !!x.err, commit: m ? m[1] : null, noMemo: x.memo == null, signer: signers[x.signature] || null }; };
  /** fallback when an RPC leaves the memo field empty: read the Memo v1 instruction itself */
  async function memoOf(e) {
    const t = await SOL.rpc('getTransaction', [e.sig, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' }]);
    if (!t) return;
    const ix = t.transaction.message.instructions.find((i) => i.programId === CONFIG.memoProgram);
    const text = ix ? (typeof ix.parsed === 'string' ? ix.parsed : '') : '';
    const m = re.exec(text); if (m) e.commit = m[1];
    signers[e.sig] = t.transaction.message.accountKeys[0].pubkey || t.transaction.message.accountKeys[0]; e.signer = signers[e.sig]; save();
  }
  async function page(before, limit = 1000) {
    const opt = { limit, commitment: 'confirmed' }; if (before) opt.before = before;
    return (await SOL.rpc('getSignaturesForAddress', [CONFIG.registry, opt])).map(parse);
  }
  /** every registration, newest first (pages of 1000, up to 20 000) */
  function load(force) {
    if (loading && !force) return loading;
    loading = (async () => {
      const out = []; let before = null;
      for (let p = 0; p < 20; p++) { const b = await page(before); out.push(...b); if (b.length < 1000) break; before = b[b.length - 1].sig; }
      const bare = out.filter((e) => !e.commit && !e.err && e.noMemo).slice(0, 40);
      for (const e of bare) { try { await memoOf(e); } catch (err) {} }
      all = out.filter((e) => e.commit && !e.err);
      REG.junk = out.length - all.length; REG.at = Date.now();
      return all;
    })();
    loading.catch(() => { loading = null; });
    return loading;
  }
  async function tx(sig) {
    const t = await SOL.rpc('getTransaction', [sig, { encoding: 'json', maxSupportedTransactionVersion: 0, commitment: 'confirmed' }]);
    if (!t) return null;
    const keys = t.transaction.message.accountKeys, signer = keys[0];
    signers[sig] = signer; save();
    return { sig, signer, slot: t.slot, time: t.blockTime ? t.blockTime * 1000 : null, fee: t.meta && t.meta.fee, keys, logs: (t.meta && t.meta.logMessages) || [] };
  }
  /** fill .signer for entries (concurrency 3) */
  async function fill(list, onEach) {
    const q = list.filter((e) => !e.signer); let i = 0;
    const work = async () => { while (i < q.length) { const e = q[i++]; try { const t = await tx(e.sig); if (t) e.signer = t.signer; } catch (err) {} onEach && onEach(e); } };
    await Promise.all([work(), work(), work()]);
    return list;
  }
  /** a wallet's claims: oldest first. The first one is the one that counts. */
  async function byWallet(addr, onProgress) {
    const list = await load();
    await fill(list, onProgress);
    return list.filter((e) => e.signer === addr).sort((a, b) => a.slot - b.slot);
  }
  const find = async (commit) => (await load()).filter((e) => e.commit === commit).sort((a, b) => a.slot - b.slot);
  /** genesis number: place in line, oldest valid claim = #1 (slot, then signature) */
  const genesis = (sig) => { if (!all) return null; const asc = [...all].sort((a, b) => a.slot - b.slot || (a.sig < b.sig ? -1 : 1)); const i = asc.findIndex((e) => e.sig === sig); return i < 0 ? null : i + 1; };
  return { load, page, tx, fill, byWallet, find, genesis, list: () => all, junk: 0, at: 0 };
})();

/* ---------------- CLAIM: statement, commitment, file ---------------- */
window.CLAIM = (() => {
  const enc = new TextEncoder();
  const statement = ({ wallet, alg, publicKey, time }) => [
    'PRIOR claim v1',
    `wallet: ${wallet}`,
    `key: ${alg} ${publicKey}`,
    `time: ${new Date(time).toISOString()}`,
    'I bind this wallet to this post-quantum key.',
  ].join('\n');
  const parse = (s) => {
    const m = /^PRIOR claim v1\nwallet: ([1-9A-HJ-NP-Za-km-z]{32,44})\nkey: (SLH-DSA-[A-Za-z0-9-]+) ([0-9a-f]+)\ntime: ([0-9TZ:.\-]+)\nI bind this wallet to this post-quantum key\.$/.exec(s || '');
    return m ? { wallet: m[1], alg: m[2], publicKey: m[3], time: Date.parse(m[4]) } : null;
  };
  const commit = (s) => HEX.enc(PQLIB.sha256(enc.encode(s)));
  const memo = (c) => CONFIG.memoPrefix + c;
  const reveal = ({ wallet, commitment, time }) => ['PRIOR reveal v1', `wallet: ${wallet}`, `commitment: ${commitment}`, `time: ${new Date(time).toISOString()}`].join('\n');
  /** check a claim file. Every step is real: SHA-256, SLH-DSA and ed25519 run here. */
  async function check(c) {
    const out = []; const add = (k, ok, note) => out.push({ k, ok, note });
    const st = parse(c.statement);
    add('Statement', !!st, st ? 'PRIOR claim v1, well formed' : 'Not a PRIOR claim');
    if (!st) return out;
    add('Wallet matches', st.wallet === c.wallet, NN.short(st.wallet, 6, 6));
    const cm = commit(c.statement);
    add('Commitment', cm === c.commitment, `SHA-256 ${cm.slice(0, 16)}…`);
    let pq = false;
    try { const r = await PQLIB.verify(st.alg, HEX.dec(c.pqSignature), enc.encode(c.statement), HEX.dec(st.publicKey)); pq = r.ok; add('Post-quantum signature', pq, `${st.alg} · ${NN.int(HEX.dec(c.pqSignature).length)} bytes · ${r.ms.toFixed(1)} ms`); }
    catch (e) { add('Post-quantum signature', false, e.message); }
    if (c.walletSignature) {
      let ok = false; try { ok = PQLIB.ed25519.verify(B58.dec(c.walletSignature), enc.encode(c.statement), B58.dec(st.wallet)); } catch (e) {}
      add('Wallet signature', ok, ok ? 'ed25519, valid today' : 'ed25519 signature does not match');
    } else add('Wallet signature', false, 'Missing');
    if (c.secretKey) {
      let ok = false; try { const sk = HEX.dec(c.secretKey); ok = HEX.enc(sk.slice(sk.length / 2)) === st.publicKey; } catch (e) {}
      add('Secret key', ok, ok ? 'Present and matches the public key. Keep this file offline.' : 'Does not match the public key');
    }
    return out;
  }
  function file(c, withSecret) {
    const o = { prior: 'claim-v1', wallet: c.wallet, alg: c.alg, publicKey: c.publicKey, statement: c.statement, commitment: c.commitment, memo: memo(c.commitment), registry: CONFIG.registry, walletSignature: c.walletSignature || null, pqSignature: c.pqSignature, tx: c.tx || null, slot: c.slot || null, demo: !!c.demo };
    if (withSecret) o.secretKey = c.secretKey;
    return JSON.stringify(o, null, 2);
  }
  return { statement, parse, commit, memo, reveal, check, file };
})();

/* ---------------- WALLET: Wallet Standard (Phantom, Solflare, Backpack …), no libraries ---------------- */
window.WALLET = (() => {
  const list = [], subs = [];
  const api = { register: (...ws) => { ws.forEach((w) => { if (!list.includes(w) && w.features && w.features['standard:connect'] && (w.chains || []).some((c) => c.startsWith('solana:'))) list.push(w); }); subs.forEach((f) => f(list)); return () => {}; } };
  addEventListener('wallet-standard:register-wallet', (e) => { try { e.detail(api); } catch (err) {} });
  try { dispatchEvent(new CustomEvent('wallet-standard:app-ready', { detail: api })); } catch (e) {}
  let wallet = null, account = null;
  async function connect(w) {
    const r = await w.features['standard:connect'].connect();
    wallet = w; account = (r && r.accounts && r.accounts[0]) || w.accounts[0];
    if (!account) throw new Error('No account');
    return account.address;
  }
  async function signMessage(bytes) {
    const f = wallet.features['solana:signMessage']; if (!f) throw new Error('This wallet cannot sign messages');
    const [r] = await f.signMessage({ account, message: bytes }); return r.signature;
  }
  const cu16 = (n) => { const o = []; for (;;) { let b = n & 0x7f; n >>= 7; if (!n) { o.push(b); return o; } o.push(b | 0x80); } };
  const le = (n, bytes) => { const o = []; let v = BigInt(n); for (let i = 0; i < bytes; i++) { o.push(Number(v & 255n)); v >>= 8n; } return o; };
  /** legacy transaction: compute budget (limit + small priority price), optional claim fee to the buyback wallet,
      and Memo v1 with the registry as a read-only account */
  function memoTx(payer, blockhash, text, feeTo = UI.feeOn() ? CONFIG.claimFee.to : '', feeLamports = Math.round(CONFIG.claimFee.sol * 1e9)) {
    const fee = !!feeTo;
    const keys = [payer, ...(fee ? [B58.dec(feeTo)] : []), B58.dec(CONFIG.registry), B58.dec(CONFIG.computeBudget), B58.dec(CONFIG.memoProgram), ...(fee ? [B58.dec(CONFIG.systemProgram)] : [])];
    const o = fee ? 1 : 0, REGI = 1 + o, CB = 2 + o, MEMO = 3 + o, SYS = 4 + o;
    const data = new TextEncoder().encode(text);
    const ix = [
      [CB, [], [2, ...le(fee ? 4500 : 4000, 4)]],  // SetComputeUnitLimit; a claim uses about 935, the transfer about 150
      [CB, [], [3, ...le(100000, 8)]],              // SetComputeUnitPrice(100 000 µlamports) ≈ 400 lamports
      ...(fee ? [[SYS, [0, 1], [2, 0, 0, 0, ...le(feeLamports, 8)]]] : []),  // System transfer: claim fee to the buyback wallet
      [MEMO, [REGI], [...data]],                    // Memo v1, registry read-only
    ];
    const msg = [1, 0, fee ? 4 : 3, ...cu16(keys.length), ...keys.flatMap((k) => [...k]), ...B58.dec(blockhash)];
    msg.push(...cu16(ix.length));
    for (const [pi, a, d] of ix) msg.push(pi, ...cu16(a.length), ...a, ...cu16(d.length), ...d);
    return new Uint8Array([...cu16(1), ...new Array(64).fill(0), ...msg]);
  }
  async function sendMemo(text) {
    const { value } = await SOL.rpc('getLatestBlockhash', [{ commitment: 'confirmed' }]);
    const tx = memoTx(account.publicKey, value.blockhash, text);
    const ss = wallet.features['solana:signAndSendTransaction'];
    if (ss) { const [r] = await ss.signAndSendTransaction({ account, chain: 'solana:mainnet', transaction: tx }); return B58.enc(r.signature); }
    const st = wallet.features['solana:signTransaction']; if (!st) throw new Error('This wallet cannot sign transactions');
    const [r] = await st.signTransaction({ account, chain: 'solana:mainnet', transaction: tx });
    const b64 = btoa(String.fromCharCode(...r.signedTransaction));
    return await SOL.rpc('sendTransaction', [b64, { encoding: 'base64', skipPreflight: false, preflightCommitment: 'confirmed' }]);
  }
  /** wait for confirmation: resolves { slot, ms } */
  async function confirm(sig, t0, timeout = 90000) {
    while (performance.now() - t0 < timeout) {
      try { const r = await SOL.rpc('getSignatureStatuses', [[sig], { searchTransactionHistory: false }]); const s = r.value[0]; if (s) { if (s.err) throw new Error('Transaction failed on chain'); if (s.confirmationStatus === 'confirmed' || s.confirmationStatus === 'finalized') return { slot: s.slot, ms: performance.now() - t0 }; } }
      catch (e) { if (/failed/.test(e.message)) throw e; }
      await new Promise((r) => setTimeout(r, 700));
    }
    throw new Error('Not confirmed yet. It may still land: check the registry in a minute.');
  }
  return { list: () => list, on: (f) => subs.push(f), connect, signMessage, sendMemo, confirm, memoTx, address: () => account && account.address, name: () => wallet && wallet.name };
})();

/* ---------------- NET: the witness network (emulated, event-driven) ----------------
   Every round (10 Solana slots) each witness waits for the round's last slot to confirm, reads the
   registry, folds the round's claims into a hash tree, signs the root with SLH-DSA and sends it to the
   round's leader. The anchor is final when the leader holds QUORUM signatures and its anchor memo lands.
   One-way delays between regions are real-world measurements; everything runs in this page. */
window.NET = (() => {
  const C = CONFIG, R = C.roundSlots, N = C.regions.length, Q = C.quorum;
  //            FRA  NYC  TYO  SGP  SAO   (one-way ms)
  const LAT = [[1, 40, 113, 79, 101], [40, 1, 82, 118, 59], [113, 82, 1, 35, 128], [79, 118, 35, 1, 162], [101, 59, 128, 162, 1]];
  const W = C.witnesses.map(([name, region], i) => ({ i, name, region, code: C.regions[region][0] }));
  const rnd = (n) => { let t = (n * 0x9e3779b1) >>> 0; return () => { t = (t + 0x6d2b79f5) >>> 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; };
  const seedOff = +(QS.get('seed') || 0) * 7919;
  let faults = []; const cache = new Map();
  const active = (r) => faults.filter((f) => r >= f.from && (f.to === undefined || r < f.to));
  const now = () => Math.floor(SOL.slot() / R);
  /** leader region: terms of C.window rounds, order shuffled per cycle of N terms */
  const regionOf = (r) => { const term = Math.floor(r / C.window), cyc = Math.floor(term / N), g = rnd(cyc * 31 + 7 + seedOff), ord = [...Array(N).keys()]; for (let i = N - 1; i > 0; i--) { const j = Math.floor(g() * (i + 1)); [ord[i], ord[j]] = [ord[j], ord[i]]; } return ord[term % N]; };
  /** tiny binary heap: the simulation clock */
  function Heap() { const a = []; return { push(e) { a.push(e); let i = a.length - 1; while (i) { const p = (i - 1) >> 1; if (a[p].t <= a[i].t) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }, pop() { const top = a[0], last = a.pop(); if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l].t < a[m].t) m = l; if (r < a.length && a[r].t < a[m].t) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return top; }, get size() { return a.length; } }; }
  function sim(r) {
    const g = rnd((Math.imul(r, 2654435761) ^ Math.imul(r >>> 16, 40503)) + 97 + seedOff), F = active(r);
    const down = (w) => F.some((f) => f.type === 'crash' && f.target === w.i);
    const cut = (a, b) => F.some((f) => f.type === 'partition' && ((W[a].region === f.target) !== (W[b].region === f.target)));
    const slow = (w) => F.filter((f) => f.type === 'slow' && f.target === w.region).length * 420;
    const rpcLag = F.some((f) => f.type === 'rpc') ? 650 : 0;
    const lead = regionOf(r);
    const leaders = [...Array(N).keys()].map((k) => (lead + k) % N).flatMap((rg) => W.filter((w) => w.region === rg));
    let leader = leaders[0], fallback = false, tried = [leader];
    const solLeader = Math.floor(g() * N);           // where the round's last Solana block was produced
    const rows = W.map((w) => ({ w: w.i, name: w.name, code: w.code, down: down(w), seen: 0, gathered: 0, signed: 0, arrive: Infinity, late: false }));
    const H = Heap(), at = new Array(W.length).fill(Infinity);
    rows.forEach((row, i) => { if (!row.down) H.push({ t: 360 + 160 * g() + 1.4 * LAT[solLeader][W[i].region] + .4 * slow(W[i]), k: 'seen', i }); });
    const TIMEOUT = 1500; let quorum = Infinity, got = [], events = 0;
    const deliver = (i, t, to) => { if (cut(i, to.i)) return; H.push({ t: t + LAT[W[i].region][to.region] * (1 + .12 * g()) + slow(W[i]), k: 'arrive', i, to: to.i }); };
    let timeoutArmed = !!leader;
    if (leader) H.push({ t: TIMEOUT, k: 'timeout' });
    while (H.size && events++ < 400) {
      const e = H.pop();
      if (e.k === 'seen') { rows[e.i].seen = e.t; H.push({ t: e.t + 28 + 55 * g() + rpcLag + .3 * slow(W[e.i]), k: 'gathered', i: e.i }); }
      else if (e.k === 'gathered') { rows[e.i].gathered = e.t; H.push({ t: e.t + .6 + .5 * g() + 168 + 46 * g() + .4 * slow(W[e.i]), k: 'signed', i: e.i }); }
      else if (e.k === 'signed') { rows[e.i].signed = e.t; at[e.i] = e.t; if (leader) deliver(e.i, e.t, leader); }
      else if (e.k === 'arrive') {
        if (!leader || e.to !== leader.i || down(leader)) continue;
        if (rows[e.i].arrive === Infinity) { rows[e.i].arrive = e.t; got.push(e.i); }
        if (got.length === Q && quorum === Infinity) quorum = e.t;
      } else if (e.k === 'timeout') {
        if (quorum !== Infinity) continue;
        const next = leaders.find((w) => !tried.includes(w) && !down(w) && W.filter((x) => !down(x) && !cut(x.i, w.i)).length >= Q);
        if (!next) continue;
        leader = next; tried.push(next); fallback = true; got = []; rows.forEach((row) => (row.arrive = Infinity));
        rows.forEach((row, i) => { if (at[i] < Infinity) deliver(i, Math.max(at[i], e.t), leader); });
        H.push({ t: e.t + TIMEOUT, k: 'timeout' });
      }
    }
    rows.forEach((row) => { row.late = row.arrive > quorum && row.arrive < Infinity; });
    const posted = quorum + 22 + 18 * g(), anchored = quorum === Infinity ? Infinity : posted + 380 + 420 * g();
    return { round: r, slot: r, region: lead, leader: leader ? leader.i : -1, leaderCode: leader ? leader.code : '—', fallback, rows, quorum, posted, anchored, solLeader, firstSlot: r * R, lastSlot: r * R + R - 1, faults: F.map((f) => f.type) };
  }
  const rec = (r) => { let v = cache.get(r); if (!v) { v = sim(r); cache.set(r, v); if (cache.size > 2400) cache.delete(cache.keys().next().value); } return v; };
  /** 1 = open (collecting), falls to 0 as the round is anchored and ages */
  const heatOf = (r, cur) => { if (r >= cur) return 1; const age = cur - r; if (age === 1) { const x = rec(r), el = (SOL.slot() % R) * SOL.slotMs(); return el < x.anchored ? .72 : .4; } return Math.max(0, .34 - .03 * age); };
  const pct = (a, p) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; };
  function stats(n = 600) {
    const cur = now(), xs = Array.from({ length: n }, (_, k) => rec(cur - 2 - k));
    return { n, anchorP50: pct(xs.map((x) => x.anchored), .5), anchorP90: pct(xs.map((x) => x.anchored), .9), quorumP50: pct(xs.map((x) => x.quorum), .5), quorumP90: pct(xs.map((x) => x.quorum), .9), signP50: pct(xs.flatMap((x) => x.rows.filter((r) => r.signed).map((r) => r.signed - r.gathered)), .5), fallbacks: xs.filter((x) => x.fallback).length, missed: xs.filter((x) => !Number.isFinite(x.anchored)).length, perMin: 60000 / (R * SOL.slotMs()) };
  }
  function nodes(n = 600) {
    const cur = now(), xs = Array.from({ length: n }, (_, k) => rec(cur - 2 - k)), F = active(cur);
    return W.map((w) => {
      const mine = xs.map((x) => x.rows[w.i]), inQ = mine.filter((m) => Number.isFinite(m.arrive) && !m.late).length;
      const status = F.some((f) => f.type === 'crash' && f.target === w.i) ? 'down' : F.some((f) => f.type === 'partition' && f.target === w.region) ? 'cut off' : F.some((f) => f.type === 'slow' && f.target === w.region) ? 'slow' : 'ok';
      return { ...w, city: C.regions[w.region][1], weight: 1, status, inQuorum: inQ, late: mine.filter((m) => m.late).length, signP50: pct(mine.filter((m) => m.signed).map((m) => m.signed - m.gathered), .5), arriveP50: pct(mine.map((m) => m.arrive), .5), last: mine[0] };
    });
  }
  function fault(type, target) { const r = now(); faults.push({ type, target, from: r }); for (const k of [...cache.keys()]) if (k >= r) cache.delete(k); }
  function heal() { const r = now(); faults.forEach((f) => { if (f.to === undefined) f.to = r; }); for (const k of [...cache.keys()]) if (k >= r) cache.delete(k); }
  return { now, rec, regionOf, heatOf, stats, nodes, fault, heal, faults: () => faults.filter((f) => f.to === undefined), W, LAT, R };
})();

/* ---------------- shared page bits ---------------- */
window.UI = {
  feeOn: () => !!(CONFIG.claimFee && CONFIG.claimFee.to && B58.ok(CONFIG.claimFee.to) && CONFIG.claimFee.sol > 0),
  /** what a claim costs, in words */
  cost(short) { const net = 0.0000054; if (!UI.feeOn()) return 'about 0.0000054 SOL'; const f = CONFIG.claimFee.sol; return short ? `about ${NN.num(f + net, 4)} SOL` : `${f} SOL to the buyback plus about 0.0000054 SOL network fee`; },
  buy: () => (CONFIG.ca ? `https://pump.fun/coin/${CONFIG.ca}` : ''),
  ago(ms) { const s = Math.max(0, (Date.now() - ms) / 1000); return s < 60 ? `${Math.floor(s)} s ago` : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : `${Math.floor(s / 86400)} d ago`; },
  utc: (ms) => new Date(ms).toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
  esc: (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
  solscan: (sig) => `https://solscan.io/tx/${sig}`,
  account: (a) => `https://solscan.io/account/${a}`,
  /** the rail's live box: real Solana slot */
  live() { const el = document.getElementById('live'); if (!el) return; const tick = () => { el.dataset.status = SOL.live() ? 'live' : 'connecting'; document.getElementById('liveSlot').textContent = NN.int(SOL.slot()); }; tick(); setInterval(tick, 200); },
  ca() { const ca = document.getElementById('ca'); if (!ca || !CONFIG.ca) return; ca.hidden = false; ca.querySelector('.mint').textContent = NN.short(CONFIG.ca, 6, 6); ca.querySelector('.copy').dataset.copy = CONFIG.ca; },
  download(name, text, type = 'application/json') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); },
};
/** wire a page: engine, live box, CA chip, X links */
/** fill fee-dependent text anywhere: [data-cost], [data-cost-short], [data-fee-to], [data-fee-sol]; show [data-fee-on], hide [data-fee-off] when a claim fee is set */
UI.fees = function () {
  const on = UI.feeOn(), q = (s) => document.querySelectorAll(s);
  q('[data-cost]').forEach((e) => (e.textContent = UI.cost()));
  q('[data-cost-short]').forEach((e) => (e.textContent = UI.cost(true)));
  q('[data-fee-sol]').forEach((e) => (e.textContent = String(CONFIG.claimFee.sol)));
  q('[data-fee-to]').forEach((e) => { e.textContent = on ? NN.short(CONFIG.claimFee.to, 6, 6) : ''; if (e.tagName === 'A' && on) e.href = UI.account(CONFIG.claimFee.to); });
  q('[data-fee-on]').forEach((e) => (e.hidden = !on));
  q('[data-fee-off]').forEach((e) => (e.hidden = on));
  q('[data-buy]').forEach((e) => { if (UI.buy()) { e.href = UI.buy(); e.hidden = false; } else e.hidden = true; });
  q('[data-nobuy]').forEach((e) => (e.hidden = !!UI.buy()));
};
UI.boot = function () {
  NN.boot(); UI.live(); UI.ca(); UI.fees();
  if (CONFIG.x && CONFIG.x !== 'https://x.com/') document.querySelectorAll('.x-link').forEach((a) => (a.href = CONFIG.x));
};

/** Merkle root of a round's claims (real SHA-256, needs pq.js): leaf = H(0x00‖c), node = H(0x01‖l‖r), odd node moves up */
UI.root = function (commits) {
  const H = PQLIB.sha256, cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; a.forEach((x) => { o.set(x, i); i += x.length; }); return o; };
  if (!commits.length) return HEX.enc(H(new TextEncoder().encode('PRIOR empty round')));
  let lv = commits.map((c) => H(cat(new Uint8Array([0]), HEX.dec(c))));
  while (lv.length > 1) { const nx = []; for (let i = 0; i < lv.length; i += 2) nx.push(i + 1 < lv.length ? H(cat(new Uint8Array([1]), lv[i], lv[i + 1])) : lv[i]); lv = nx; }
  return HEX.enc(lv[0]);
};
/** docs pages: table of contents from h2, scroll spy, Ctrl K search over headings */
UI.docs = function () {
  const art = document.querySelector('article.prose'), toc = document.querySelector('.toc'); if (!art) return;
  const hs = [...art.querySelectorAll('h2[id]')];
  if (toc) toc.innerHTML = '<p>On this page</p>' + hs.map((h) => `<a href="#${h.id}">${h.textContent}</a>`).join('');
  const spy = () => { let cur = hs[0]; hs.forEach((h) => { if (h.getBoundingClientRect().top < 140) cur = h; }); if (toc) toc.querySelectorAll('a').forEach((a) => (a.getAttribute('href') === '#' + (cur && cur.id) ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'))); };
  addEventListener('scroll', spy, { passive: true }); spy();
  const inp = document.querySelector('.search input');
  if (inp) {
    addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); inp.focus(); } });
    inp.addEventListener('keydown', (e) => { if (e.key !== 'Enter') return; const q = inp.value.trim().toLowerCase(); const h = [...art.querySelectorAll('h2,h3')].find((x) => x.textContent.toLowerCase().includes(q)) || [...art.querySelectorAll('p,li,td')].find((x) => x.textContent.toLowerCase().includes(q)); if (h) { h.scrollIntoView({ behavior: 'smooth', block: 'center' }); h.animate([{ background: 'color-mix(in srgb, var(--accent) 22%, transparent)' }, { background: 'transparent' }], 1600); } });
  }
};
/** 1200×630 share card drawn with the glow engine. Resolves a canvas. */
UI.MARK = ['M1.5 2.5h5.2v6.2H3.6zM8.1 2.5h5.2v6.2H8.1zM14.7 2.5h5.2v6.2h-5.2zM21.3 2.5h5.2l-2.1 6.2h-3.1z', 'M4.4 10.6h8.9v6.4H6.6zM14.7 10.6h8.9L21.4 17h-6.7z', 'M7.3 18.9h13.4l-2.6 7.6h-8.2z'];
UI.card = async function ({ title, line2, line3, foot, right }) {
  try { await document.fonts.ready; } catch (e) {}
  const W = 1200, H = 630, host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-20000px;top:0;width:1200px;height:630px;pointer-events:none';
  const gc = document.createElement('canvas'); gc.style.cssText = 'width:1200px;height:630px;display:block'; host.appendChild(gc); document.body.appendChild(host);
  const w = 320, h = 168, f = NN.field(gc, w, h, NN.theme().heat), g = f.g;
  f.begin();
  const rim = () => g.arc(w * .6, h * 2.6, h * 2.08, Math.PI * 1.08, Math.PI * 1.92);
  [[.08, 60], [.14, 26], [.26, 9], [.7, 2.2]].forEach(([a, lw]) => { g.globalAlpha = a; g.lineWidth = lw; g.beginPath(); rim(); g.stroke(); });
  g.save(); g.translate(214, 14); g.scale(3.3, 3.3);
  [.34, .6, .95].forEach((a, i) => { g.globalAlpha = a; g.fill(new Path2D(UI.MARK[i])); });
  g.restore(); g.globalAlpha = 1;
  f.present(4.2, 1.05, .025, 11, .7);
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const c = out.getContext('2d');
  c.drawImage(gc, 0, 0, W, H); host.remove();
  const sh = c.createLinearGradient(0, 0, 820, 0); sh.addColorStop(0, 'rgba(4,6,11,.88)'); sh.addColorStop(.75, 'rgba(4,6,11,.45)'); sh.addColorStop(1, 'rgba(4,6,11,0)');
  c.fillStyle = sh; c.fillRect(0, 0, W, H);
  c.fillStyle = '#ecf1f8'; c.save(); c.translate(80, 66); c.scale(1.65, 1.65); [.5, .75, 1].forEach((a, i) => { c.globalAlpha = a; c.fill(new Path2D(UI.MARK[i])); }); c.restore(); c.globalAlpha = 1;
  c.font = '800 30px Manrope, sans-serif'; c.textBaseline = 'middle'; c.fillText('PRIOR', 140, 90);
  c.textBaseline = 'alphabetic';
  c.font = '700 86px Manrope, sans-serif'; c.fillText(title, 76, 300);
  c.font = '500 40px "Geist Mono", monospace'; c.fillStyle = '#ecf1f8'; c.fillText(line2, 80, 372);
  c.font = '500 24px Manrope, sans-serif'; c.fillStyle = 'rgba(236,241,248,.72)'; c.fillText(line3, 80, 420);
  c.font = '500 20px Manrope, sans-serif'; c.fillStyle = 'rgba(236,241,248,.66)'; c.fillText(foot, 80, 566);
  c.textAlign = 'right'; c.fillText(right || '', 1120, 566);
  return out;
};
CONFIG.domain = '';                          // e.g. 'prior.fun' once the domain is live; empty uses the page's host
UI.host = () => CONFIG.domain || (location.host && !/^(localhost|127\.)/.test(location.host) ? location.host : 'PRIOR');
