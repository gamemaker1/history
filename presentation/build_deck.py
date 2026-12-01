"""Build presentation/index.html: one self-contained, offline HTML slide deck.

Inputs: presentation/src/{template.html,deck.css,deck.js}, the project's analysis
outputs (graph, flows, villages, fee series) and page images rendered from the
source PDFs. Run from the repo root:

    .venv/bin/python presentation/build_deck.py
"""
import base64, io, json, sys
from pathlib import Path

import networkx as nx
import pandas as pd
import pymupdf
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "presentation" / "src"
sys.path.insert(0, str(ROOT / "scripts"))
from corpus import pdf_path, source_text  # noqa: E402

A = ROOT / "analysis"


def b64_jpeg(img: Image.Image, q=70) -> str:
    buf = io.BytesIO()
    img.convert("RGB").save(buf, "JPEG", quality=q, optimize=True)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


def image_file(path, max_side=1100, q=72):
    im = Image.open(path)
    im.thumbnail((max_side, max_side))
    return b64_jpeg(im, q)


def source_page(name, page, dpi=78, q=55):
    with pymupdf.open(pdf_path(source_text(name))) as d:
        pix = d[page - 1].get_pixmap(dpi=dpi, colorspace=pymupdf.csGRAY)
    im = Image.frombytes("L", (pix.width, pix.height), pix.samples)
    return b64_jpeg(im, q)


# ---------------------------------------------------------------- villages
geo = pd.read_csv(A / "geography" / "villages.csv")
ll = pd.read_csv(A / "maps" / "villages.csv")[["village", "lat", "lon"]]
geo = geo.merge(ll, on="village", how="left")
villages = []
for _, r in geo.iterrows():
    villages.append({
        "name": r.village, "river": r.river_system if isinstance(r.river_system, str) else "",
        "alt": None if pd.isna(r.altitude_m) else round(float(r.altitude_m)),
        "basis": r.altitude_basis if isinstance(r.altitude_basis, str) else "",
        "hh": None if pd.isna(r.households) else int(r.households),
        "animals": None if pd.isna(r.sheep_and_goats) else int(r.sheep_and_goats),
        "per": None if pd.isna(r.per_household) else float(r.per_household),
        "land": None if pd.isna(r.landholding_pct) else float(r.landholding_pct),
        "lat": None if pd.isna(r.lat) else float(r.lat), "lon": None if pd.isna(r.lon) else float(r.lon),
    })

# ---------------------------------------------------------------- fee series
fees = pd.read_csv(A / "fees" / "series.csv")
fee_series = [{"year": r.year, "sheep": int(r.sheep), "goats": int(r.goats), "total": int(r.total),
               "remark": r.remark if isinstance(r.remark, str) else ""} for _, r in fees.iterrows()]

# ---------------------------------------------------------------- surplus flows
flows = pd.read_csv(A / "surplus" / "flows.csv")
surplus = {}
for conj, g in flows.groupby("conjuncture"):
    rec = g.receiver_label.value_counts()
    top = [x for x in rec.index if x.lower() != "households"][:5]
    g = g[g.receiver_label.isin(top)].copy()
    giv = g.giver_label.value_counts()
    keep = list(giv.index[:4])
    g["giver_b"] = g.giver_label.where(g.giver_label.isin(keep), "others")
    links = g.groupby(["giver_b", "receiver_label"]).size().reset_index(name="n").sort_values("n", ascending=False)
    surplus[conj] = {
        "receivers": [{"label": t, "n": int(rec[t])} for t in top],
        "links": [{"from": a, "to": b, "n": int(n)} for a, b, n in links.itertuples(index=False)],
        "total": int(len(g)),
    }

# ---------------------------------------------------------------- page scores (heat strip)
heat = []
for f, col in (("candidate_pages.csv", 0), ("candidate_pages_colonial.csv", 1)):
    c = pd.read_csv(A / f)
    q = (c.score.rank(pct=True) * 9).round().astype(int).clip(0, 9)
    q[c.score <= 0] = 0
    heat.append("".join(("ABCDEFGHIJ" if sel else "0123456789")[v] for v, sel in zip(q, c.selected)))
print("heat:", [len(h) for h in heat], "selected:", [sum(ch.isalpha() for ch in h) for h in heat])

# ---------------------------------------------------------------- knowledge graph, layered in 3D
nodes = pd.read_csv(A / "graph" / "nodes.csv")
edges = pd.read_csv(A / "graph" / "edges.csv")
assert nodes.label.is_unique
lab2id = dict(zip(nodes.label, nodes.id))
edges = edges.assign(subject=edges.subject.map(lab2id), object=edges.object.map(lab2id)).dropna(subset=["subject", "object"])
LAYERS = ["cycle", "standing", "two_sovereigns", "princely_pastures", "forest_department", "roads_and_wages", "trade_and_credit"]
TYPES = ["group", "role", "place", "authority", "event", "resource", "person", "river"]
cnt = {}
for s_, o_, c_ in zip(edges.subject, edges.object, edges.conjuncture):
    for n_ in (s_, o_):
        cnt.setdefault(n_, [0] * len(LAYERS))[LAYERS.index(c_)] += 1
used = [n for n in nodes.id if n in cnt]
layer_of = {n: max(range(len(LAYERS)), key=lambda k: (cnt[n][k], -k)) for n in used}
# 3D layout: each conjuncture is a cluster around its own anchor; inside a cluster, positions come from one
# shared 3D force layout, so actors linked across conjunctures sit on the facing sides of their clusters
import math as _m
Gall = nx.Graph(); Gall.add_nodes_from(used)
Gall.add_edges_from((a_, b_) for a_, b_ in zip(edges.subject, edges.object) if a_ != b_)
p3 = nx.spring_layout(Gall, dim=3, k=0.16, iterations=300, seed=5)
sizes = {k: sum(1 for n in used if layer_of[n] == k) for k in range(len(LAYERS))}
nmax = max(sizes.values())
ANCH = {}
SLOT = {"standing": 0, "forest_department": 1, "cycle": 2, "princely_pastures": 3, "trade_and_credit": 4, "roads_and_wages": 5, "two_sovereigns": 6}
for k, name in enumerate(LAYERS):
    th = 2 * _m.pi * SLOT[name] / len(LAYERS)
    ANCH[k] = (1.45 * _m.cos(th), .34 * _m.sin(2 * th), 1.45 * _m.sin(th))
pos3 = {}
for k in range(len(LAYERS)):
    members = [n for n in used if layer_of[n] == k]
    if not members:
        continue
    c_ = [sum(p3[n][d] for n in members) / len(members) for d in range(3)]
    R = .16 + .36 * (len(members) / nmax) ** .5
    ranked = sorted(members, key=lambda n: sum((p3[n][d] - c_[d]) ** 2 for d in range(3)))
    for rank, n in enumerate(ranked):
        v = [p3[n][d] - c_[d] for d in range(3)]
        norm = sum(x * x for x in v) ** .5 or 1
        r_ = R * ((rank + .5) / len(members)) ** (1 / 3)      # even spread through a ball
        pos3[n] = tuple(ANCH[k][d] + v[d] / norm * r_ for d in range(3))

nid = {n: i for i, n in enumerate(used)}
lab = dict(zip(nodes.id, nodes.label)); typ = dict(zip(nodes.id, nodes.type)); deg = dict(zip(nodes.id, nodes.degree))
gnodes = [[round(pos3[n][0], 4), round(pos3[n][1], 4), round(pos3[n][2], 4), layer_of[n], TYPES.index(typ[n]) if typ[n] in TYPES else 5,
           int(deg[n]), lab[n], cnt[n]] for n in used]
claims_g, gedges = [], []
for r in edges.itertuples(index=False):
    q = str(r.quote) if isinstance(r.quote, str) else ""
    q = " ".join(q.split())
    claims_g.append([r.predicate, r.source, int(r.pdf_page), (q[:170] + "…") if len(q) > 170 else q])
    gedges.append([nid[r.subject], nid[r.object], LAYERS.index(r.conjuncture), len(claims_g) - 1])
print(f"graph3d: {len(gnodes)} nodes, {len(gedges)} edges; layer sizes", sizes)

claims = pd.read_csv(ROOT / "data" / "claims.csv")
stats = {
    "claims": int(len(claims)), "sources": int(claims.source.nunique()),
    "by_year": {int(k): int(v) for k, v in claims.layer_year.value_counts().sort_index().items()},
    "by_conj": {k: int(v) for k, v in edges.conjuncture.value_counts().items()},
    "nodes": len(gnodes), "edges": int(len(gedges)),
}

# ---------------------------------------------------------------- photos, relief map
PH = ROOT / "presentation" / "assets" / "photos"
import re as _re
_used = set(_re.findall(r'data-photo="(\w+)"', (SRC / "template.html").read_text()))
photos = {}
for f in sorted(PH.glob("*.jpg")):
    if f.stem not in _used:
        continue
    im = Image.open(f); im.thumbnail((2560, 2560))
    photos[f.stem] = b64_jpeg(im, 62)
credits = {k: v for k, v in json.load(open(PH / "credits.json")).items() if k in _used}
relief = b64_jpeg(Image.open(ROOT / "presentation" / "assets" / "relief.jpg"), 78)
mapj = json.load(open(ROOT / "presentation" / "assets" / "map.json"))

# ---------------------------------------------------------------- images
MAPS = ROOT / "essay" / "evidence" / "maps"
imgs = {
    "fig1": image_file(MAPS / "devikothi_p002_hp_village_surveys_map.png", 1000),
    "rain": image_file(MAPS / "atlas_p028_mean_annual_rainfall.png", 800),
    "veg": image_file(MAPS / "atlas_p044_vegetation_types.png", 800),
    "roads47": image_file(MAPS / "atlas_p308_roads_1947.png", 700),
    "roads61": image_file(MAPS / "atlas_p309_roads_1961.png", 700),
}

PAGES = {
    "Brahmaur": [5, 45, 46, 54, 55, 56, 57, 59, 62, 63, 87], "Newell": [5, 14, 18, 19, 36, 37, 38],
    "Maingal": [12, 13, 38, 42, 47, 52, 60, 61], "Kanum": [16, 51, 82, 85, 131, 132, 133],
    "Devi-Kothi": [2, 47, 48, 49], "Chitrari": [23, 24], "Kupha": [111, 113, 136], "1881": [267, 275],
    "Chaupal": [12, 49], "Tandi": [5, 18, 19, 57, 65], "Nachar": [33], "Rose": [297, 346], "Kothi": [16],
}
pages = {}
for name, pp in PAGES.items():
    for p in pp:
        try:
            pages[f"{name}:{p}"] = source_page(name, p)
        except Exception as e:  # a missing volume should not break the deck
            print("skip page", name, p, e)
print(f"{len(pages)} source pages embedded")

DATA = {"photos": photos, "credits": credits, "relief": relief, "map": mapj, "layers": LAYERS, "types": TYPES, "claims": claims_g,
        "heat": heat, "villages": villages, "fees": fee_series, "surplus": surplus, "graph": {"nodes": gnodes, "edges": gedges},
        "stats": stats, "imgs": imgs, "pages": pages}

# ---------------------------------------------------------------- assemble
html = (SRC / "template.html").read_text()
html = html.replace("/*__FONTS__*/", (ROOT / "presentation" / "assets" / "fonts" / "fonts.css").read_text())
html = html.replace("/*__CSS__*/", (SRC / "deck.css").read_text())
html = html.replace("/*__DATA__*/", "window.D = " + json.dumps(DATA, separators=(",", ":")) + ";")
html = html.replace("/*__JS__*/", (SRC / "deck.js").read_text())
out = ROOT / "presentation" / "index.html"
out.write_text(html)
print(f"wrote {out} ({out.stat().st_size / 1e6:.1f} MB)")
