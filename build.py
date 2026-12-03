# python3 build.py site  ->  site/<name>.html for every site/<name>.src.html (nattnat.css, nattnat.js and project.js inlined),
# fonts copied from node_modules to site/fonts/. Change FONTS to swap typefaces (any @fontsource-variable family).
# Partials: <!-- @head Title | Description -->, <!-- @rail key [arrive] -->, <!-- @foot --> from site/_head.html, _rail.html, _foot.html, _mark.html.
import sys, pathlib, shutil, re
FONTS = {"manrope.woff2": "manrope/files/manrope-latin-wght-normal.woff2",
         "geist-mono.woff2": "geist-mono/files/geist-mono-latin-wght-normal.woff2"}
here = pathlib.Path(__file__).resolve().parent
d = pathlib.Path(sys.argv[1]); (d / "fonts").mkdir(exist_ok=True)
for dst, src in FONTS.items():
    p = here / "node_modules/@fontsource-variable" / src
    if p.exists(): shutil.copy(p, d / "fonts" / dst)
    else: print("missing font", src)
css, js = (d / "nattnat.css").read_text(), (d / "nattnat.js").read_text()
proj = (d / "project.js").read_text() if (d / "project.js").exists() else ""
part = lambda n: (d / n).read_text() if (d / n).exists() else ""
mark = part("_mark.html").strip()
def head(m):
    t, _, desc = m.group(1).partition("|")
    return part("_head.html").replace("{{title}}", t.strip()).replace("{{desc}}", desc.strip())
def rail(m):
    key, *rest = m.group(1).split()
    s = part("_rail.html").replace("{{mark28}}", mark.replace("{{w}}", "28")).replace("{{arrive}}", ' data-arrive="nav"' if "arrive" in rest else "")
    return s.replace(f'data-k="{key}" href', f'data-k="{key}" aria-current="page" href')
for f in sorted(d.glob("*.src.html")):
    s = f.read_text()
    s = re.sub(r"<!-- @head (.*?) -->\n?", head, s)
    s = re.sub(r"<!-- @rail (.*?) -->", rail, s)
    s = s.replace("<!-- @foot -->", part("_foot.html").replace("{{mark30}}", mark.replace("{{w}}", "30")))
    s = s.replace("{{mark}}", mark.replace("{{w}}", "28"))
    s = s.replace('<link rel="stylesheet" href="nattnat.css">', "<style>\n" + css + "</style>")
    s = s.replace('<script src="nattnat.js"></script>', "<script>\n" + js + "</script>")
    s = s.replace('<script src="project.js"></script>', "<script>\n" + proj + "</script>")
    out = d / f.name.replace(".src.html", ".html"); out.write_text(s); print(out.name, len(s), "bytes")
