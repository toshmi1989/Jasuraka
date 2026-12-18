#!/usr/bin/env python3
"""Bundle src/ + data/ into one self-contained index.html (works from file://, no network)."""
import glob, os, re, sys

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda *p: open(os.path.join(root, *p), encoding="utf-8").read()

js = "\n".join(rd(p) if False else open(p, encoding="utf-8").read() for p in sorted(glob.glob(os.path.join(root, "src", "js", "*.js"))))
# the engine file ends with a CommonJS export guard for tests — harmless in the browser
html = rd("src", "template.html")
html = html.replace("/*__CSS__*/", rd("src", "styles.css"))
html = html.replace("/*__FIXTURE__*/", rd("data", "fixture.json").replace("</", "<\\/"))
html = html.replace("/*__REGISTRY__*/", rd("data", "registry.json").replace("</", "<\\/"))
html = html.replace("/*__GEO__*/", rd("data", "geo.json").replace("</", "<\\/"))
html = html.replace("/*__JS__*/", js.replace("</script", "<\\/script"))
out = os.path.join(root, "index.html")
open(out, "w", encoding="utf-8").write(html)
print(f"built {out}: {len(html)/1024:.0f} KB")
