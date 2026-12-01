"""Build presentation/index.html, an offline HTML slide deck, and presentation/pages/.

The sources are in presentation/src:
  index.html              the page shell
  slides/NN-section/      one folder for each section, in the order of the folder names
    section.json          the number, title, summary, lead sentence, photograph and colour of the section
    NN-name.html          one file for each slide, in the order of the file names
  css/*.css               the styles, joined in the order of CSS_FILES
  js/*.js                 the scripts, joined in the order of JS_FILES into one function scope

The build makes a divider slide for each section with a section.json, and the outline
from the same files. It embeds the data of the analysis, the fonts and the photographs
in index.html. It writes an image of every cited source page to presentation/pages/,
and the deck loads these images only when a reader opens a source. Run it from the
project folder:

    .venv/bin/python presentation/build_deck.py
"""
import base64
import html as htmllib
import io
import json
import math
import re
import sys
from pathlib import Path

import networkx as nx
import pandas as pd
import pymupdf
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DECK = ROOT / "presentation"
SRC = DECK / "src"
A = ROOT / "analysis"
sys.path.insert(0, str(ROOT / "scripts"))
from corpus import pdf_path, source_text  # noqa: E402

CSS_FILES = ["theme", "layout", "components", "visuals"]
JS_FILES = ["util", "engine", "overlays", "map", "graph", "method", "route", "charts", "events", "payments", "main"]


def jpeg_uri(img, q=70):
    buf = io.BytesIO()
    img.convert("RGB").save(buf, "JPEG", quality=q, optimize=True)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


# ---------------------------------------------------------------- slides and sections
def read_sections():
    """[(meta or None, [slide html, ...]), ...] in the order of the folders."""
    out = []
    for folder in sorted(p for p in (SRC / "slides").iterdir() if p.is_dir()):
        meta_file = folder / "section.json"
        meta = json.loads(meta_file.read_text()) if meta_file.exists() else None
        out.append((meta, [f.read_text() for f in sorted(folder.glob("*.html"))]))
    return out


def tag_slide(html, meta):
    """Give the <section> tag of a slide the name and the colour of its section."""
    if not meta:
        return html.replace('<section class="slide"', '<section data-section="" class="slide"', 1)
    attrs = f'data-section="{meta["number"]} {meta["title"]}" style="--sec: var({meta["colour"]})"'
    return re.sub(r"<section ", f"<section {attrs} ", html, count=1)


def divider(meta):
    """A divider slide: the photograph of the section under a light veil, with its number, title and lead."""
    label = "Appendix" if meta["number"] == "A" else f"Section {meta['number']}"
    slug = re.sub(r"\W+", "-", meta["title"].lower())
    return f'''<section data-section="{meta["number"]} {meta["title"]}" style="--sec: var({meta["colour"]})" class="slide photo divider" id="d-{slug}" data-title="{meta["title"]}" data-photo="{meta["photo"]}">
  <div class="photo-bg"></div><div class="photo-veil"></div>
  <div class="divbox"><div class="secno">{label}</div><h1>{meta["title"]}</h1><p>{meta["lead"]}</p></div>
  <div class="credit" data-credit="{meta["photo"]}"></div>
</section>'''


def outline(sections):
    items = [f'<li style="--sec: var({m["colour"]})"><b>{m["title"]}</b><span>{m["summary"]}</span></li>'
             for m, _ in sections if m and m["number"] != "A"]
    return "\n    ".join(items)


def build_slides():
    sections = read_sections()
    parts = []
    for meta, slides in sections:
        if meta:
            parts.append(divider(meta))
        parts += [tag_slide(s, meta) for s in slides]
    return "\n".join(parts).replace("<!--__OUTLINE__-->", outline(sections))


# ---------------------------------------------------------------- data of the analysis
def villages():
    geo = pd.read_csv(A / "geography" / "villages.csv").merge(
        pd.read_csv(A / "maps" / "villages.csv")[["village", "lat", "lon"]], on="village", how="left")
    num = lambda v, f=float: None if pd.isna(v) else f(v)
    return [{
        "name": r.village, "river": r.river_system if isinstance(r.river_system, str) else "",
        "alt": num(r.altitude_m, lambda v: round(float(v))), "per": num(r.per_household),
        "land": num(r.landholding_pct), "lat": num(r.lat), "lon": num(r.lon),
    } for r in geo.itertuples()]


def fee_series():
    fees = pd.read_csv(A / "fees" / "series.csv")
    return [{"year": r.year, "sheep": int(r.sheep), "goats": int(r.goats), "total": int(r.total),
             "remark": r.remark if isinstance(r.remark, str) else ""} for r in fees.itertuples()]


def payment_recipients():
    """For each conjuncture, the five recipients named most often in the payment claims."""
    flows = pd.read_csv(A / "surplus" / "flows.csv")
    out = {}
    for conj, g in flows.groupby("conjuncture"):
        rec = g.receiver_label.value_counts()
        top = [x for x in rec.index if x.lower() != "households"][:5]
        out[conj] = {"receivers": [{"label": t, "n": int(rec[t])} for t in top]}
    return out


def page_scores():
    """One character for each page: 0 to 9 is the score of a page that we did not read, A to J of a page that we read."""
    heat = []
    for f in ("candidate_pages.csv", "candidate_pages_colonial.csv"):
        c = pd.read_csv(A / f)
        q = (c.score.rank(pct=True) * 9).round().astype(int).clip(0, 9)
        q[c.score <= 0] = 0
        heat.append("".join(("ABCDEFGHIJ" if sel else "0123456789")[v] for v, sel in zip(q, c.selected)))
    return heat


LAYERS = ["cycle", "standing", "two_sovereigns", "princely_pastures", "forest_department", "roads_and_wages", "trade_and_credit"]
TYPES = ["group", "role", "place", "authority", "event", "resource", "person", "river"]
# The position of each conjuncture on a ring, so that related conjunctures are neighbours.
SLOT = {"standing": 0, "forest_department": 1, "cycle": 2, "princely_pastures": 3, "trade_and_credit": 4, "roads_and_wages": 5, "two_sovereigns": 6}


def knowledge_graph():
    """Nodes and edges of the graph in 3D. Each conjuncture is a cluster around its own anchor. Inside a cluster,
    the positions are from one shared 3D force layout, so actors with links across conjunctures are on the facing sides."""
    nodes = pd.read_csv(A / "graph" / "nodes.csv")
    edges = pd.read_csv(A / "graph" / "edges.csv")
    assert nodes.label.is_unique
    to_id = dict(zip(nodes.label, nodes.id))
    edges = edges.assign(subject=edges.subject.map(to_id), object=edges.object.map(to_id)).dropna(subset=["subject", "object"])
    count = {}
    for s, o, c in zip(edges.subject, edges.object, edges.conjuncture):
        for n in (s, o):
            count.setdefault(n, [0] * len(LAYERS))[LAYERS.index(c)] += 1
    used = [n for n in nodes.id if n in count]
    layer_of = {n: max(range(len(LAYERS)), key=lambda k: (count[n][k], -k)) for n in used}

    g = nx.Graph()
    g.add_nodes_from(used)
    g.add_edges_from((a, b) for a, b in zip(edges.subject, edges.object) if a != b)
    p3 = nx.spring_layout(g, dim=3, k=0.16, iterations=300, seed=5)
    sizes = {k: sum(1 for n in used if layer_of[n] == k) for k in range(len(LAYERS))}
    largest = max(sizes.values())
    pos = {}
    for k, name in enumerate(LAYERS):
        members = [n for n in used if layer_of[n] == k]
        if not members:
            continue
        th = 2 * math.pi * SLOT[name] / len(LAYERS)
        anchor = (1.45 * math.cos(th), .34 * math.sin(2 * th), 1.45 * math.sin(th))
        centre = [sum(p3[n][d] for n in members) / len(members) for d in range(3)]
        radius = .16 + .36 * (len(members) / largest) ** .5
        ranked = sorted(members, key=lambda n: sum((p3[n][d] - centre[d]) ** 2 for d in range(3)))
        for rank, n in enumerate(ranked):
            v = [p3[n][d] - centre[d] for d in range(3)]
            norm = sum(x * x for x in v) ** .5 or 1
            r = radius * ((rank + .5) / len(members)) ** (1 / 3)      # an even spread through a ball
            pos[n] = tuple(anchor[d] + v[d] / norm * r for d in range(3))

    index = {n: i for i, n in enumerate(used)}
    label, kind, degree = (dict(zip(nodes.id, nodes[c])) for c in ("label", "type", "degree"))
    gnodes = [[*(round(c, 4) for c in pos[n]), layer_of[n], TYPES.index(kind[n]) if kind[n] in TYPES else 5, int(degree[n]), label[n], count[n]]
              for n in used]
    claims, gedges = [], []
    for r in edges.itertuples(index=False):
        q = " ".join(str(r.quote).split()) if isinstance(r.quote, str) else ""
        claims.append([r.predicate, r.source, int(r.pdf_page), (q[:170] + "…") if len(q) > 170 else q])
        gedges.append([index[r.subject], index[r.object], LAYERS.index(r.conjuncture), len(claims) - 1])
    print(f"graph: {len(gnodes)} nodes, {len(gedges)} edges")
    return {"nodes": gnodes, "edges": gedges}, claims, edges


def statistics(gnodes, gedges, edges):
    claims = pd.read_csv(ROOT / "data" / "claims.csv")
    return {
        "claims": int(len(claims)), "sources": int(claims.source.nunique()),
        "by_year": {int(k): int(v) for k, v in claims.layer_year.value_counts().sort_index().items()},
        "by_conj": {k: int(v) for k, v in edges.conjuncture.value_counts().items()},
        "nodes": len(gnodes), "edges": len(gedges),
    }


# ---------------------------------------------------------------- photographs and source pages
def photographs(slides_html):
    folder = DECK / "assets" / "photos"
    used = set(re.findall(r'data-photo="(\w+)"', slides_html))
    photos = {}
    for f in sorted(folder.glob("*.jpg")):
        if f.stem in used:
            im = Image.open(f)
            im.thumbnail((2400, 2400))
            photos[f.stem] = jpeg_uri(im, 62)
    credits = {k: v for k, v in json.loads((folder / "credits.json").read_text()).items() if k in used}
    return photos, credits


def page_file(key):
    return re.sub(r"[^\w]+", "_", key) + ".jpg"


def cited_pages(text, edges):
    """Every "Source:page" key in the slides and the scripts, and the page of every claim in the graph."""
    keys = set(re.findall(r'data-k="([\w -]+:\d+)"', text)) | set(re.findall(r'"([\w -]+:\d+)"', text))
    keys |= {f"{s}:{int(p)}" for s, p in zip(edges.source, edges.pdf_page)}
    return sorted(keys)


def write_pages(keys, dpi=96, q=58):
    """Write an image of each page to presentation/pages/. Existing images are kept, so a rebuild is fast."""
    out = DECK / "pages"
    out.mkdir(exist_ok=True)
    done = []
    for key in keys:
        target = out / page_file(key)
        if not target.exists():
            src, page = key.rsplit(":", 1)
            try:
                with pymupdf.open(pdf_path(source_text(src))) as d:
                    pix = d[int(page) - 1].get_pixmap(dpi=dpi, colorspace=pymupdf.csGRAY)
            except Exception as e:  # a missing volume should not stop the build
                print("no page image for", key, e)
                continue
            Image.frombytes("L", (pix.width, pix.height), pix.samples).save(target, "JPEG", quality=q, optimize=True)
        done.append(key)
    print(f"{len(done)} source pages in presentation/pages/")
    return {k: "pages/" + page_file(k) for k in done}


# ---------------------------------------------------------------- assemble
def joined(folder, names, ext):
    return "\n".join(f"/* ---- {folder}/{n}{ext} ---- */\n" + (SRC / folder / f"{n}{ext}").read_text() for n in names)


def main():
    slides = build_slides()
    script = '(() => {\n"use strict";\n' + joined("js", JS_FILES, ".js") + "\n})();"
    graph, claims, edges = knowledge_graph()
    photos, credits = photographs(slides)
    data = {
        "photos": photos, "credits": credits,
        "relief": jpeg_uri(Image.open(DECK / "assets" / "relief.jpg"), 78),
        "map": json.loads((DECK / "assets" / "map.json").read_text()),
        "villages": villages(), "fees": fee_series(), "surplus": payment_recipients(), "heat": page_scores(),
        "graph": graph, "claims": claims, "stats": statistics(graph["nodes"], graph["edges"], edges),
        "pages": write_pages(cited_pages(slides + script, edges)),
    }
    page = (SRC / "index.html").read_text()
    for marker, value in [("<!--__SLIDES__-->", slides),
                          ("/*__FONTS__*/", (DECK / "assets" / "fonts" / "fonts.css").read_text()),
                          ("/*__CSS__*/", joined("css", CSS_FILES, ".css")),
                          ("/*__DATA__*/", "window.D = " + json.dumps(data, separators=(",", ":")) + ";"),
                          ("/*__JS__*/", script)]:
        page = page.replace(marker, value)
    out = DECK / "index.html"
    out.write_text(page)
    print(f"wrote {out} ({out.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
