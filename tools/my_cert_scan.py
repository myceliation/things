"""Personal certificate scan for /me. Run on Guy's PC (it reads the omega-job-search folder), not on GitHub.
Usage: python tools/my_cert_scan.py [path to omega-job-search]
Reads the job postings omega-job-search saved (USAJOBS results, fetched page by page, and the Rutgers postings
inbox, filtered to field, nature and education roles), counts how many name each certificate, and whether
as required or preferred. Writes data/cert-demand-me.json with counts only: no employer names or titles,
so /me shows the goal (which certificates to get) and not where Guy applied."""
import csv, json, re, sys, os, datetime, concurrent.futures as cf
sys.path.insert(0, os.path.dirname(__file__))
# cert_demand.py runs its NAAEE scan on import, so load only its shared definitions (everything before scan())
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "cert_demand.py"), encoding="utf-8").read().split("def scan(")[0]
exec(_src)

OMEGA = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "..", "..", "omega-job-search")
FIELD = re.compile(r"natural|naturalist|park|field|environment|ecolog|biolog|wildlife|forest|conserv|educat|interpret|"
                   r"museum|garden|horticult|technician|steward|ranger|fish|marine|geolog|archaeolog|outdoor|camp|trail|seasonal", re.I)

def tally(text_):
    hits = {}
    for name, rx in CERTS.items():
        m = list(re.finditer(rx, text_, re.I))
        if not m: continue
        win = " ".join(text_[max(0, x.start() - 250):x.end() + 250] for x in m)
        hits[name] = "required" if REQ.search(win) else ("preferred" if PREF.search(win) else "named")
    return hits

def main():
    texts = []
    tsv = os.path.join(OMEGA, "inbox", "rutgers-postings.tsv")
    if os.path.exists(tsv):
        for r in csv.DictReader(open(tsv, encoding="utf-8", errors="ignore"), delimiter="\t"):
            if FIELD.search(r.get("Title", "")): texts.append(r.get("Details", ""))
    usa = os.path.join(OMEGA, "results", "usajobs.csv")
    links = []
    if os.path.exists(usa):
        links = [r["link"] for r in csv.DictReader(open(usa, encoding="utf-8-sig")) if r.get("link")]
    with cf.ThreadPoolExecutor(12) as ex:
        for _, body in ex.map(text, links):
            if body: texts.append(body)
    n = len(texts); cnt = {k: {"postings": 0, "required": 0, "preferred": 0} for k in CERTS}
    for t in texts:
        for name, how in tally(t).items():
            cnt[name]["postings"] += 1
            if how in ("required", "preferred"): cnt[name][how] += 1
    items = sorted(({"cert": k, **v, "share": round(100 * v["postings"] / n) if n else 0} for k, v in cnt.items() if v["postings"]),
                   key=lambda x: -x["postings"])
    out = {"built": datetime.date.today().isoformat(), "postings": n, "items": items,
           "note": "Counts from job postings saved by omega-job-search (USAJOBS and Rutgers field, nature and education roles)."}
    base = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
    try: where = {x["cert"]: x.get("where", "") for x in json.load(open(os.path.join(base, "cert-demand.json"), encoding="utf-8"))["items"]}
    except Exception: where = {}
    for x in items: x["where"] = where.get(x["cert"], "")
    p = os.path.join(base, "cert-demand-me.json")
    json.dump(out, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(n, "postings;", ", ".join(f'{x["cert"]} {x["postings"]}' for x in items[:8]))

if __name__ == "__main__":
    main()
