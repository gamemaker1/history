"""Make the relief basemap and river lines for the deck's map slides.

Downloads elevation tiles (AWS Terrain Tiles, Terrarium encoding, open data;
cached in presentation/assets/geo/tiles) and Natural Earth 10m river centre-lines,
renders a light shaded-relief image in Web Mercator, and writes
presentation/assets/map.json with the projection and the rivers in pixel space.

    .venv/bin/python presentation/make_map.py
"""
import io, json, math, urllib.request
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
GEO = HERE / "assets" / "geo"
TILES = GEO / "tiles"; TILES.mkdir(parents=True, exist_ok=True)
Z = 9
LON0, LON1, LAT0, LAT1 = 75.55, 79.05, 30.45, 33.45          # study area


def tile_xy(lon, lat, z):
    n = 2 ** z
    x = (lon + 180) / 360 * n
    y = (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n
    return x, y


def fetch(z, x, y):
    f = TILES / f"{z}_{x}_{y}.png"
    if not f.exists():
        url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
        req = urllib.request.Request(url, headers={"User-Agent": "history-course-deck/1.0"})
        f.write_bytes(urllib.request.urlopen(req, timeout=60).read())
    a = np.asarray(Image.open(f).convert("RGB"), dtype=np.float64)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


fx0, fy0 = tile_xy(LON0, LAT1, Z)      # top-left in tile units
fx1, fy1 = tile_xy(LON1, LAT0, Z)      # bottom-right
tx0, ty0, tx1, ty1 = int(fx0), int(fy0), int(fx1), int(fy1)
rows = []
for ty in range(ty0, ty1 + 1):
    rows.append(np.hstack([fetch(Z, tx, ty) for tx in range(tx0, tx1 + 1)]))
dem = np.vstack(rows)
# crop to the study box (pixel units at 256 px per tile)
cx0, cy0 = int((fx0 - tx0) * 256), int((fy0 - ty0) * 256)
cx1, cy1 = int((fx1 - tx0) * 256), int((fy1 - ty0) * 256)
dem = dem[cy0:cy1, cx0:cx1]
H, W = dem.shape
print("dem", W, "x", H, "elev", int(dem.min()), "to", int(dem.max()))

# upsample ×2 for a crisp backdrop
UP = 2
img_dem = np.asarray(Image.fromarray(dem.astype(np.float32)).resize((W * UP, H * UP), Image.BICUBIC))
# hillshade (sun from the north-west)
cell = 40075016.686 * math.cos(math.radians((LAT0 + LAT1) / 2)) / (256 * 2 ** Z) / UP
gy, gx = np.gradient(img_dem, cell)
slope = np.arctan(np.hypot(gx, gy) * 1.6)
aspect = np.arctan2(-gx, gy)
az, alt = math.radians(315), math.radians(42)
shade = np.sin(alt) * np.cos(slope) + np.cos(alt) * np.sin(slope) * np.cos(az - aspect)
shade = np.clip(shade, 0, 1)

# light hypsometric tint: plains → foothills → forest → alpine → rock → snow
stops = [(0, (236, 232, 214)), (600, (225, 228, 200)), (1500, (208, 219, 186)), (2600, (222, 214, 190)),
         (3800, (226, 220, 210)), (4800, (240, 240, 240)), (7000, (252, 252, 252))]
e = img_dem
col = np.zeros(e.shape + (3,))
for (e0, c0), (e1, c1) in zip(stops, stops[1:]):
    m = (e >= e0) & (e < e1)
    t = ((e - e0) / (e1 - e0))[m][:, None]
    col[m] = np.array(c0) * (1 - t) + np.array(c1) * t
col[e >= stops[-1][0]] = stops[-1][1]
col[e < 0] = stops[0][1]
lit = col * (0.55 + 0.55 * shade[..., None])
out = np.clip(lit, 0, 255).astype(np.uint8)
Image.fromarray(out).save(HERE / "assets" / "relief.jpg", quality=84, optimize=True)
PW, PH = W * UP, H * UP
print("relief", PW, "x", PH)


def project(lon, lat):
    x, y = tile_xy(lon, lat, Z)
    return round((x - fx0) * 256 * UP, 1), round((y - fy0) * 256 * UP, 1)


rivers = {}
d = json.load(open(GEO / "ne_10m_rivers_lake_centerlines.geojson"))
for ft in d["features"]:
    name = ft["properties"].get("name")
    if name not in ("Ravi", "Beas", "Sutlej", "Chenab", "Yamuna"):
        continue
    g = ft["geometry"]
    lines = g["coordinates"] if g["type"] == "MultiLineString" else [g["coordinates"]]
    for line in lines:
        pts = [project(x, y) for x, y in line if LON0 - .3 <= x <= LON1 + .3 and LAT0 - .3 <= y <= LAT1 + .3]
        if len(pts) > 1:
            rivers.setdefault(name, []).append(pts)

json.dump({"w": PW, "h": PH, "box": [LON0, LON1, LAT0, LAT1], "z": Z, "up": UP, "fx0": fx0, "fy0": fy0,
           "rivers": rivers}, open(HERE / "assets" / "map.json", "w"))
print("rivers:", {k: len(v) for k, v in rivers.items()})


# ---------------------------------------------------------------- elevation profile for the title slide
# Kangra (winter grazing) → over the Dhauladhar → Brahmaur → over the Pir Panjal → Keylong, Lahaul (summer)
WAY = [("Kangra", 32.10, 76.27), ("Brahmaur", 32.44, 76.53), ("Keylong", 32.57, 77.03)]


def dem_at(lon, lat):
    x, y = tile_xy(lon, lat, Z)
    px, py = (x - fx0) * 256, (y - fy0) * 256
    i, j = int(np.clip(py, 0, H - 1)), int(np.clip(px, 0, W - 1))
    return float(dem[i, j])


def km(a, b):
    la = math.radians((a[1] + b[1]) / 2)
    return math.hypot((b[2] - a[2]) * 111.32 * math.cos(la), (b[1] - a[1]) * 110.57)


profile, marks, dist = [], [], 0.0
for (n0, la0, lo0), (n1, la1, lo1) in zip(WAY, WAY[1:]):
    seg = km((n0, la0, lo0), (n1, la1, lo1))
    pts = []
    for s_ in range(0, 201):
        t = s_ / 200
        e = dem_at(lo0 + (lo1 - lo0) * t, la0 + (la1 - la0) * t)
        pts.append([round(dist + seg * t, 2), round(e)])
    if not marks:
        marks.append([n0, pts[0][0], pts[0][1]])
    peak = max(pts, key=lambda p: p[1])
    marks.append(["Dhauladhar Range" if n0 == "Kangra" else "Pir Panjal Range", peak[0], peak[1]])
    marks.append([n1, pts[-1][0], pts[-1][1]])
    profile += pts if not profile else pts[1:]
    dist += seg
# light smoothing of single-pixel noise
el = np.array([p[1] for p in profile], dtype=float)
el = np.convolve(np.pad(el, 2, mode="edge"), np.ones(5) / 5, mode="valid")
profile = [[p[0], int(e)] for p, e in zip(profile, el)]
m = json.load(open(HERE / "assets" / "map.json"))
m["profile"] = profile; m["marks"] = marks
json.dump(m, open(HERE / "assets" / "map.json", "w"))
print("profile:", len(profile), "points,", round(dist), "km; marks:", marks)
