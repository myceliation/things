"""Read the event sources that block GitHub's servers by loading them in Chrome on this PC.

Usage: python tools/grab_local.py [--all] [--only ID,ID] [--show]

The GitHub robot (crawl.py) records each source's result in data/sources-status.json. Sources that answered
403, 405, 429 or 401, or timed out, are usually refusing automated readers rather than broken. This script
loads those sources in a real Chrome window (headless unless --show is given), runs the same parsers as
crawl.py on what Chrome received, and writes the events to a CSV file in _offline/grab/ (one file per day,
kept for review). It then reads every CSV there, and in Downloads/things-grab, into data/grabbed.json with
ingest_grabs.py, so the next push publishes them.

Needs: pip install playwright icalendar recurring-ical-events zipcodes   and Google Chrome.
"""
import csv, datetime as dt, json, pathlib, re, subprocess, sys, time

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
args = sys.argv[1:]; sys.argv = sys.argv[:1]
sys.path.insert(0, str(HERE))
import crawl  # noqa: E402  (same parsers and source list as the robot)

BLOCKED = re.compile(r"HTTP Error (401|403|405|429)|timed out|TimeoutError")
FEEDISH = re.compile(r"\.ics\b|ical|/wp-json/|/api/2/|format=|\.rss|/feed/?$|search\.rss", re.I)


def sources():
    s = json.loads((ROOT / "data/sources.json").read_text(encoding="utf-8"))["sources"]
    have = {x["id"] for x in s}
    extra = ROOT / "data/sources-extra.json"
    if extra.exists():
        s += [x for x in json.loads(extra.read_text(encoding="utf-8"))["sources"] if x["id"] not in have]
    return s


def main():
    from playwright.sync_api import sync_playwright
    stat = json.loads((ROOT / "data/sources-status.json").read_text(encoding="utf-8"))
    only = next((a.split("=", 1)[1] if "=" in a else args[args.index(a) + 1] for a in args if a.startswith("--only")), "")
    want = set(filter(None, only.split(",")))
    todo = [s for s in sources() if s.get("type") != "manual" and (
        s["id"] in want if want else ("--all" in args or BLOCKED.search((stat.get(s["id"]) or {}).get("error") or "")))]
    print(f"{len(todo)} sources to read in Chrome")
    out_dir = ROOT / "_offline/grab"; out_dir.mkdir(parents=True, exist_ok=True)
    out = out_dir / f"pc-crawl-{dt.date.today().isoformat()}.csv"
    cols = ["source", "kind", "name", "start", "end", "venue", "address", "zip", "lat", "lon", "url", "description"]
    rows, report = [], []
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel="chrome", headless="--show" not in args)
        ctx = b.new_context(locale="en-US", viewport={"width": 1300, "height": 900})
        page = ctx.new_page()

        def bget(url, timeout=25):
            if FEEDISH.search(url):
                r = ctx.request.get(url, timeout=timeout * 1000)
                if r.status >= 400: raise Exception(f"HTTP Error {r.status}")
                return r.status, r.headers.get("content-type", ""), r.text()
            r = page.goto(url, timeout=timeout * 1000, wait_until="domcontentloaded")
            if r is None or r.status >= 400: raise Exception(f"HTTP Error {r.status if r else 'none'}")
            ct = r.headers.get("content-type", "")
            if "html" in ct:
                page.wait_for_timeout(1800)
                return r.status, ct, page.content()
            return r.status, ct, r.text()

        crawl.get = bget
        for s in todo:
            t0 = time.time()
            try:
                _, evs, rss, st = crawl.run(s)
            except Exception as e:
                evs, st = [], {"ok": False, "error": f"{type(e).__name__}: {str(e)[:80]}"}
            n = 0
            for e in evs:
                if not e.get("n") or crawl.SKIP.search(e["n"]): continue
                start = e["d"] + ("T" + e["tm"] if e.get("tm") else "")
                zm = crawl.ZIP_RE.search(e.get("loc", ""))
                rows.append({"source": s["name"], "kind": "event", "name": e["n"], "start": start, "end": e.get("d2") or "",
                             "venue": "", "address": e.get("loc", ""), "zip": "" if zm else (s.get("zip") or ""), "lat": "", "lon": "",
                             "url": e.get("u") or s.get("home", ""), "description": (e.get("desc") or "")[:240]})
                n += 1
            report.append((s["id"], n, st.get("method") or (st.get("error") or "")[:50], round(time.time() - t0)))
            print(f"  {s['id']:45} {n:4}  {report[-1][2]}")
        b.close()
    with open(out, "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=cols); w.writeheader(); w.writerows(rows)
    print(f"{len(rows)} events from {sum(1 for r in report if r[1])} of {len(report)} sources -> {out}")
    subprocess.run([sys.executable, str(HERE / "ingest_grabs.py"), str(out_dir)], check=False)


if __name__ == "__main__":
    main()
