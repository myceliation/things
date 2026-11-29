"""Fill in map position and drive times for entries that have a "zip" but no "lat".
Needs: pip install zipcodes
Usage: python tools/add_coords.py   (edits data/things.json in place)"""
import json, math, pathlib, zipcodes
root = pathlib.Path(__file__).resolve().parent.parent
p = root / "data/things.json"
data = json.loads(p.read_text())
def km(a, b):
    la1, lo1, la2, lo2 = map(math.radians, [*a, *b])
    h = math.sin((la2-la1)/2)**2 + math.cos(la1)*math.cos(la2)*math.sin((lo2-lo1)/2)**2
    return 2*6371*math.asin(math.sqrt(h))
n = 0
for i, e in enumerate(data["entries"]):
    e["id"] = i
    if e.get("zip") and "lat" not in e:
        m = zipcodes.matching(e["zip"])
        if not m: print("unknown ZIP", e["zip"], e["n"]); continue
        m = m[0]; e["lat"], e["lon"] = round(float(m["lat"]), 4), round(float(m["long"]), 4)
        e["st"], e["co"] = m["state"], m["county"]
        n += 1
p.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
print(f"added coordinates to {n} entries; ids renumbered")
