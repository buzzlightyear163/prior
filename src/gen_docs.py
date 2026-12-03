# Writes site/docs.src.html, whitepaper.src.html, token.src.html, run.src.html from the content below.
import re, pathlib
SITE = pathlib.Path(__file__).resolve().parent.parent / "site"
TABS = [("docs", "docs.html", "Docs"), ("whitepaper", "whitepaper.html", "Whitepaper"), ("token", "token.html", "Token"), ("run", "run.html", "Run it yourself"), ("status", "status.html", "Status")]
def page(key, head, eyebrow, title, lede, body, script=""):
    tabs = "".join(f'<a href="{h}"{" aria-current=\"page\"" if k == key else ""}>{t}</a>' for k, h, t in TABS)
    secs = re.findall(r'<h2 id="([^"]+)">(.*?)</h2>', body)
    nav = "<p>On this page</p>" + "".join(f'<a href="#{i}">{re.sub("<.*?>", "", t)}</a>' for i, t in secs)
    nav += "<p>More</p>" + "".join(f'<a href="{h}"{" aria-current=\"page\"" if k == key else ""}>{t}</a>' for k, h, t in TABS if k != key)
    rail = key if key in ("docs",) else "docs"
    html = f"""<!-- @head {head} -->
<!-- @rail {rail} -->

<main id="main">
  <div class="tabs">
    <div class="wrap">
      <nav aria-label="Reading">{tabs}</nav>
      <div class="end"><label class="search"><svg width="15" height="15" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="8" cy="8" r="5.25"/><path d="m12 12 3.5 3.5"/></svg><input placeholder="Search this page" aria-label="Search this page"><span class="mono faint">Ctrl K</span></label></div>
    </div>
  </div>
  <div class="wrap doc">
    <nav class="doc-nav" aria-label="Sections">{nav}</nav>
    <article class="prose">
      <p class="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      <p class="lede">{lede}</p>
{body}
    </article>
    <nav class="toc" aria-label="On this page"></nav>
  </div>
</main>

<!-- @foot -->

<script src="nattnat.js"></script>
<script src="project.js"></script>
<script>
UI.boot(); UI.docs();
const $ = (s) => document.querySelector(s), C = CONFIG;
document.querySelectorAll('[data-registry]').forEach((e) => (e.textContent = C.registry));
{script}
</script>
</body>
</html>
"""
    (SITE / f"{key}.src.html").write_text(html)
    print(key, len(html))

def code(id_, text, tabs=None):
    if tabs:
        heads = "".join(f'<button role="tab" aria-selected="{"true" if i == 0 else "false"}">{t}</button>' for i, (t, _) in enumerate(tabs))
        pres = "".join(f'<pre{" hidden" if i else ""} id="{id_}{i}">{c}</pre>' for i, (_, c) in enumerate(tabs))
        return f'<div class="codeblock" data-tabs><header><div role="tablist">{heads}</div><button class="copy" data-copy-from="#{id_}0">Copy</button></header>{pres}</div>'
    return f'<div class="codeblock"><header><span>{id_}</span><button class="copy" data-copy-from="#c-{id_}">Copy</button></header><pre id="c-{id_}">{text}</pre></div>'

REG = '<span data-registry>PRiorRegistry111111111111111111111111111111</span>'

# ---------------- DOCS ----------------
page("docs", "Docs · PRIOR | How PRIOR works: register a hash-based post-quantum key for your Solana wallet, what goes on chain, what you keep and which claim counts.",
"Docs", "How PRIOR works",
"PRIOR binds your Solana wallet to a hash-based post-quantum key and puts a 32-byte commitment to that binding on chain. If ed25519 ever breaks, the slot of your commitment shows the wallet was yours first.",
f"""
      <h2 id="overview">Overview</h2>
      <p>Every Solana wallet is an ed25519 key. A large enough quantum computer running Shor's algorithm could compute the secret key from the public key, and then sign anything as that wallet. Nobody knows when that day comes. What can be fixed today is <strong>who held the wallet before it came</strong>.</p>
      <p>PRIOR does that in one transaction. Your browser makes a fresh SLH-DSA key (NIST FIPS 205, hash-based). Your wallet and the new key sign the same short statement. The SHA-256 of the statement goes on chain in a Memo. You keep the key and the statement in a claim file.</p>
      <div class="callout">PRIOR records who claimed a wallet first. It does not move, lock or protect funds by itself. Whether an app or Solana itself honors a claim after Q-day is their decision; PRIOR gives them the evidence.</div>

      <h2 id="register">Register</h2>
      <p>Open <a class="link" href="register.html">Register</a> in a browser with Phantom, Solflare or Backpack. You approve two things in your wallet: a message to sign, which is free, and one transaction, which costs <span data-cost>about 0.0000054 SOL</span>. Then download the claim file.</p>
      <table><thead><tr><th>Step</th><th>Where it runs</th><th>Time</th></tr></thead><tbody>
      <tr><td>Forge an SLH-DSA-SHA2-128s key</td><td>Your browser</td><td>about 0.2 s</td></tr>
      <tr><td>Sign the statement with the new key</td><td>Your browser</td><td>1 to 3 s</td></tr>
      <tr><td>Sign the statement with your wallet</td><td>Your wallet</td><td>one approval</td></tr>
      <tr><td>File the commitment</td><td>Solana mainnet</td><td>one transaction</td></tr>
      </tbody></table>
      <p>No wallet at hand? <a class="link" href="register.html?demo">Try the flow without one</a>. A demo claim is never sent.</p>

      <h2 id="claim-file">The claim file</h2>
      <p>The claim file is a JSON document. It is the only thing that can reveal your key later, and it cannot be rebuilt from your wallet: anyone who breaks ed25519 could rebuild it too. Keep it offline and keep a copy.</p>
      <table><thead><tr><th>Field</th><th>What it is</th></tr></thead><tbody>
      <tr><td><code>statement</code></td><td>The text both keys signed: wallet, key type, public key, time.</td></tr>
      <tr><td><code>commitment</code></td><td>SHA-256 of the statement, hex. This is what is on chain.</td></tr>
      <tr><td><code>publicKey</code>, <code>secretKey</code></td><td>The SLH-DSA key pair, hex. The public proof leaves <code>secretKey</code> out.</td></tr>
      <tr><td><code>pqSignature</code></td><td>SLH-DSA signature of the statement, 7&#8239;856 bytes for 128s.</td></tr>
      <tr><td><code>walletSignature</code></td><td>ed25519 signature of the statement by the wallet, base58.</td></tr>
      <tr><td><code>tx</code>, <code>slot</code></td><td>The Solana transaction and the slot it landed in.</td></tr>
      </tbody></table>
      {code("statement", "PRIOR claim v1\nwallet: 7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU\nkey: SLH-DSA-SHA2-128s 4f1c…(64 hex)\ntime: 2026-12-03T16:12:41.204Z\nI bind this wallet to this post-quantum key.")}

      <h2 id="format">The on-chain format</h2>
      <p>A claim is one legacy transaction signed by the wallet. It carries two compute budget instructions<span data-fee-on hidden>, one transfer of the claim fee</span> and one Memo v1 instruction. The registry account is listed in the Memo instruction as read-only, so every claim shows up when you ask Solana for the registry's transactions.</p>
      <table><thead><tr><th>Part</th><th>Value</th></tr></thead><tbody>
      <tr><td>Memo program</td><td><code>Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo</code></td></tr>
      <tr><td>Registry, read-only</td><td><code>{REG}</code></td></tr>
      <tr><td>Memo text</td><td><code>prior:v1:</code> followed by 64 hex characters of SHA-256, 73 bytes</td></tr>
      <tr><td>Signer and fee payer</td><td>The wallet being claimed</td></tr>
      <tr><td>Fee</td><td>5&#8239;000 lamports base, 400 lamports priority, about 935 compute units used</td></tr>
      <tr data-fee-on hidden><td>Claim fee</td><td>A System transfer of <span data-fee-sol></span> SOL to the buyback wallet <code data-fee-to></code>, which buys and burns $PRIOR</td></tr>
      </tbody></table>
      <p>Memo v1 is used on purpose: the newer Memo program requires every listed account to sign, and nobody holds a key for the registry address. It is a plain address that exists only to be referenced.</p>

      <h2 id="registry">The registry</h2>
      <p>There is no program and no database. The registry is the list of transactions that reference <code>{REG}</code>, in slot order. Anyone can read it with one RPC call; <a class="link" href="run.html">Run it yourself</a> shows how. Transactions that reference the address without a valid <code>prior:v1:</code> memo are ignored.</p>

      <h2 id="rule">Which claim counts</h2>
      <p>For each wallet, <strong>the earliest claim that is revealed wins</strong>. Earliest means lowest slot, then lowest transaction signature within a slot. Revealed means someone shows the statement behind the commitment and signs a fresh reveal with its SLH-DSA key.</p>
      <p>That rule has two useful edges. If you lose a claim file before Q-day, file a new claim: the lost one can never be revealed, so your new one is the earliest that can be. And after Q-day an attacker can file claims for your wallet, but only in slots after yours.</p>

      <h2 id="reveal">Reveal</h2>
      <p>A reveal is a short statement signed with the post-quantum key. <a class="link" href="verify.html">Verify</a> can make one from your claim file today, so you can see what it looks like.</p>
      {code("reveal", "PRIOR reveal v1\nwallet: 7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU\ncommitment: 3e47…(64 hex)\ntime: 2031-05-01T09:00:00.000Z")}
      <p>A verifier checks four things: the statement hashes to an on-chain commitment, that transaction was signed by the wallet, it is the earliest revealed claim for the wallet, and the reveal verifies under the public key in the statement.</p>

      <h2 id="witnesses">Witnesses</h2>
      <p>Every round of 10 Solana slots, about four seconds, seven witnesses in five regions fold the round's claims into a SHA-256 hash tree and sign the root with SLH-DSA. Five signatures make an anchor. The anchor adds a hash-based timestamp next to Solana's own ordering, so the order of claims holds even if signatures in Solana's history could someday be forged.</p>
      <div class="callout">The witness network is emulated today: all witnesses run in your browser with real inter-region delays. The roots are computed from the real registry. Claims do not depend on witnesses; the Solana slot is the timestamp.</div>

      <h2 id="limits">Limits</h2>
      <p>PRIOR is evidence, not custody. It cannot stop a transfer signed with a forged key; only Solana or an app can decide to require a reveal. A claim made after ed25519 breaks proves nothing, which is why it has to come first. And the claim is only as safe as the file that holds your key.</p>

      <h2 id="faq">Questions</h2>
      <h3>Why hash-based and not lattice keys?</h3>
      <p>SLH-DSA rests only on the security of hash functions, the most studied and most conservative assumption in cryptography. Lattice schemes are smaller and faster but rest on newer assumptions.</p>
      <h3>Why only a hash on chain?</h3>
      <p>An SLH-DSA signature is 7&#8239;856 bytes or more, larger than a Solana transaction. A 32-byte commitment is enough to fix the binding in time, and it keeps your key private until you choose to reveal it.</p>
      <h3>Can I claim more than one wallet?</h3>
      <p>Yes. One claim per wallet, each with its own key and file.</p>
      <h3>Do I need $PRIOR to register?</h3>
      <p>No. Registering costs <span data-cost>about 0.0000054 SOL</span>, paid in SOL. See <a class="link" href="token.html">Token</a>.</p>
""")

# ---------------- WHITEPAPER ----------------
page("whitepaper", "Whitepaper · PRIOR | PRIOR: a hash-based priority registry for Solana wallets. Commit before Q-day, reveal after, with NIST FIPS 205 keys.",
"Whitepaper · version 1 · December 2026", "PRIOR: a hash-based priority registry for Solana wallets",
"We describe a registry in which Solana wallets commit to a hash-based post-quantum key before a quantum attack on ed25519 exists, and reveal it after. The design applies the commit–delay–reveal idea of Stewart et al. to Solana, with keys from NIST FIPS 205 and a single Memo transaction per claim.",
f"""
      <div class="callout">Two papers stand behind PRIOR. This page is our own. The second is <a class="link" href="https://doi.org/10.1098/rsos.180410" target="_blank" rel="noopener">Committing to quantum resistance</a> by I. Stewart, D. Ilie, A. Zamyatin, S. Werner, M. F. Torshizi and W. J. Knottenbelt, Royal Society Open Science, 2018. PRIOR is an independent build, not affiliated with its authors.</div>

      <h2 id="abstract">Abstract</h2>
      <p>A cryptographically relevant quantum computer would recover any ed25519 secret key from its public key. On Solana every account address is such a public key, so on that day ownership could no longer be shown by a signature. PRIOR lets a wallet fix its ownership in advance: it binds the wallet to a fresh SLH-DSA key and publishes SHA-256 of that binding on chain. The publication is ordered by Solana before any forger exists. After the attack, the owner reveals the key; the earliest revealed commitment for a wallet decides who held it.</p>

      <h2 id="threat">1 Threat model</h2>
      <p>We assume an adversary who, from some unknown time T on, can compute the ed25519 secret key of any public key it sees, and so can sign any message as any wallet. Before T the adversary cannot forge signatures. We assume SHA-256 and the hash functions inside SLH-DSA stay secure after T: Grover's algorithm gives only a square-root speedup against them. SLH-DSA-SHA2-128s targets NIST security category 1: at least as hard to break as a key search on AES-128, a level defined with quantum search in mind.</p>
      <p>We do not assume the adversary can rewrite Solana's history before T. Section 4 adds a hash-based anchor for the case where signatures inside that history could be forged after T.</p>

      <h2 id="background">2 Background</h2>
      <p><strong>Commit, delay, reveal.</strong> Stewart et al. proposed that Bitcoin users publish a commitment to a quantum-resistant key while ECDSA is still safe, and reveal it later to move funds. Because the commitment predates the adversary, it cannot have been made by him. Ilie, Knottenbelt and Stewart later refined the delay so that each user can choose it.</p>
      <p><strong>SLH-DSA.</strong> FIPS 205 standardizes SLH-DSA, the stateless hash-based signature scheme derived from SPHINCS+. Its security rests only on properties of the underlying hash function. The 128s parameter set has a 32-byte public key, a 64-byte secret key and a 7&#8239;856-byte signature.</p>

      <h2 id="protocol">3 Protocol</h2>
      <h3>3.1 Claim</h3>
      <p>The owner of wallet <code>w</code> generates an SLH-DSA key pair <code>(pk, sk)</code> and forms the statement <code>S = "PRIOR claim v1" ‖ w ‖ alg ‖ pk ‖ t</code>, in the exact text form given in the docs. Both <code>w</code> and <code>sk</code> sign <code>S</code>.</p>
      <h3>3.2 Commitment</h3>
      <p>The commitment is <code>c = SHA-256(S)</code>. It hides <code>pk</code> until the reveal and binds <code>w</code>, <code>pk</code> and <code>t</code> together.</p>
      <h3>3.3 Filing</h3>
      <p>The wallet signs and pays for one transaction carrying the memo <code>prior:v1:c</code> and the read-only registry account <code>{REG}</code>. Solana orders it into slot <code>s</code>. The claim is the pair <code>(c, s)</code> together with the transaction signer.</p>
      <h3>3.4 Ordering rule</h3>
      <p>For each wallet, claims are ordered by slot, then by transaction signature. The winning claim is the first one in that order that is revealed. A claim whose statement is never shown can never win, which lets an owner replace a lost key before T by filing again.</p>
      <h3>3.5 Reveal</h3>
      <p>To reveal, the owner publishes <code>S</code> and a fresh signature with <code>sk</code> over <code>"PRIOR reveal v1" ‖ w ‖ c ‖ t'</code>. A verifier checks <code>SHA-256(S) = c</code>, that the transaction carrying <code>c</code> was signed by <code>w</code>, the ordering rule, and the reveal signature under <code>pk</code>.</p>

      <h2 id="anchoring">4 Witness anchoring</h2>
      <p>Time is cut into rounds of 10 slots. After a round's last slot is confirmed, each of seven witnesses reads the registry, builds a SHA-256 hash tree over the round's commitments (leaf <code>H(0x00 ‖ c)</code>, node <code>H(0x01 ‖ l ‖ r)</code>), signs the root with SLH-DSA and sends it to the round's leader. Leadership moves between five regions every 15 rounds. When the leader holds five matching signatures it posts the anchor. If the leader is silent for 1.5 s, the next region takes the round.</p>
      <p>An anchor is a second, hash-based record of order. It matters only in the unlikely case that ed25519 signatures inside Solana's own history could be forged after T to present a different past.</p>
      <div class="callout">Today the witness network is emulated in the browser, with one-way delays between regions of 35 to 162 ms. The roots it signs are computed from the real registry.</div>

      <h2 id="analysis">5 Analysis</h2>
      <h3>5.1 Before T</h3>
      <p>Only the owner of <code>w</code> can file a claim for <code>w</code>, since the transaction must be signed by <code>w</code>. A third party who sees <code>c</code> learns nothing about <code>pk</code>.</p>
      <h3>5.2 After T</h3>
      <p>The adversary can file claims for any wallet, but only in slots after T. An owner who filed before T holds an earlier slot, and only the owner can reveal that claim, because only the owner holds <code>sk</code>. A forged ed25519 signature on a statement proves nothing after T, which is why the slot, not the signature, carries the claim.</p>
      <h3>5.3 Hash strength</h3>
      <p>Finding a second statement with the same commitment requires a SHA-256 second preimage. Forging a reveal requires breaking SLH-DSA, which reduces to the hash function. Both remain hard against quantum adversaries.</p>
      <h3>5.4 What PRIOR does not do</h3>
      <p>PRIOR does not hold, move or freeze assets, and it does not change Solana. It produces evidence that a protocol, an app or a court can choose to honor. Its value grows with the number of wallets that claim before T.</p>

      <h2 id="measurements">6 Measurements</h2>
      <p>Measured in this browser and in the emulated network while you read:</p>
      <table><thead><tr><th>Quantity</th><th>Value</th></tr></thead><tbody id="meas"><tr><td colspan="2" class="muted">Measuring.</td></tr></tbody></table>

      <h2 id="references">7 References</h2>
      <ol>
        <li>NIST. <a class="link" href="https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.205.pdf" target="_blank" rel="noopener">FIPS 205: Stateless Hash-Based Digital Signature Standard</a>. 2024.</li>
        <li>I. Stewart, D. Ilie, A. Zamyatin, S. Werner, M. F. Torshizi, W. J. Knottenbelt. <a class="link" href="https://doi.org/10.1098/rsos.180410" target="_blank" rel="noopener">Committing to quantum resistance: a slow defence for Bitcoin against a fast quantum computing attack</a>. Royal Society Open Science 5(6), 2018.</li>
        <li>D. I. Ilie, W. J. Knottenbelt, I. Stewart. <a class="link" href="https://ia.cr/2020/187" target="_blank" rel="noopener">Committing to Quantum Resistance, Better</a>. Mathematical Research for Blockchain Economy, 2020.</li>
        <li><a class="link" href="https://thequantuminsider.com/2025/01/04/solana-takes-a-step-toward-pqc-era-with-quantum-resistant-vault/" target="_blank" rel="noopener">Solana Winternitz Vault</a>: hash-based one-time keys on Solana. 2025.</li>
        <li><a class="link" href="https://www.helius.dev/blog/solana-post-quantum-cryptography" target="_blank" rel="noopener">What would Solana need to change to become quantum resistant?</a> Helius research.</li>
        <li><a class="link" href="https://eips.ethereum.org/EIPS/eip-8450" target="_blank" rel="noopener">EIP-8450: Post-Quantum Validator Key Registry</a>. A related registry design for Ethereum validators.</li>
        <li><a class="link" href="https://github.com/paulmillr/noble-post-quantum" target="_blank" rel="noopener">noble-post-quantum</a>: the JavaScript FIPS 205 implementation PRIOR runs in your browser.</li>
      </ol>
""",
"""
const s = NET.stats();
$('#meas').innerHTML = [
  ['Anchor latency, p50 and p90, last 600 rounds, emulated', `${NN.int(s.anchorP50)} ms · ${NN.int(s.anchorP90)} ms`],
  ['Quorum reached, p50, emulated', `${NN.int(s.quorumP50)} ms`],
  ['Root signing per witness, p50, emulated', `${NN.int(s.signP50)} ms`],
  ['Leader fallbacks in the last 600 rounds, emulated', NN.int(s.fallbacks)],
  ['Solana slot pace seen from this browser', `${NN.int(SOL.slotMs())} ms`],
  ['SLH-DSA-SHA2-128s signature size', '7 856 bytes'],
].map(([k, v]) => `<tr><td>${k}</td><td class="mono">${v}</td></tr>`).join('');
""")

# ---------------- TOKEN ----------------
page("token", "Token · PRIOR | $PRIOR funds the PRIOR registry. Claims feed the buyback and burn.",
"Token", "$PRIOR",
"$PRIOR funds the registry around it: the witness servers, the RPC that reads the chain, and a public buyback and burn. Every burn is listed with its transaction.",
"""
      <h2 id="role">What it does</h2>
      <p>$PRIOR is the token of the PRIOR network. No claim depends on holding it, and holding it gives no claim on any wallet. Creator fees from trading are split as below, and every burn is listed on this page with its transaction.</p>
      <p data-fee-on hidden>Every claim also sends <span data-fee-sol></span> SOL to the buyback wallet <a class="link mono" data-fee-to target="_blank" rel="noopener"></a>. The buyback buys $PRIOR and burns it, so more wallets claimed means more $PRIOR burned.</p>
      <table><thead><tr><th>Creator fees go to</th><th>Share</th></tr></thead><tbody id="split"></tbody></table>

      <h2 id="facts">Facts</h2>
      <table><tbody>
        <tr><td>Ticker</td><td class="mono">$PRIOR</td></tr>
        <tr><td>Chain</td><td>Solana</td></tr>
        <tr><td>Launched on</td><td id="pad"></td></tr>
        <tr><td>Supply</td><td class="mono" id="supply"></td></tr>
        <tr><td>Contract address</td><td class="mono" id="caCell" style="word-break:break-all"></td></tr>
      </tbody></table>
      <div class="ca" id="ca" hidden><b>$PRIOR</b><span class="mint"></span><button class="copy">Copy CA</button></div>

      <h2 id="burns">Burn record</h2>
      <p>Each buyback and burn, newest first.</p>
      <table><thead><tr><th>Time</th><th>Burned</th><th>Transaction</th></tr></thead><tbody id="burnRows"></tbody></table>

      <h2 id="not">What it is not</h2>
      <p>$PRIOR is not needed to register, verify or reveal: a claim costs <span data-cost>about 0.0000054 SOL</span>, paid in SOL. $PRIOR is not a share of anything, and nothing on this site is financial advice.</p>
""",
"""
$('#split').innerHTML = C.feeSplit.map(([k, v]) => `<tr><td>${k}</td><td class="mono">${v}%</td></tr>`).join('');
$('#pad').textContent = C.launchpad;
$('#supply').textContent = NN.int(C.supply);
$('#caCell').textContent = C.ca || 'Published here at launch.';
$('#burnRows').innerHTML = C.burns.length ? C.burns.map((b) => `<tr><td class="mono">${UI.utc(Date.parse(b.time))}</td><td class="mono">${NN.int(b.amount)} $PRIOR</td><td><a class="link mono" href="${UI.solscan(b.sig)}" target="_blank" rel="noopener">${NN.short(b.sig, 6, 6)}</a></td></tr>`).join('') : '<tr><td colspan="3" class="muted">No burns yet. The first one is listed here with its transaction.</td></tr>';
""")

# ---------------- RUN ----------------
CURL = f"""curl -s https://solana-rpc.publicnode.com \\
  -H 'content-type: application/json' \\
  -d '{{"jsonrpc":"2.0","id":1,"method":"getSignaturesForAddress","params":["<span data-registry>PRiorRegistry111111111111111111111111111111</span>",{{"limit":1000}}]}}'"""
JQ = """  | jq -r '.result[] | select(.err == null) | select(.memo != null)
      | select(.memo | test("prior:v1:[0-9a-f]{64}"))
      | [.slot, .signature, (.memo | capture("prior:v1:(?&lt;c&gt;[0-9a-f]{64})").c)] | @tsv'"""
page("run", "Run it yourself · PRIOR | Read the PRIOR registry from any Solana RPC and verify claim files offline with Node.",
"Run it yourself", "Run it yourself",
"Nothing about PRIOR needs this website. The registry is public Solana data, and a claim file can be checked offline with a 60-line script.",
f"""
      <h2 id="read">Read the registry</h2>
      <p>Every claim is a transaction that references the registry address. One RPC call lists them, newest first, up to 1&#8239;000 at a time.</p>
      {code("c", "", tabs=[("curl", CURL), ("curl and jq", CURL + chr(10) + JQ)])}
      <p>Pass <code>"before": "&lt;signature&gt;"</code> to page further back. Ignore entries whose memo is not <code>prior:v1:</code> followed by 64 hex characters.</p>

      <h2 id="verify">Verify a claim file offline</h2>
      <p>Download <a class="link" href="verify.mjs" download>verify.mjs</a>, then:</p>
      {code("v", "", tabs=[("Node", "npm i @noble/post-quantum @noble/hashes @noble/curves @scure/base\nnode verify.mjs prior-7xKXtg-462560012.json\nnode verify.mjs prior-7xKXtg-462560012.json --chain"), ("Output", "PASS  statement                  PRIOR claim v1\nPASS  wallet matches             7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU\nPASS  commitment                 3e473c05daa8968d…\nPASS  post-quantum signature     SLH-DSA-SHA2-128s\nPASS  wallet signature           ed25519\nPASS  on chain                   slot 462560012 · 5Kq…\n\nValid.")])}
      <p>Without <code>--chain</code> the script never touches the network. With it, it finds the commitment in the registry and checks the signer.</p>

      <h2 id="commit">Compute a commitment by hand</h2>
      {code("h", "", tabs=[("shell", "printf '%s' \"$(jq -r .statement prior-claim.json)\" | sha256sum")])}
      <p>The output must equal the <code>commitment</code> in the file and the 64 hex characters after <code>prior:v1:</code> on chain.</p>

      <h2 id="witness">Run a witness</h2>
      <p><span class="chip" data-tone="hot"><i></i>next</span></p>
      <p>The witness software is not public yet. Today the witness network runs emulated in the explorer, with real inter-region delays. Claims do not depend on it: the Solana slot is the timestamp.</p>
""")
