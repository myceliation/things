"""Check every link in data/things.json and data/centers.json.
Writes data/links.json: {url: {"ok": bool, "code": int|None, "checked": "YYYY-MM-DD"}}.
Run by .github/workflows/links.yml once a week; also safe to run by hand."""
import json, datetime, urllib.request, urllib.error, concurrent.futures, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
urls = set()
for e in json.loads((root / "data/things.json").read_text())["entries"]:
    if e.get("u"): urls.add(e["u"])
cen = json.loads((root / "data/centers.json").read_text())
for c in cen["centers"] + cen["networks"]:
    if c.get("u"): urls.add(c["u"])
today = datetime.date.today().isoformat()
def check(u):
    for method in ("HEAD", "GET"):
        try:
            req = urllib.request.Request(u, method=method, headers={"User-Agent": "Mozilla/5.0 (things link check)"})
            with urllib.request.urlopen(req, timeout=20) as r:
                return u, {"ok": r.status < 400, "code": r.status, "checked": today}
        except urllib.error.HTTPError as err:
            if method == "GET":
                return u, {"ok": err.code in (401, 403, 429), "code": err.code, "checked": today}
        except Exception:
            if method == "GET":
                return u, {"ok": False, "code": None, "checked": today}
with concurrent.futures.ThreadPoolExecutor(8) as ex:
    res = dict(ex.map(check, sorted(urls)))
(root / "data/links.json").write_text(json.dumps(res, indent=1, sort_keys=True))
bad = [u for u, r in res.items() if not r["ok"]]
print(f"{len(res)} links checked, {len(bad)} failing")
for u in bad: print("  FAIL", res[u]["code"], u)
