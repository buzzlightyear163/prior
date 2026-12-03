# python3 shoot.py site index.html out/d 1440 900 "top,h-slot,roll,h-parts,h-meas,h-paper,footer"
# Serves <dir> on localhost, then screenshots: "top", "footer", or an element id (scrolled to the top of the viewport).
import sys, pathlib, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright
d, page, pre, w, h, shots = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]), sys.argv[6].split(",")
pathlib.Path(pre).parent.mkdir(parents=True, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
H = functools.partial(Q, directory=d)
srv = socketserver.TCPServer(("127.0.0.1", 0), H); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
with sync_playwright() as p:
    try: b = p.chromium.launch(args=ARGS)
    except Exception: b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=ARGS)
    mobile = w < 600
    ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile)
    ctx.add_init_script("try{sessionStorage.setItem('nn.arrived','1')}catch(e){}")
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.goto(f"http://127.0.0.1:{port}/{page}", wait_until="networkidle")
    pg.add_style_tag(content="html{scroll-behavior:auto!important}")
    pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(1500)
    for sh in shots:
        if sh == "top": pg.evaluate("scrollTo(0,0)")
        elif sh == "footer": pg.evaluate("scrollTo(0,document.body.scrollHeight)")
        else: pg.evaluate(f"(()=>{{const e=document.getElementById('{sh}');const s=e.closest('section')||e;scrollTo(0,s.getBoundingClientRect().top+scrollY)}})()")
        pg.wait_for_timeout(1100); pg.screenshot(path=f"{pre}_{sh}.png")
    print("errors:", errs[:5], "| scrollWidth:", pg.evaluate("document.documentElement.scrollWidth"), "w:", w, "| height:", pg.evaluate("document.documentElement.scrollHeight"))
    b.close()
srv.shutdown()
