"""Build presentation/index.html, an offline HTML slide deck, and presentation/pages/.

The sources of the deck are in presentation/src.

- index.html is the page shell.
- The folder slides has one folder for each section, in the order of the folder names.
- Each folder has a section.json with the number, title, lead, photograph and zoom of the section.
- Each folder has one file for each slide, in the order of the file names.
- The folder css has the styles. The build joins them in the order of CSS_FILES.
- The folder js has the scripts. The build joins them in the order of JS_FILES into one function scope.

The build makes a divider slide for each section with a photograph. It embeds the data of the
analysis, the fonts and the photographs in index.html. It writes an image of each cited source
page to presentation/pages/. The deck loads these images only when a reader opens a source.
Run the build from the project folder:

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
from corpus import TEXT, page_text, pdf_path, source_text  # noqa: E402

CSS_FILES = ["theme", "layout", "components", "visuals"]
JS_FILES = ["util", "engine", "overlays", "map", "graph", "method", "levels", "charts", "main"]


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
    """Give the <section> tag of a slide the name of its section."""
    name = f'{meta["number"]} {meta["title"]}'.strip() if meta else ""
    return re.sub(r"<section ", f'<section data-section="{name}" ', html, count=1)


def divider(meta):
    """A divider slide. It has the photograph of the part under a light veil, and the title and the lead of the part.
    It also has the diagram of the levels of time, which zooms into the level of the part."""
    label = "Appendix" if meta["number"] == "A" else f"Part {meta['number']}"
    slug = re.sub(r"\W+", "-", meta["title"].lower())
    zoom = meta.get("zoom")
    diagram = ('<div class="div-levels"><svg class="levels-svg" viewBox="0 0 1470 520" preserveAspectRatio="xMinYMin meet"></svg></div>'
               if zoom else "")
    zattr = f' data-zoom="{zoom}"' if zoom else ""
    return (f'<section data-section="{meta["number"]} {meta["title"]}" class="slide photo divider" id="d-{slug}" '
            f'data-title="{meta["title"]}" data-photo="{meta["photo"]}"{zattr}>\n'
            f'  <div class="photo-bg"></div><div class="photo-veil"></div>\n'
            f'  <div class="divbox"><div class="secno">{label}</div><h1>{meta["title"]}</h1><p>{meta["lead"]}</p></div>\n'
            f'  {diagram}\n  <div class="credit" data-credit="{meta["photo"]}"></div>\n</section>')


def build_slides():
    sections = read_sections()
    parts = []
    for meta, slides in sections:
        if meta and meta.get("divider", True):
            parts.append(divider(meta))
        parts += [tag_slide(s, meta) for s in slides]
    return "\n".join(parts)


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


STUDY = ["Brahmaur", "Chitrari", "Devi-Kothi", "Maingal", "Kanum", "Kothi", "Nachar", "Shakrori", "Kupha", "Tandi", "Bir"]
VOLUME_NAMES = {"Newell": "Newell", "Mahasu": "Mahasu handbook", "Simla": "Simla handbook", "Weaving": "Weaving survey",
                "1881": "1881 census", "1931": "1931 census", "Rose Vol1": "Rose, Vol. 1", "Rose": "Rose, Vol. 2", "Rose Vol3": "Rose, Vol. 3"}


def volumes():
    """The pages of each volume as one string, with one character for each page. The digits 0 to 9 are the score
    of a page that we did not read. The letters A to J are the score of a page that we read. The study villages come first, then the other 1961 surveys, the 1961 reports and the colonial volumes."""
    pages = pd.concat([pd.read_csv(A / "candidate_pages.csv"), pd.read_csv(A / "candidate_pages_colonial.csv")])
    scored = pages.score.rank(pct=True).mul(9).round().astype(int).clip(0, 9).where(pages.score > 0, 0)
    pages = pages.assign(code=[("ABCDEFGHIJ" if sel else "0123456789")[v] for v, sel in zip(scored, pages.selected)])
    group = lambda r: 0 if r.source in STUDY else 1 if r.kind == "village" else 2 if r.kind == "report" else 3
    out = []
    for name, g in pages.groupby("source", sort=False):
        g = g.sort_values("page")
        out.append({"name": VOLUME_NAMES.get(name, name), "key": name, "group": group(g.iloc[0]), "pages": "".join(g.code)})
    order = {n: i for i, n in enumerate(STUDY)}
    out.sort(key=lambda v: (v["group"], order.get(v["key"], 99), -len(v["pages"])))
    return out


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


# ---------------------------------------------------------------- highlights of the quotations on the source pages
def words_of(text):
    return re.findall(r"[A-Za-z0-9]+", text)


def find_span(page, quote):
    """The start and end of a quotation in the text of a page, or None. The pattern allows for OCR noise between words."""
    w = words_of(quote)
    for n in (len(w), 8, 5):
        if len(w) < min(n, 3):
            continue
        m = re.search(r"\W+".join(map(re.escape, w[:n])), page, re.I)
        if m:
            return m.start(), (m.end() if n == len(w) else min(len(page), m.start() + len(quote) + 10))
    return None


def boxes(src, page_no, quotes):
    """Boxes around the words of the quotations in the scan, as fractions of the page. The boxes are from the text layer
    of the PDF. A chunk of fewer than 20 letters is not searched, because a short chunk also matches at other places."""
    out = []
    try:
        with pymupdf.open(pdf_path(source_text(src))) as d:
            pg = d[page_no - 1]
            for q in quotes:
                w = words_of(q)
                for i in range(0, len(w), 5):
                    chunk = " ".join(w[i:i + 5])
                    if len(chunk) < 20:
                        continue
                    hits = pg.search_for(chunk)
                    if len(hits) <= 2:
                        out += [[round(r.x0 / pg.rect.width, 4), round(r.y0 / pg.rect.height, 4),
                                 round(r.x1 / pg.rect.width, 4), round(r.y1 / pg.rect.height, 4)] for r in hits]
    except Exception:
        pass
    return out


# Words that occur at least 6 times in the text of all the sources. The OCR makes different errors at different
# places, so a frequent word is usually a correct word.
_VOCAB = None
_VOCAB_COUNTS = {}
OCR_TOKEN = re.compile(r"[A-Za-z][A-Za-z0-9.;:!|\]\[~'^]*[A-Za-z]")


def vocabulary():
    global _VOCAB
    if _VOCAB is None:
        from collections import Counter
        counts = Counter()
        for path in TEXT.rglob("*.txt"):
            if "layout" not in str(path):
                counts.update(w.lower() for w in re.findall(r"[A-Za-z]{2,}", path.read_text(errors="ignore")))
        _VOCAB = {w for w, n in counts.items() if n >= 6}
        _VOCAB_COUNTS.update(counts)
    return _VOCAB


def correct_word(token):
    """A frequent word that is close to an OCR token, with the case of the token, or the token itself."""
    import difflib
    vocab, low = vocabulary(), token.lower()
    if low in vocab:
        # a word with a capital letter inside, such as "seaSon", is an OCR error of case
        return token if token.isupper() or token[1:].islower() else (token[0] + low[1:])
    letters = re.sub(r"[^a-z]", "", low)
    plain = low.isalpha() and (token.islower() or token[1:].islower())
    # a plain word that is an inflection of a frequent word, such as "auctioned", is a correct word
    if plain and any(low.endswith(e) and low[:-len(e)] in vocab for e in ("s", "es", "ed", "d", "er", "ers", "ing", "ly")):
        return token
    if letters in vocab and len(letters) >= len(low) - 1:
        guess = letters
    elif plain:
        if _VOCAB_COUNTS.get(low, 0) > 1:
            return token
        # a plain word that occurs only once in all the sources is usually an OCR error of one letter
        near = [w for w in vocab if abs(len(w) - len(low)) <= 1 and w[0] == low[0]]
        match = difflib.get_close_matches(low, near, n=1, cutoff=.8)
        if not match:
            return token
        guess = match[0]
    else:
        near = [w for w in vocab if abs(len(w) - len(low)) <= 2 and w[0] == letters[:1]]
        match = difflib.get_close_matches(re.sub(r"[^a-z]", "l", low), near, n=1, cutoff=.8)
        if not match:
            return token
        guess = match[0]
    if token.isupper() and len(token) > 1 and not any(c.islower() for c in token[1:3]):
        return guess.upper()
    return guess.capitalize() if token[0].isupper() else guess


def clean_ocr(text):
    """The text of a page with the frequent OCR errors corrected, for the source viewer."""
    text = OCR_TOKEN.sub(lambda m: correct_word(m.group()), text)
    return re.sub(r"\s+([,.;:)])", r"\1", text)


def marked_paragraphs(page, spans, quotes=None):
    """The paragraphs around the quotations, with each quotation marked. Quotations close together share one paragraph."""
    esc = lambda t: htmllib.escape(" ".join(t.split()))
    windows = []
    for start, end in sorted(spans):
        a = max(page.rfind(". ", 0, max(0, start - 200)) + 2, 0)
        b = page.find(". ", min(len(page), end + 200))
        b = len(page) if b < 0 else b + 1
        if windows and a <= windows[-1][1]:
            windows[-1][1] = max(windows[-1][1], b); windows[-1][2].append((start, end))
        else:
            windows.append([a, b, [(start, end)]])
    out = []
    for a, b, marks in windows:
        text, at = "", a
        for start, end in marks:
            start = max(start, at)
            # the marked words are the quotation as it is on the slide, without OCR errors
            quoted = quotes.get((start, end), page[start:end]) if quotes else page[start:end]
            text += esc(clean_ocr(page[at:start])) + " <mark>" + esc(quoted) + "</mark> "
            at = max(at, end)
        out.append(text + esc(clean_ocr(page[at:b])))
    return out


def highlights(slides_html):
    """For each cited page, the paragraphs with the quotations of the citing slides, and the boxes of these quotations."""
    found = {}
    for section in re.findall(r"<section .*?</section>", slides_html, re.S):
        keys = set(re.findall(r'data-k="([\w -]+:\d+)"', section))
        quotes = {re.sub(r"<[^>]+>", "", q) for q in re.findall(r"“([^”]{12,})”", section)}
        for key in keys:
            src, p = key.rsplit(":", 1)
            try:
                text = " ".join(page_text(source_text(src), int(p)).split())
            except Exception:
                continue
            for q in quotes:
                span = find_span(text, q)
                if span:
                    found.setdefault(key, (text, {}))[1][q] = span
    out = {}
    for key, (text, spans) in found.items():
        src, p = key.rsplit(":", 1)
        out[key] = {"paras": marked_paragraphs(text, list(spans.values()), {v: q for q, v in spans.items()}), "boxes": boxes(src, int(p), list(spans))}
    print(f"highlights for {len(out)} pages")
    return out


def manual_highlights():
    """The paragraphs and marks that a reader typed from the page images. They replace the OCR text of a page."""
    path = ROOT / "presentation" / "assets" / "highlights.json"
    return {k: {**v, "manual": True} for k, v in json.loads(path.read_text()).items()} if path.exists() else {}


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
        "villages": villages(), "fees": fee_series(), "volumes": volumes(),
        "graph": graph, "claims": claims, "stats": statistics(graph["nodes"], graph["edges"], edges),
        "pages": write_pages(cited_pages(slides + script, edges)),
        "highlights": {**highlights(slides), **manual_highlights()},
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
