# python3 render.py cfg.json out [scale]  ->  pfp.png 2000², banner.png 3000×1000, launch.png 3200×1800 (scale 2), og.png 1200×630, fav.png 180²
import json, sys, pathlib, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright
cfg, out = json.load(open(sys.argv[1])), pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
scale = float(sys.argv[3]) if len(sys.argv) > 3 else 2
here = pathlib.Path(__file__).resolve().parent
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(here))); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
with sync_playwright() as p:
    try: b = p.chromium.launch(args=ARGS)
    except Exception: b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=ARGS)
    for s, ids in ((scale, ["pfp", "banner", "launch"]), (1, ["og", "fav"])):
        pg = b.new_page(viewport={"width": 1800, "height": 1200}, device_scale_factor=s); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.add_init_script(f"window.CFG={json.dumps(cfg)}")
        pg.goto(f"http://127.0.0.1:{port}/graphics.html"); pg.wait_for_selector("body[data-ready]"); pg.wait_for_timeout(400)
        for i in ids: pg.locator("#" + i).screenshot(path=str(out / f"{i}.png"))
        if errs: print("errors:", errs)
        pg.close()
    b.close()
srv.shutdown()
print("ok", sorted(x.name for x in out.glob("*.png")))
