"""Read the Things Grabber's CSV files and write data/grabbed.json (events) and data/notable-found.json (places).

Usage: python tools/ingest_grabs.py [folder]      default folder: Downloads/things-grab in your home folder

Events keep their name, dates, place, link and a short description, and are placed by ZIP code or map position.
Places keep only their name, position, town and link (no descriptions), since the text belongs to the sites
they came from. Places without coordinates are placed at their town's center when the town can be found.
Events that have ended are dropped; everything else is merged with earlier runs, so running this again is safe.
"""
import csv, datetime as dt, glob, hashlib, json, os, pathlib, re, sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
sys_argv = sys.argv[:]; sys.argv = sys.argv[:1]
import crawl  # classify(), place(), ZIP_RE
sys.argv = sys_argv
try:
    import zipcodes
except ImportError:
    zipcodes = None

ROOT = pathlib.Path(__file__).resolve().parent.parent
TODAY = dt.date.today().isoformat()
LABEL = {"atlas-obscura": "Atlas Obscura", "roadside-america": "Roadside America", "weird-nj": "Weird NJ", "eventbrite-volunteer": "Eventbrite",
         "eventbrite-outdoors": "Eventbrite", "idealist-volunteer": "Idealist", "volunteermatch": "VolunteerMatch", "volunteer-gov": "Volunteer.gov",
         "njcom": "NJ.com", "visitnj": "Visit NJ", "tacf": "American Chestnut Foundation", "allevents": "AllEvents"}
STATES = {"alabama": "AL", "alaska": "AK", "arizona": "AZ", "arkansas": "AR", "california": "CA", "colorado": "CO", "connecticut": "CT", "delaware": "DE",
          "florida": "FL", "georgia": "GA", "hawaii": "HI", "idaho": "ID", "illinois": "IL", "indiana": "IN", "iowa": "IA", "kansas": "KS", "kentucky": "KY",
          "louisiana": "LA", "maine": "ME", "maryland": "MD", "massachusetts": "MA", "michigan": "MI", "minnesota": "MN", "mississippi": "MS", "missouri": "MO",
          "montana": "MT", "nebraska": "NE", "nevada": "NV", "new hampshire": "NH", "new jersey": "NJ", "new mexico": "NM", "new york": "NY",
          "north carolina": "NC", "north dakota": "ND", "ohio": "OH", "oklahoma": "OK", "oregon": "OR", "pennsylvania": "PA", "rhode island": "RI",
          "south carolina": "SC", "south dakota": "SD", "tennessee": "TN", "texas": "TX", "utah": "UT", "vermont": "VT", "virginia": "VA",
          "washington": "WA", "west virginia": "WV", "wisconsin": "WI", "wyoming": "WY"}


def num(v):
    try:
        return round(float(v), 5)
    except (TypeError, ValueError):
        return None


def town_place(addr):
    """'Margate City, New Jersey' or 'Ogden, UT' -> the first ZIP code's center for that town."""
    if not zipcodes or not addr: return {}
    parts = [p.strip() for p in addr.split(",") if p.strip()]
    if len(parts) < 2: return {}
    st = parts[-1]; st = STATES.get(st.lower(), st.upper()[:2])
    town = re.sub(r"\s+(city|township|twp\.?|borough|village)$", "", parts[-2], flags=re.I)
    for name in (parts[-2], town):
        try:
            m = zipcodes.filter_by(city=name.title(), state=st)
        except Exception:
            m = []
        if m:
            return {"lat": round(float(m[0]["lat"]), 4), "lon": round(float(m[0]["long"]), 4), "st": st, "co": m[0]["county"]}
    return {}


def main():
    folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser("~/Downloads/things-grab"))
    files = sorted(glob.glob(str(folder / "*.csv")))
    if not files:
        print("No grabber files in", folder); return
    evf, plf = ROOT / "data/grabbed.json", ROOT / "data/notable-found.json"
    events = {e["id"]: e for e in (json.loads(evf.read_text(encoding="utf-8"))["events"] if evf.exists() else [])}
    places = {p[4]: p for p in (json.loads(plf.read_text(encoding="utf-8"))["items"] if plf.exists() else [])}
    rows = 0
    for f in files:
        with open(f, encoding="utf-8", newline="") as fh:
            for r in csv.DictReader(fh):
                rows += 1
                src = r.get("source", ""); name = re.sub(r"\s+", " ", r.get("name") or "").strip()
                if not name: continue
                lat, lon = num(r.get("lat")), num(r.get("lon"))
                if r.get("kind") == "event" or r.get("start"):
                    d = (r.get("start") or "")[:10]
                    if not re.match(r"\d{4}-\d\d-\d\d$", d): continue
                    d2 = (r.get("end") or "")[:10] or None
                    if (d2 or d) < TODAY: continue
                    tm = r["start"][11:16] if len(r.get("start", "")) >= 16 else None
                    text = name + " " + (r.get("description") or "")
                    c, k = crawl.classify(text, "volunteer" if "volunteer" in src else "talks")
                    if "volunteer" in src and c not in ("volunteer",) and re.search(r"volunteer", text, re.I): c = "volunteer"
                    loc = {}
                    if lat is not None and lon is not None: loc = {"lat": lat, "lon": lon}
                    zm = r.get("zip") or (crawl.ZIP_RE.search(r.get("address", "")) or [None, None])[1]
                    z = crawl.place(zm) if zm else {}
                    loc = {**z, **loc} if z else loc
                    eid = "g" + hashlib.md5((src + name + d + (tm or "")).encode()).hexdigest()[:10]
                    events[eid] = {"id": eid, "n": name[:160], "c": c, "k": k, "d": d, "d2": d2 if d2 and d2 > d else None, "tm": tm,
                                   "loc": ", ".join(x for x in [r.get("venue"), r.get("address")] if x)[:160], "u": r.get("url", ""),
                                   "src": LABEL.get(src, src), "sid": "grab-" + src, "desc": (r.get("description") or "")[:240],
                                   "free": bool(re.search(r"\bfree\b", text, re.I)), **loc}
                else:
                    if lat is None or lon is None:
                        tp = town_place(r.get("address", ""))
                        if not tp: continue
                        lat, lon = tp["lat"], tp["lon"]
                    if not (5 <= lat <= 84 and -180 <= lon <= -50): continue
                    url = r.get("url", "")
                    places[url] = [LABEL.get(src, src), lat, lon, name[:120], url, r.get("address", "")[:80], 0, ""]
    ev = sorted((e for e in events.values() if (e.get("d2") or e["d"]) >= TODAY), key=lambda e: (e["d"], e.get("tm") or "99"))
    evf.write_text(json.dumps({"built": TODAY, "events": ev}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    plf.write_text(json.dumps({"built": TODAY, "label": "Odd places from Atlas Obscura, Roadside America and Weird NJ",
                               "fields": ["source", "lat", "lon", "name", "url", "town", "year", "description"],
                               "items": sorted(places.values(), key=lambda p: p[3])}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(files)} files, {rows} rows: {len(ev)} upcoming events, {len(places)} places")


if __name__ == "__main__":
    main()
