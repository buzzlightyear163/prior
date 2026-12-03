# PRIOR ($PRIOR)

**Ownership that outlives the curve.**
The first public network on Solana where wallets register a hash-based post-quantum key (NIST FIPS 205, SLH-DSA). If ed25519 ever breaks, the earliest claim wins.

Built with the premium-tech skill (nattnät kit), heavy mode.

| | |
|---|---|
| Theme | `cobalt` (new: cobalt, steel and ice-white rim, no violet) |
| Fonts | Manrope + Geist Mono |
| Mark | Hash tree 4 → 2 → 1 as a shield (`site/_mark.html`) |
| Hosting | Vercel, Framework **Other**, Root Directory **site**, no build command |

## Pages
`index` start (hero with live claim count, why-now news band, genesis numbers, forge-a-key, $PRIOR band) · `app` registry explorer (claims, anchors, wallet lookup, claim and round detail via `#hash`) · `register` the product · `verify` claim file checker + reveal · `lab` Q-day scenario, witness faults, key bench · `witnesses` · `status` · `docs` · `whitepaper` · `token` · `run` (+ `verify.mjs`, offline Node verifier)

## What is real
- SLH-DSA keygen, signing and verifying in the browser (`site/pq.js`, @noble/post-quantum, in a Web Worker).
- SHA-256 commitment, ed25519 checks, Merkle roots of each round.
- Registration: one Solana mainnet transaction (Memo v1 + compute budget), memo `prior:v1:<sha256>`, with the registry `PRiorRegistry111111111111111111111111111111` as a read-only account. Wallets via Wallet Standard (Phantom, Solflare, Backpack), no libraries.
- The registry is read live with `getSignaturesForAddress` from public RPC.
- Live Solana slot in the rail.

## What is emulated
- The witness network (7 witnesses, 5 regions, quorum 5, leader rotation, fallback). Runs in the page with real inter-region delays. Said in the footer on every page.

## Fill in at launch (`site/project.js`, CONFIG)
- `ca`: the contract address (shows the CA chip and the token page).
- `x`: the project's X link.
- `domain`: e.g. `prior.fun`, used on the share card.
- `feeSplit` and `burns` on the token page.
- `claimFee.to`: the buyback wallet. Empty = no claim fee. Set it and every claim also sends `claimFee.sol` (0.002) SOL there; the site, docs and token page switch their text by themselves. Set `claimFee.fromSlot` to the slot you turned it on.

## Build
```
npm install
node src/build-pq.mjs        # only if the crypto bundle changes
python3 src/gen_docs.py      # docs, whitepaper, token, run
python3 build.py site        # writes site/*.html with CSS and JS inlined
```
QA: `python3 qa.py site index.html qa/d 1440 900 "top" --mock` (the mock answers Solana RPC with fake data, QA only).
Graphics: `python3 render.py cfg.json out` → pfp, banner, og, launch, fav (copies in `brand/`).
