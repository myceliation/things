"""Build data/notable-<group>.json: notable, odd and deep-time places across North America, from Wikidata.

Groups (each a separate file so the page loads only the layers that are turned on):
  food   restaurants, diners, bakeries, delis, breweries, ice cream parlors and the like that have an
         English Wikipedia article; the founding year is kept so the oldest can be found
  weird  roadside attractions, novelty buildings, follies, gravity hills, ossuaries, curiosity cabinets,
         wax and medical museums, visionary environments, haunted houses, sculpture gardens
  gone   ghost towns and drive-in theaters (many are long gone)
  deep   impact craters, meteorite falls, glacial erratics, hoodoos, natural arches, show caves, lava tubes,
         sinkholes, hot springs, geysers, fossil parks, petroglyphs, mounds and stone rows
  repo   archives, herbaria, seed banks and seed libraries, tool libraries, natural-history collections,
         observatories, planetariums, botanical gardens and arboretums

"North America" means items whose country is on the North American continent (Wikidata P30 = Q49),
which takes in Canada, the United States, Mexico, Central America and the Caribbean.

Queries go to the QLever Wikidata endpoint (fast, no key); if it fails, to the Wikidata Query Service.
Wikidata content is CC0. Run: python tools/notable.py [group ...]
"""
import json, pathlib, re, sys, time, urllib.parse, urllib.request, datetime as dt

ROOT = pathlib.Path(__file__).resolve().parent.parent
UA = "things-atlas/1.0 (https://myceliation.github.io/things)"
ENDPOINTS = ["https://qlever.dev/api/wikidata", "https://query.wikidata.org/sparql"]
PREFIX = ("PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX wd: <http://www.wikidata.org/entity/> "
          "PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX schema: <http://schema.org/> ")

# group: (label, {class QID: short label}, needs an English Wikipedia article)
GROUPS = {
    "food": ("Notable food places", {
        # most specific classes first: an item keeps the first class it is found under
        "Q1226318": "diner", "Q11996675": "hot dog stand", "Q1259350": "drive-in restaurant", "Q2785359": "cat café",
        "Q3231410": "delicatessen", "Q1311064": "ice cream parlor", "Q1072166": "tea house", "Q30022": "coffeehouse",
        "Q274393": "bakery", "Q131734": "brewery", "Q11707": "restaurant"}, True),
    "weird": ("Odd and unusual places", {
        "Q14915208": "roadside attraction", "Q548879": "novelty architecture", "Q180174": "folly",
        "Q2086896": "gravity hill", "Q255595": "ossuary", "Q1146002": "cabinet of curiosities", "Q667018": "wax museum",
        "Q3329663": "medical museum", "Q2860356": "visionary environment", "Q545599": "haunted house",
        "Q1759852": "sculpture garden", "Q92304263": "pet cemetery"}, False),
    "gone": ("Ghost towns and drive-in theaters", {"Q74047": "ghost town", "Q786922": "drive-in theater"}, False),
    "deep": ("Deep time: craters, caves, stones and mounds", {
        "Q55818": "impact crater", "Q56458151": "meteorite fall", "Q372934": "glacial erratic", "Q854550": "hoodoo",
        "Q954501": "natural arch", "Q2232001": "show cave", "Q27919": "lava tube", "Q12807180": "sinkhole",
        "Q177380": "hot spring", "Q83471": "geyser", "Q8564897": "fossil park", "Q42195": "petroglyph",
        "Q1584134": "mound", "Q1193753": "stone row", "Q208478": "old-growth forest"}, False),
    "repo": ("Archives, collections and seed banks", {
        "Q272231": "arboretum", "Q166118": "archives", "Q181916": "herbarium", "Q1426613": "seed bank", "Q7445636": "seed library",
        "Q6643412": "tool library", "Q2982911": "natural history collection", "Q62832": "observatory",
        "Q148319": "planetarium", "Q167346": "botanical garden"}, False),
}


def sparql(q):
    err = None
    for ep in ENDPOINTS:
        for i in range(3):
            try:
                url = ep + "?" + urllib.parse.urlencode({"query": PREFIX + q, "format": "json"})
                req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/sparql-results+json"})
                with urllib.request.urlopen(req, timeout=600) as r:
                    return json.loads(r.read().decode())["results"]["bindings"]
            except Exception as ex:
                err = ex; print("  ", ep, "failed:", str(ex)[:100], flush=True); time.sleep(30 * (i + 1))
    raise RuntimeError(err)


PT = re.compile(r"Point\(\s*(-?[\d.]+)\s+(-?[\d.]+)\s*\)", re.I)


def build(group):
    label, classes, wiki = GROUPS[group]
    items = {}
    for qid, cls in classes.items():
        q = f"""SELECT ?i ?l ?coord ?d ?a ?inc WHERE {{
 ?i wdt:P31/wdt:P279* wd:{qid} . ?i wdt:P17 ?k . ?k wdt:P30 wd:Q49 . ?i wdt:P625 ?coord .
 ?i rdfs:label ?l . FILTER(lang(?l) = "en")
 {"" if wiki else "OPTIONAL {"} ?a schema:about ?i ; schema:isPartOf <https://en.wikipedia.org/> . {"" if wiki else "}"}
 OPTIONAL {{ ?i schema:description ?d . FILTER(lang(?d) = "en") }}
 OPTIONAL {{ ?i wdt:P571 ?inc }}
}}"""
        try:
            rows = sparql(q)
        except Exception as ex:
            print(group, cls, "failed:", ex, flush=True); continue
        n0 = len(items)
        for b in rows:
            m = PT.search(b["coord"]["value"])
            if not m: continue
            lon, lat = float(m.group(1)), float(m.group(2))
            if not (5 <= lat <= 84 and -180 <= lon <= -50): continue  # drops overseas territories and other globes
            q_ = b["i"]["value"].rsplit("/", 1)[-1]
            yr = 0
            if "inc" in b:
                mm = re.match(r"-?\d{1,4}", b["inc"]["value"].lstrip("+"))
                yr = int(mm.group(0)) if mm else 0
            art = urllib.parse.unquote(b["a"]["value"].rsplit("/wiki/", 1)[-1]) if "a" in b else ""
            old = items.get(q_)
            if old:
                if yr and (not old[6] or yr < old[6]): old[6] = yr
                continue
            items[q_] = [cls, round(lat, 5), round(lon, 5), b["l"]["value"][:120], q_, art, yr, (b.get("d", {}).get("value") or "")[:140]]
        print(group, cls, len(rows), "rows", len(items) - n0, "new", flush=True)
        time.sleep(3)
    out = ROOT / f"data/notable-{group}.json"
    out.write_text(json.dumps({"built": dt.date.today().isoformat(), "label": label,
                               "fields": ["class", "lat", "lon", "name", "wikidata", "enwiki", "year", "description"],
                               "items": sorted(items.values(), key=lambda x: x[3])}, ensure_ascii=False, separators=(",", ":")))
    print(f"{group}: {len(items)} items, {out.stat().st_size // 1024} KB", flush=True)


if __name__ == "__main__":
    for g in (sys.argv[1:] or list(GROUPS)):
        build(g)
