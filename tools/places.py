"""Build the map's place and trail layer for North America from OpenStreetMap, one 1-degree cell at a time.

Each run fetches the cells that have never been fetched (nearest to the seed point first), then the
oldest ones, until its time budget runs out. A full pass over the continent takes many daily runs;
after that, each run refreshes the oldest cells, so every cell is renewed every few months.

Output:
  data/cells/<lat>_<lon>.json   one file per non-empty cell, named by its south-west corner
      {"b": built date, "p": [[code, lat, lon, name, osm id, extra], ...], "t": [trail, ...]}
      extra is {"w": website, "h": opening hours, "s": sport} with empty keys left out.
      A trail is {"n", "t", "c", "o", "r" or "w", "g"} as in tools/trails.py, clipped to the cell.
  data/cells/index.json          {"built", "cells": {"<lat>_<lon>": [built, places, trails]}}

Place codes are listed in CODES below; the page has the same list. Data (c) OpenStreetMap
contributors, under the Open Database License.

Usage:
  python tools/places.py                       # default: 50-minute budget
  python tools/places.py --minutes 300         # longer run
  python tools/places.py --cell 40_-75         # one cell (testing)
"""
import argparse, json, math, pathlib, re, sys, time, datetime as dt

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import trails as T  # reuse Overpass access, simplification and encoding

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIR = ROOT / "data/cells"
INDEX = DIR / "index.json"
SEED = (40.2, -74.5)                  # fill order starts here and spreads outward
LAT = (7, 84)                          # North America, Central America and the Caribbean
LON = (-170, -52)
MAX_AGE = 120                          # days before a cell is refreshed
VER = 2                                # raise when place types are added; older cells are rebuilt first (2: food shops)

CODES = {  # code: label (kept in step with PLC in assets/app.js)
    "park": "Parks and preserves", "trailhead": "Trailheads", "climb": "Climbing", "gym": "Gyms and fitness",
    "sport": "Sports: rinks, archery, fencing, disc golf, rowing and more", "paddle": "Boat and paddle launches",
    "camp": "Campgrounds", "view": "Viewpoints, waterfalls, caves and springs", "geo": "Outcrops and fossil sites",
    "arch": "Archaeological sites", "museum": "Museums and galleries", "zoo": "Zoos and aquariums",
    "sight": "Attractions and oddities", "cafe": "Cafés", "catcafe": "Cat, board-game and book cafés",
    "lib": "Libraries", "archive": "Archives", "seed": "Seed banks, seed and tool libraries",
    "bookcase": "Little free libraries", "hack": "Hackerspaces and makerspaces", "books": "Bookshops",
    "thrift": "Thrift, charity and antique shops", "hobby": "Game, comic, record and hobby shops", "coop": "Co-ops",
    "market": "Markets", "bakery": "Bakeries and patisseries", "sweets": "Chocolate and candy shops", "ice": "Ice cream",
    "world": "World food markets: Asian, Indian, Latin and more", "foodshop": "Specialty food: cheese, spices, tea, delis, farm shops",
    "comm": "Community and arts centres", "garden": "Gardens", "obs": "Observatories and planetariums",
}

NICHE_SPORT = r"climbing|archery|fencing|skateboard|rowing|canoe|kayak|curling|shooting|equestrian|disc_golf|parkour|judo|karate|martial_arts|boxing|ice_skating|ice_hockey|sailing|scuba_diving|table_tennis|chess|billiards|bowling|10pin|roller_skating|free_flying|gymnastics|yoga|swimming|orienteering"
CO_OP = re.compile(r"\bco-?op\b|\bcooperative\b|\bco-operative\b", re.I)
CAT_CAFE = re.compile(r"\bcat\b|\bcats\b|kitty|meow|purr|feline|board ?game|game caf|\bgames\b|book ?caf|books", re.I)
GROCER = "supermarket|convenience|greengrocer|grocery|food|butcher|seafood|frozen_food|general|deli|spices|health_food"
WORLD_RX = (r"asian|oriental|chinese|china|hong kong|korean|japan|nippon|thai|viet|filipin|pinoy|india|desi|patel|apna|subzi|bombay|punjab|"
            r"pakistan|bangla|masala|halal|kosher|mexican|latin|hispan|carnicer|tienda|mercado|supermercado|polish|polski|russian|"
            r"european|italian|salumeria|greek|turkish|middle east|mediterran|persian|arab|african|caribbean|jamaican|west indian|"
            r"international|world market|global food|h mart|99 ranch|mitsuwa|kam man|lotte")
WORLD = re.compile(WORLD_RX, re.I)
REGION = [("East Asian", r"chinese|china|hong kong|korean|japan|nippon|h mart|99 ranch|mitsuwa|kam man|lotte|sushi|ramen"),
          ("Southeast Asian", r"thai|viet|filipin|pinoy|indonesia|malay"), ("South Asian", r"india|desi|patel|apna|subzi|bombay|punjab|pakistan|bangla|masala|nepal|sri lanka"),
          ("Latin American", r"mexican|latin|hispan|carnicer|tienda|mercado|peru|colombia|brazil|salvador|dominican"),
          ("Eastern European", r"polish|polski|russian|ukrain|european|baltic|romanian|balkan"),
          ("Mediterranean and Middle Eastern", r"italian|salumeria|greek|turkish|middle east|mediterran|persian|arab|leban|halal|kosher|israeli"),
          ("African and Caribbean", r"african|caribbean|jamaican|west indian|ethiopia|nigeria|haiti"), ("Asian", r"asian|oriental")]
GENERIC_CUISINE = {"", "american", "regional", "burger", "pizza", "sandwich", "coffee_shop", "ice_cream", "donut", "bagel", "chicken", "deli", "local"}
SPECIALTY = ("cheese", "deli", "spices", "tea", "coffee", "farm", "pasta", "seafood", "health_food", "honey", "nuts")


def world_region(t):
    """Which part of the world a food shop sells from, read from its cuisine/origin tags and its name; '' if none."""
    hay = " ".join((t.get("cuisine", ""), t.get("origin", ""), t.get("name", ""))).replace("_", " ")
    for label, rx in REGION:
        if re.search(rx, hay, re.I): return label
    cu = {c.strip() for c in t.get("cuisine", "").split(";")} - GENERIC_CUISINE
    if cu or t.get("origin"): return (t.get("origin") or sorted(cu)[0]).replace("_", " ").capitalize()[:40]
    return "International" if WORLD.search(t.get("name", "")) else ""


SEEDNAME = re.compile(r"seed (bank|library|vault|exchange)|tool library|library of things|tool lending", re.I)


def q_places(bb):
    return (f'[out:json][timeout:300][maxsize:536870912];('
            f'nwr["leisure"~"^(park|nature_reserve|fitness_centre|sports_centre|ice_rink|disc_golf_course|hackerspace|garden|bird_hide)$"]["name"]({bb});'
            f'nwr["boundary"~"^(protected_area|national_park)$"]["name"]({bb});'
            f'nwr["highway"="trailhead"]({bb});'
            f'nwr["sport"~"{NICHE_SPORT}"]["name"]({bb});'
            f'nwr["tourism"~"^(museum|gallery|zoo|aquarium|attraction|viewpoint|camp_site|theme_park)$"]["name"]({bb});'
            f'nwr["amenity"~"^(cafe|library|archive|arts_centre|community_centre|marketplace|planetarium|public_bookcase|toy_library)$"]({bb});'
            f'nwr["office"="archive"]({bb});'
            f'nwr["shop"~"^(books|second_hand|charity|antiques|games|music|comic|hobby|model|collector)$"]["name"]({bb});'
            f'nwr["shop"]["name"~"co-?op|cooperative",i]({bb});'
            f'nwr["shop"~"^(bakery|pastry|chocolate|confectionery|ice_cream|cheese|deli|spices|tea|coffee|farm|pasta|seafood|health_food|honey|nuts)$"]["name"]({bb});'
            f'nwr["amenity"="ice_cream"]["name"]({bb});'
            f'nwr["shop"~"^({GROCER})$"]["name"]["cuisine"]({bb});'
            f'nwr["shop"~"^({GROCER})$"]["name"]["origin"]({bb});'
            f'nwr["shop"~"^({GROCER})$"]["name"~"{WORLD_RX}",i]({bb});'
            f'nwr["name"~"seed (bank|library|vault)|tool library|library of things",i]({bb});'
            f'nwr["man_made"="observatory"]["name"]({bb});'
            f'nwr["historic"="archaeological_site"]({bb});'
            f'nwr["geological"]({bb});'
            f'nwr["natural"~"^(cave_entrance|hot_spring|arch|sinkhole)$"]({bb});'
            f'nwr["waterway"="waterfall"]["name"]({bb});'
            f'nwr["canoe"="put_in"]({bb});'
            f');out center tags qt;')


def q_routes(bb):
    return (f'[out:json][timeout:300];relation["type"="route"]["route"~"^(hiking|foot|horse|mtb|canoe|bicycle)$"]({bb});'
            f'out geom({bb}) tags;')


def q_paths(bb):
    return (f'[out:json][timeout:300];('
            f'way["highway"~"^(path|bridleway)$"]["name"]["access"!~"^(private|no)$"]({bb});'
            f'way["highway"~"^(footway|cycleway|track)$"]["name"]["footway"!~"^(sidewalk|crossing)$"]["access"!~"^(private|no)$"]({bb});'
            f');out geom({bb}) tags;')


def code_of(t):
    """Pick one code for an element from its tags, most specific first."""
    lei, am, tou, shop, sport = t.get("leisure", ""), t.get("amenity", ""), t.get("tourism", ""), t.get("shop", ""), t.get("sport", "")
    name = t.get("name", "")
    if SEEDNAME.search(name) or am == "toy_library": return "seed"
    if lei == "hackerspace": return "hack"
    if "climbing" in sport: return "climb"
    if am == "cafe":
        return "catcafe" if (t.get("cafe") in ("cat", "board_game") or CAT_CAFE.search(name)) else "cafe"
    if am == "library": return "lib"
    if am == "archive" or t.get("office") == "archive": return "archive"
    if am == "public_bookcase": return "bookcase"
    if am in ("planetarium",) or t.get("man_made") == "observatory": return "obs"
    if am in ("arts_centre", "community_centre"): return "comm"
    if am == "marketplace": return "market"
    if shop and CO_OP.search(name): return "coop"
    if shop in ("bakery", "pastry"): return "bakery"
    if shop in ("chocolate", "confectionery"): return "sweets"
    if am == "ice_cream" or shop == "ice_cream": return "ice"
    if shop in GROCER.split("|") and world_region(t): return "world"
    if shop in SPECIALTY: return "foodshop"
    if shop == "books": return "books"
    if shop in ("second_hand", "charity", "antiques"): return "thrift"
    if shop in ("games", "music", "comic", "hobby", "model", "collector"): return "hobby"
    if tou in ("museum", "gallery"): return "museum"
    if tou in ("zoo", "aquarium"): return "zoo"
    if tou == "camp_site": return "camp"
    if tou == "viewpoint" or t.get("waterway") == "waterfall" or t.get("natural") in ("cave_entrance", "hot_spring", "arch", "sinkhole"): return "view"
    if t.get("geological"): return "geo"
    if t.get("historic") == "archaeological_site": return "arch"
    if t.get("highway") == "trailhead": return "trailhead"
    if t.get("canoe") == "put_in": return "paddle"
    if lei == "fitness_centre": return "gym"
    if lei in ("sports_centre", "ice_rink", "disc_golf_course") or sport: return "sport"
    if lei == "garden": return "garden"
    if lei in ("park", "nature_reserve", "bird_hide") or t.get("boundary") in ("protected_area", "national_park"): return "park"
    if tou in ("attraction", "theme_park"): return "sight"
    return None


def shop_kind(t):
    k = {"pastry": "patisserie", "chocolate": "chocolate", "confectionery": "candy", "health_food": "health food", "farm": "farm shop"}.get(t.get("shop", ""), t.get("shop", ""))
    cu = t.get("cuisine", "").replace("_", " ").replace(";", ", ")
    return (k + (" · " + cu if cu and cu not in GENERIC_CUISINE else ""))[:60] if k not in ("bakery", "") or cu else (cu[:60] if cu not in GENERIC_CUISINE else "")


def query(qf, s, w, n, e, depth=0):
    """Run one query over a box; if it fails (too big or too slow), split the box in four and merge."""
    try:
        return T.overpass(qf(f"{s},{w},{n},{e}"), tries=2 if depth < 2 else 4).get("elements", [])
    except Exception as ex:
        if depth >= 2: raise
        print("  splitting", f"{s},{w},{n},{e}", "after:", str(ex)[:80], flush=True)
        ms, mw = (s + n) / 2, (w + e) / 2
        out = []
        for a, b, c, d in ((s, w, ms, mw), (s, mw, ms, e), (ms, w, n, mw), (ms, mw, n, e)):
            out += query(qf, a, b, c, d, depth + 1)
        return out


def fetch_cell(lat, lon, size=1):
    box = (lat, lon, lat + size, lon + size)
    places, seen = [], set()
    for el in query(q_places, *box):
        t = el.get("tags", {})
        c = el.get("center") or ({"lat": el["lat"], "lon": el["lon"]} if "lat" in el else None)
        if not c: continue
        if "attraction" in t and t.get("tourism") != "museum": continue  # rides and pens inside parks and zoos
        code = code_of(t)
        if not code: continue
        name = t.get("name") or {"trailhead": "Trailhead", "bookcase": "Little free library", "paddle": "Boat or paddle launch",
                                 "geo": t.get("geological", "").replace("_", " ").capitalize() or "Outcrop",
                                 "arch": "Archaeological site", "view": "Viewpoint"}.get(code)
        if not name: continue
        oid = el["type"][0] + str(el["id"])
        if oid in seen: continue
        seen.add(oid)
        ex = {}
        web = t.get("website") or t.get("contact:website") or t.get("url")
        if web: ex["w"] = web[:200]
        if t.get("opening_hours"): ex["h"] = t["opening_hours"][:120]
        sport = t.get("sport")
        if sport and code in ("sport", "climb", "gym"): ex["s"] = sport[:60]
        if code == "world": ex["s"] = world_region(t)
        elif code in ("foodshop", "bakery", "sweets") and shop_kind(t): ex["s"] = shop_kind(t)
        if t.get("fee"): ex["f"] = t["fee"][:30]
        if t.get("operator"): ex["o"] = t["operator"][:80]
        row = [code, round(c["lat"], 5), round(c["lon"], 5), name[:120], oid]
        if ex: row.append(ex)
        places.append(row)

    feats, member_ways, seen_r = [], set(), set()
    for r in query(q_routes, *box):
        t = r.get("tags", {}); name = t.get("name") or t.get("ref")
        if not name: continue
        if t.get("route") == "bicycle" and not T.BIKE_TRAIL.search(name): continue
        lines = []
        if r["id"] in seen_r:  # same route returned by two quarter boxes: add its lines to the first copy
            prev = next(f for f in feats if f.get("r") == r["id"])
        else:
            prev = None; seen_r.add(r["id"])
        for m in r.get("members", []):
            if m.get("type") == "way" and m.get("geometry"):
                member_ways.add(m["ref"])
                pts = [(p["lon"], p["lat"]) for p in m["geometry"] if p]
                if len(pts) > 1: lines.append(pts)
        if prev is not None:
            prev["lines"] += lines
        elif lines:
            feats.append({"n": name, "t": T.kind_of(t), "c": t.get("colour", ""), "o": t.get("operator", ""), "r": r["id"], "lines": lines})
    groups = {}
    for wy in query(q_paths, *box):
        if wy["id"] in member_ways or not wy.get("geometry"): continue
        t = wy.get("tags", {}); name = t["name"]
        if t.get("highway") in ("footway", "cycleway", "track") and not T.TRAILY.search(name): continue
        pts = [(p["lon"], p["lat"]) for p in wy["geometry"] if p]
        if len(pts) < 2: continue
        cx, cy = pts[len(pts) // 2]
        key = (name.lower(), round(cx, 1), round(cy, 1))
        g = groups.setdefault(key, {"n": name, "t": T.kind_of(t), "c": t.get("trail_blazed:colour", t.get("colour", "")),
                                    "o": t.get("operator", ""), "w": wy["id"], "lines": []})
        g["lines"].append(pts)
    feats += groups.values()
    trails = []
    for f in feats:
        lines = [T.rdp(l, T.EPS) for l in f.pop("lines")]
        length = sum(T.km(l) for l in lines)
        g = [T.enc(l) for l in lines if len(l) > 1]
        if not g or length < (0.3 if "w" in f else 0.05): continue
        f["km"] = round(length, 1); f["g"] = g
        trails.append({k: v for k, v in f.items() if v not in ("", None)})
    return places, trails


def all_cells():
    cells = [(la, lo) for la in range(LAT[0], LAT[1]) for lo in range(LON[0], LON[1])]
    def dist(c):
        la, lo = c[0] + .5, c[1] + .5
        return math.hypot(la - SEED[0], (lo - SEED[1]) * math.cos(math.radians(la)))
    return sorted(cells, key=dist)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--minutes", type=float, default=50)
    ap.add_argument("--cell", help="one cell, e.g. 40_-75")
    ap.add_argument("--cache", help="folder for saved Overpass answers")
    a = ap.parse_args()
    if a.cache:
        T.CACHE = pathlib.Path(a.cache); T.CACHE.mkdir(parents=True, exist_ok=True)
    DIR.mkdir(parents=True, exist_ok=True)
    idx = json.loads(INDEX.read_text()) if INDEX.exists() else {"cells": {}}
    today = dt.date.today()
    if a.cell:
        todo = [tuple(int(x) for x in a.cell.split("_"))]
    else:
        order = all_cells()
        ver = lambda c: (idx["cells"][f"{c[0]}_{c[1]}"] + [1])[3]
        new = [c for c in order if f"{c[0]}_{c[1]}" not in idx["cells"] or ver(c) < VER]  # nearest first, so the home region gets new types first
        old = sorted((c for c in order if f"{c[0]}_{c[1]}" in idx["cells"] and ver(c) >= VER
                      and (today - dt.date.fromisoformat(idx["cells"][f"{c[0]}_{c[1]}"][0])).days >= MAX_AGE),
                     key=lambda c: idx["cells"][f"{c[0]}_{c[1]}"][0])
        todo = new + old
    t0, done = time.time(), 0
    for la, lo in todo:
        if not a.cell and time.time() - t0 > a.minutes * 60: break
        key = f"{la}_{lo}"
        try:
            places, trails = fetch_cell(la, lo)
        except Exception as ex:
            print(key, "failed:", ex, flush=True); time.sleep(30); continue
        f = DIR / f"{key}.json"
        if places or trails:
            f.write_text(json.dumps({"b": today.isoformat(), "p": places, "t": trails}, ensure_ascii=False, separators=(",", ":")))
        elif f.exists():
            f.unlink()
        idx["cells"][key] = [today.isoformat(), len(places), len(trails), VER]
        done += 1
        print(key, len(places), "places", len(trails), "trails", f"{f.stat().st_size // 1024} KB" if f.exists() else "", flush=True)
        if done % 10 == 0:
            INDEX.write_text(json.dumps({"built": today.isoformat(), "q": T.Q, "cells": idx["cells"]}, separators=(",", ":")))
        time.sleep(2)
    idx["built"] = today.isoformat(); idx["q"] = T.Q
    INDEX.write_text(json.dumps(idx, separators=(",", ":")))
    full = sum(1 for v in idx["cells"].values() if v[1] or v[2])
    print(f"{done} cells this run; {len(idx['cells'])} cells checked so far; {full} have places or trails")


if __name__ == "__main__":
    main()
