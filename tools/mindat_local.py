"""Mineral localities from the Mindat API, for the map layer "Mineral localities (Mindat)".

Run on Guy's PC, or anywhere MINDAT_KEY is set. The key is read from the MINDAT_KEY environment
variable, or from api-keys.json two folders up (the Claude hub). It is never written to any output.

Usage: python tools/mindat_local.py ["State or Province" ...]     default: NJ and the states around it

Writes data/notable-mindat.json: for each locality with coordinates, only its type, position, name,
Mindat id and number of chemical elements recorded. No Mindat descriptions are copied; each pin links
to the locality's page on mindat.org. Data from mindat.org and the Hudson Institute of Mineralogy.
"""
import json, os, pathlib, sys, time, urllib.parse, urllib.request, datetime as dt

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data/notable-mindat.json"
REGIONS = sys.argv[1:] or ["New Jersey", "Pennsylvania", "New York", "Delaware", "Maryland", "Connecticut"]


def key():
    k = os.environ.get("MINDAT_KEY")
    if k: return k
    f = ROOT.parent.parent / "api-keys.json"
    if f.exists(): return json.loads(f.read_text(encoding="utf-8")).get("MINDAT_KEY", "")
    return ""


def get(url, k, tries=4):
    for i in range(tries):
        try:
            r = urllib.request.Request(url, headers={"Authorization": "Token " + k, "User-Agent": "things-atlas/1.0"})
            with urllib.request.urlopen(r, timeout=90) as x:
                return json.loads(x.read().decode("utf-8"))
        except Exception as ex:
            if i == tries - 1: raise
            time.sleep(5 * (i + 1))


def main():
    k = key()
    if not k: sys.exit("No MINDAT_KEY found.")
    old = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {"items": [], "regions": {}}
    items = {it[4]: it for it in old.get("items", [])}; regions = old.get("regions", {})
    for reg in REGIONS:
        url = "https://api.mindat.org/v1/localities/?" + urllib.parse.urlencode(
            {"txt": reg + ", USA" if not reg.endswith(("Canada", "Mexico")) else reg, "page_size": 1000,
             "fields": "id,txt,latitude,longitude,elements"})
        n = kept = 0
        while url:
            d = get(url, k)
            for x in d.get("results", []):
                n += 1
                la, lo = x.get("latitude") or 0, x.get("longitude") or 0
                if not la or not lo or reg.split(",")[0] not in x.get("txt", ""): continue
                parts = [p.strip() for p in x["txt"].split(",")]
                name = ", ".join(parts[:-2]) if len(parts) > 2 else x["txt"]      # drop ", State, USA"
                el = len([e for e in (x.get("elements") or "").split("-") if e])
                items[x["id"]] = ["Mineral locality", round(la, 5), round(lo, 5), name[:140], x["id"], parts[-2] if len(parts) > 1 else "", el, ""]
                kept += 1
            url = d.get("next")
            print(f"  {reg}: {n} read, {kept} with coordinates", flush=True)
            time.sleep(1)
        regions[reg] = [dt.date.today().isoformat(), kept]
    OUT.write_text(json.dumps({"built": dt.date.today().isoformat(), "label": "Mineral localities (Mindat)",
        "fields": ["class", "lat", "lon", "name", "mindat id", "state", "elements recorded", ""],
        "source": "mindat.org and the Hudson Institute of Mineralogy", "regions": regions,
        "items": sorted(items.values(), key=lambda i: i[3])}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(len(items), "localities written")


if __name__ == "__main__":
    main()
