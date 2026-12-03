# python3 qa.py site page.html out/prefix W H "top,id,..." [--mock] [--js "code run after load"] [--wait ms]
# Like shoot.py, plus --mock: answers Solana RPC calls with canned data (QA only, never shipped).
import sys, pathlib, threading, functools, http.server, socketserver, json
from playwright.sync_api import sync_playwright
a = sys.argv[1:]; d, page, pre, w, h, shots = a[0], a[1], a[2], int(a[3]), int(a[4]), a[5].split(",")
mock = "--mock" in a; js = a[a.index("--js") + 1] if "--js" in a else ""; wait = int(a[a.index("--wait") + 1]) if "--wait" in a else 1500
pathlib.Path(pre).parent.mkdir(parents=True, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *x): pass
srv = socketserver.TCPServer(("127.0.0.1", 0), functools.partial(Q, directory=d)); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
MOCK = r"""
(() => {
  const N = 23, base = 462560000, now = Date.now();
  const A = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  const r58 = (n, k) => { let s = ''; let x = k * 7919 + 17; for (let i = 0; i < n; i++) { x = (x * 1103515245 + 12345) % 2147483648; s += A[x % 58]; } return s; };
  const hex = (k) => { let s = ''; let x = k * 104729 + 3; for (let i = 0; i < 64; i++) { x = (x * 1103515245 + 12345) % 2147483648; s += '0123456789abcdef'[x % 16]; } return s; };
  const wallets = Array.from({ length: 17 }, (_, i) => r58(44, 900 + i));
  const sigs = Array.from({ length: N }, (_, i) => ({ signature: r58(88, i + 1), slot: base - i * 7300 - (i % 3) * 11, blockTime: Math.floor((now - i * 2900e3) / 1000), err: null, memo: '[73] prior:v1:' + hex(i) }));
  sigs.splice(5, 0, { signature: r58(88, 99), slot: base - 5 * 7300 + 4, blockTime: Math.floor((now - 5 * 2900e3) / 1000), err: null, memo: '[5] hello' });
  const signerOf = (s) => wallets[(sigs.findIndex((x) => x.signature === s)) % wallets.length];
  const res = { getSlot: () => base + 12, getLatestBlockhash: () => ({ value: { blockhash: r58(44, 5), lastValidBlockHeight: 1 } }),
    getSignaturesForAddress: () => sigs, getTransaction: (p) => ({ slot: sigs.find((x) => x.signature === p[0]).slot, blockTime: 1, meta: { fee: 5600, logMessages: [] }, transaction: { message: { accountKeys: [signerOf(p[0]), 'PRiorRegistry111111111111111111111111111111'] } } }),
    getSignatureStatuses: () => ({ value: [{ slot: base + 14, confirmationStatus: 'confirmed', err: null }] }) };
  const of = window.fetch;
  window.fetch = async (u, o) => { if (o && o.method === 'POST' && /solana|publicnode/.test(String(u))) { const b = JSON.parse(o.body); const f = res[b.method]; await new Promise((r) => setTimeout(r, 60)); return new Response(JSON.stringify(f ? { jsonrpc: '2.0', id: 1, result: f(b.params) } : { error: { message: 'mock: ' + b.method } })); } return of(u, o); };
})();
"""
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    mobile = w < 600
    ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile)
    ctx.add_init_script("try{sessionStorage.setItem('nn.arrived','1')}catch(e){}")
    if mock: ctx.add_init_script(MOCK)
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" and "ERR_TUNNEL" not in m.text and "fav.png" not in m.text and "og.png" not in m.text else None)
    pg.goto(f"http://127.0.0.1:{port}/{page}", wait_until="load")
    pg.add_style_tag(content="html{scroll-behavior:auto!important}")
    pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(wait)
    if js: pg.evaluate(js); pg.wait_for_timeout(wait)
    for sh in shots:
        if sh == "top": pg.evaluate("scrollTo(0,0)")
        elif sh == "footer": pg.evaluate("scrollTo(0,document.body.scrollHeight)")
        elif sh.startswith("y"): pg.evaluate(f"scrollTo(0,{int(sh[1:])})")
        else: pg.evaluate(f"(()=>{{const e=document.getElementById('{sh}');if(!e)return;const s=e.closest('section')||e;scrollTo(0,s.getBoundingClientRect().top+scrollY)}})()")
        pg.wait_for_timeout(900); pg.screenshot(path=f"{pre}_{sh}.png")
    txt = pg.evaluate("document.body.innerText")
    bad = [k for k in ("undefined", "NaN", "[object") if k in txt]
    print("errors:", errs[:6], "| bad:", bad, "| scrollWidth:", pg.evaluate("document.documentElement.scrollWidth"), "w:", w, "| height:", pg.evaluate("document.documentElement.scrollHeight"))
    b.close()
srv.shutdown()
