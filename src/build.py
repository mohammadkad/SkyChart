#!/usr/bin/env python3
"""Build the self-contained web/skychart.html.

    cd web && npm install && python3 build.py
"""
import base64, json, subprocess
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "skychart_flask" / "data"
NM = HERE / "node_modules"
MAG_LIMIT = 7.0

def b64(a):
    return base64.b64encode(np.asarray(a, dtype="<f4").tobytes()).decode()

def r(a, n=3):
    return np.round(np.asarray(a, dtype=float), n).tolist()

s = np.load(DATA / "stars.npz")
n = int((s["mag"] <= MAG_LIMIT).sum())          # arrays are sorted brightest first
stars = np.stack([s[k][:n] for k in ("ra", "dec", "mag", "bv", "pmra", "pmde")], axis=1)
stars = np.nan_to_num(stars, nan=0.6)
names = {}
for j, i in enumerate(s["label_idx"]):
    if i < n:
        nm, by, fl, con = (str(s[k][j]) for k in ("label_name", "label_bayer", "label_flam", "label_const"))
        names[int(i)] = [nm, f"{by or fl} {con}".strip() if (by or fl) else ""]

d = np.load(DATA / "dso.npz")
mag = np.where(np.isfinite(d["vmag"]), d["vmag"], d["bmag"])
dso = []
for i in np.where((d["messier"] > 0) | (mag <= 10))[0]:
    name = f"M{d['messier'][i]}" if d["messier"][i] else str(d["name"][i])
    dso.append([name, str(d["type"][i]), round(float(d["ra"][i]), 3), round(float(d["dec"][i]), 3),
                None if not np.isfinite(mag[i]) else round(float(mag[i]), 1),
                str(d["common"][i]).split(",")[0]])

c = np.load(DATA / "constellations.npz")
m = np.load(DATA / "milkyway.npz")
step = 5
data = {
    "stars": b64(stars), "names": names, "dso": dso,
    "lines": r(c["lines_default"]),
    "bounds": [r(c["bound_ra"]), r(c["bound_dec"]), c["bound_new"].astype(int).tolist()],
    "labels": [[str(a), round(float(x), 2), round(float(y), 2)]
               for a, x, y in zip(c["label_name"], c["label_ra"], c["label_dec"])],
    "mw": b64(np.stack([m["ra"][::step], m["dec"][::step], m["val"][::step]], axis=1)),
}

subprocess.run([str(NM / ".bin" / "esbuild"), str(NM / "jalaali-js"), "--bundle", "--minify",
                "--format=iife", "--global-name=jalaali", f"--outfile={HERE/'jalaali.tmp.js'}"],
               check=True, cwd=HERE)
html = (HERE / "template.html").read_text(encoding="utf-8")
for key, val in {
    "/*ASTRONOMY*/": (NM / "astronomy-engine" / "astronomy.browser.min.js").read_text(encoding="utf-8"),
    "/*JALAALI*/": (HERE / "jalaali.tmp.js").read_text(encoding="utf-8"),
    "/*DATA*/": "const DATA=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";",
    "/*APP*/": (HERE / "app.js").read_text(encoding="utf-8"),
}.items():
    assert key in html, key
    html = html.replace(key, val.replace("</script", "<\\/script"))
(HERE / "jalaali.tmp.js").unlink()
(HERE / "skychart.html").write_text(html, encoding="utf-8")
print(f"skychart.html: {len(html)/1e6:.2f} MB, {n} stars, {len(dso)} deep-sky objects")
