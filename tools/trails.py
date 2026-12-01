"""Build data/trails.json: every mapped trail in the site's region, from OpenStreetMap.

Collects:
  - route relations for hiking, foot, horse, mountain bike and paddling, plus bicycle routes
    that are trails rather than road routes (names with Trail, Greenway, Towpath, Rail, Path,
    Canal, Rail-Trail or Line), and
  - named paths and bridleways, and named footways, cycleways and tracks whose name marks them
    as a trail, that are not already part of a route relation.
Geometry is simplified (about 25 m tolerance) and stored as delta-encoded integers.

The crawl workflow runs this once a month (it skips the download if trails.json is newer than
--max-age days). Data (c) OpenStreetMap contributors, available under the Open Database License.
"""
import json, math, re, sys, time, pathlib, argparse, hashlib, datetime as dt, urllib.request, urllib.parse

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data/trails.json"
API = ["https://overpass-api.de/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]
UA = "things-atlas trail map (https://myceliation.github.io/things)"
Q = 10000          # coordinate quantization: 1e-4 degree, about 11 m
EPS = 0.00025      # simplification tolerance in degrees (about 25 m)
TRAILY = re.compile(r"\b(trail|greenway|towpath|path|boardwalk|loop|rail|line|walk|promenade|esplanade|canal|connector|spur|blaze|traverse)\b", re.I)
BIKE_TRAIL = re.compile(r"\b(trail|greenway|towpath|rail|path|canal|line|park)\b", re.I)

def bbox():
    g = json.loads((ROOT / "data/counties.json").read_text())["c"]
    xs, ys = [], []
    def walk(c):
        if isinstance(c[0], (int, float)):
            xs.append(c[0]); ys.append(c[1])
        else:
            for x in c: walk(x)
    for f in g["features"]: walk(f["geometry"]["coordinates"])
    return min(ys), min(xs), max(ys), max(xs)

CACHE = None  # optional folder of saved Overpass answers, so an interrupted run can resume

def overpass(q, tries=4):
    if CACHE:
        cf = CACHE / (hashlib.sha1(q.encode()).hexdigest() + ".json")
        if cf.exists():
            return json.loads(cf.read_text())
    res = _overpass(q, tries)
    if CACHE:
        cf.write_text(json.dumps(res))
    return res

def _overpass(q, tries=4):
    data = urllib.parse.urlencode({"data": q}).encode()
    err = None
    for i in range(tries):
        url = API[i % len(API)]
        try:
            req = urllib.request.Request(url, data=data, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=400) as r:
                return json.loads(r.read().decode())
        except Exception as e:
            err = e; time.sleep(20 * (i + 1))
    raise RuntimeError(f"Overpass failed: {err}")

def rdp(pts, eps):
    if len(pts) < 3: return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1; n = math.hypot(dx, dy) or 1e-12
    dmax, idx = 0, 0
    for i in range(1, len(pts) - 1):
        d = abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / n
        if d > dmax: dmax, idx = d, i
    if dmax <= eps: return [pts[0], pts[-1]]
    return rdp(pts[:idx + 1], eps)[:-1] + rdp(pts[idx:], eps)

def km(line):
    t = 0
    for (a, b), (c, d) in zip(line, line[1:]):
        x = math.radians(c - a) * math.cos(math.radians((b + d) / 2)); y = math.radians(d - b)
        t += 6371 * math.hypot(x, y)
    return t

def enc(line):
    q = [(round(x * Q), round(y * Q)) for x, y in line]
    out, px, py = [], 0, 0
    for x, y in q:
        if out and x == px and y == py: continue
        out += [x - px, y - py]; px, py = x, y
    return out

def frange(a, b, step):
    v = a
    while v < b:
        yield v; v += step

def kind_of(tags):
    r = tags.get("route")
    if r in ("hiking", "foot"): return "hike"
    if r in ("bicycle", "mtb"): return "bike"
    if r == "horse": return "horse"
    if r == "canoe": return "paddle"
    h = tags.get("highway")
    if h == "cycleway" or tags.get("bicycle") == "designated": return "bike"
    if h == "bridleway": return "horse"
    return "path"

def main():
    global CACHE
    ap = argparse.ArgumentParser(); ap.add_argument("--max-age", type=int, default=0)
    ap.add_argument("--cache", help="folder for saved Overpass answers (lets a stopped run resume)")
    ap.add_argument("--bbox", help="south,west,north,east instead of the site region (for testing)")
    a = ap.parse_args()
    if a.cache:
        CACHE = pathlib.Path(a.cache); CACHE.mkdir(parents=True, exist_ok=True)
    if a.max_age and OUT.exists():
        try:
            built = dt.date.fromisoformat(json.loads(OUT.read_text())["built"])
            if (dt.date.today() - built).days < a.max_age:
                print(f"trails.json built {built}; skipping (max age {a.max_age} days)"); return
        except Exception:
            pass
    s, w, n, e = [float(x) for x in a.bbox.split(",")] if a.bbox else bbox()
    feats, member_ways = [], set()

    # 1. route relations, in half-degree tiles (a whole-region query is too slow); duplicates are merged by id
    seen = set()
    for y in frange(s, n, 0.5):
        for x in frange(w, e, 0.5):
            bb = f"{y},{x},{min(y + 0.5, n)},{min(x + 0.5, e)}"
            try:
                rel = overpass(f'[out:json][timeout:180];relation["type"="route"]["route"~"^(hiking|foot|horse|mtb|canoe|bicycle)$"]({bb});out geom;')
            except Exception as ex:
                print("relations", bb, "failed:", ex, flush=True); continue
            print("relations", bb, len(rel["elements"]), flush=True)
            for r in rel["elements"]:
                if r["id"] in seen: continue
                seen.add(r["id"])
                t = r.get("tags", {}); name = t.get("name") or t.get("ref")
                if not name: continue
                if t.get("route") == "bicycle" and not BIKE_TRAIL.search(name): continue
                lines = []
                for m in r.get("members", []):
                    if m.get("type") == "way" and m.get("geometry"):
                        member_ways.add(m["ref"])
                        lines.append([(p["lon"], p["lat"]) for p in m["geometry"]])
                if not lines: continue
                feats.append({"n": name, "t": kind_of(t), "c": t.get("colour", ""), "o": t.get("operator", ""), "r": r["id"], "lines": lines,
                              "net": t.get("network", ""), "d": (t.get("description") or "")[:200]})
    print(len(feats), "route relations", flush=True)

    # 2. named ways, tile by tile
    groups = {}
    step = 0.5
    y = s
    while y < n:
        x = w
        while x < e:
            bb = f"{y},{x},{min(y + step, n)},{min(x + step, e)}"
            q = (f'[out:json][timeout:180];('
                 f'way["highway"~"^(path|bridleway)$"]["name"]["access"!~"^(private|no)$"]({bb});'
                 f'way["highway"~"^(footway|cycleway|track)$"]["name"]["footway"!~"^(sidewalk|crossing)$"]["access"!~"^(private|no)$"]({bb});'
                 f');out geom tags;')
            try:
                res = overpass(q)
            except Exception as ex:
                print("tile", bb, "failed:", ex, flush=True); x += step; continue
            print("tile", bb, len(res["elements"]), "ways", flush=True)
            for wy in res["elements"]:
                if wy["id"] in member_ways or not wy.get("geometry"): continue
                t = wy.get("tags", {}); name = t["name"]
                if t.get("highway") in ("footway", "cycleway", "track") and not TRAILY.search(name): continue
                pts = [(p["lon"], p["lat"]) for p in wy["geometry"]]
                cx, cy = pts[len(pts) // 2]
                key = (name.lower(), round(cx, 1), round(cy, 1))
                gr = groups.setdefault(key, {"n": name, "t": kind_of(t), "c": t.get("trail_blazed:colour", t.get("colour", "")), "o": t.get("operator", ""), "w": wy["id"], "lines": []})
                gr["lines"].append(pts)
            if not CACHE or not res.get("_cached"): time.sleep(1)
            x += step
        y += step
    feats += list(groups.values())
    print(len(groups), "named path groups")

    out, same = [], {}
    for f in feats:
        lines = [rdp(l, EPS) for l in f.pop("lines")]
        length = sum(km(l) for l in lines)
        g = [enc(l) for l in lines if len(l) > 1]
        if not g or length < (0.3 if "w" in f else 0.05): continue
        f["km"] = round(length, 1); f["g"] = g
        # one trail is often mapped as separate hiking, bike and horse routes over the same ground: keep one, list the uses
        key = (f["n"].lower(), f["km"])
        if key in same:
            first = same[key]
            if f["t"] != first["t"] and f["t"] not in first.setdefault("also", []): first["also"].append(f["t"])
            continue
        f = {k: v for k, v in f.items() if v not in ("", None)}
        same[key] = f; out.append(f)
    out.sort(key=lambda f: -f["km"])
    OUT.write_text(json.dumps({"built": dt.date.today().isoformat(), "q": Q,
                               "attribution": "Trail data (c) OpenStreetMap contributors, ODbL",
                               "f": out}, ensure_ascii=False, separators=(",", ":")))
    print(f"{len(out)} trails written, {OUT.stat().st_size // 1024} KB")

if __name__ == "__main__":
    main()
