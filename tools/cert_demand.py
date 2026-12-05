"""Writes data/cert-demand.json. Usage: python tools/cert_demand.py [first_id last_id]
Tally certifications and licenses named in environmental-education and naturalist job postings
(NAAEE job board, recent postings). Counts postings that mention each, and whether as required or preferred."""
import re, json, urllib.request, html, concurrent.futures as cf, collections, sys
CERTS = {
 "CPR": r"\bCPR\b|cardiopulmonary",
 "First Aid (standard)": r"(?<!wilderness )(?<!wilderness  )first[- ]aid",
 "Wilderness First Aid (WFA)": r"wilderness first[- ]aid|\bWFA\b",
 "Wilderness First Responder (WFR)": r"wilderness first[- ]responder|\bWFR\b",
 "AED": r"\bAED\b",
 "Lifeguard": r"lifeguard",
 "Driver's license / clean record": r"driver'?s licen[cs]e|clean driving|driving record",
 "CDL or 15-passenger van": r"\bCDL\b|15[- ]passenger|passenger van",
 "Background check / clearances": r"background check|clearances|fingerprint",
 "Food handler / ServSafe": r"food handler|servsafe",
 "Pesticide applicator": r"pesticide applicator|pesticide licen",
 "Chainsaw (e.g. S-212)": r"chainsaw|S-212",
 "Wildland fire (S-130/190, red card)": r"S-130|S-190|red card|wildland fire",
 "Project WILD / PLT / Learning Tree": r"project wild|project learning tree|\bPLT\b",
 "Certified Interpretive Guide (CIG)": r"certified interpretive guide|\bCIG\b|interpretive guide certif",
 "Teaching certificate": r"teaching certif|teacher certif|state certification in",
 "Mandated reporter / youth protection": r"mandated reporter|youth protection|child abuse",
 "Boating / swift water": r"boat(er|ing) safety|swift ?water|boat operator",
 "Leave No Trace trainer": r"leave no trace",
 "EMT": r"\bEMT\b|emergency medical technician",
 "Bear safety / firearms": r"bear (safety|spray)|firearm",
 "Raptor / wildlife handling or rehab permit": r"wildlife rehab|raptor handling|animal handling",
}
REQ = re.compile(r"requir|must (have|hold|be|obtain)|mandatory|minimum qualif", re.I)
PREF = re.compile(r"prefer|desired|a plus|bonus|helpful|ideal", re.I)
def text(u):
    try:
        r = urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"})
        t = urllib.request.urlopen(r, timeout=25).read().decode("utf-8", "ignore")
    except Exception:
        return None, None
    m = re.search(r'"title":\s*"([^"]+)"', t)
    body = re.sub(r"<script.*?</script>|<style.*?</style>", " ", t, flags=re.S)
    body = html.unescape(re.sub(r"<[^>]+>", " ", body))
    return (json.loads('"' + m.group(1) + '"') if m else ""), re.sub(r"\s+", " ", body)
def scan(n):
    u = f"https://jobs.naaee.org/node/{n}"
    title, t = text(u)
    if not t or "JobPosting" not in t and "Job Description" not in t and len(t) < 3000: return None
    hits = {}
    for c, rx in CERTS.items():
        for m in re.finditer(rx, t, re.I):
            ctx = t[max(0, m.start() - 160): m.end() + 80]
            kind = "required" if REQ.search(ctx) and not PREF.search(ctx[100:]) else "preferred" if PREF.search(ctx) else "mentioned"
            if c not in hits or kind == "required": hits[c] = kind
    return {"n": n, "title": title, "hits": hits}
import pathlib, datetime
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data/cert-demand.json"
if len(sys.argv) > 2:
    lo, hi = int(sys.argv[1]), int(sys.argv[2])
else:  # newest posting ids: probe upward from the last run's top id
    prev = json.loads(OUT.read_text()).get("top", 13870) if OUT.exists() else 13870
    hi = prev
    while scan(hi + 20) or scan(hi + 40): hi += 40
    hi += 60; lo = hi - 400
with cf.ThreadPoolExecutor(8) as ex:
    res = [r for r in ex.map(scan, range(lo, hi)) if r and r["title"]]
json.dump(res, open("/tmp/certscan.json", "w"), indent=1)
N = len(res); tally = collections.Counter(); req = collections.Counter()
for r in res:
    for c, k in r["hits"].items():
        tally[c] += 1; req[c] += k == "required"
print(N, "postings")
for c, n in tally.most_common(): print(f"{c:42s} {n:4d} ({100*n/N:.0f}%)  required in {req[c]}")

old = json.loads(OUT.read_text()) if OUT.exists() else {"items": []}
where = {x["cert"]: x.get("where", "") for x in old["items"]}
pref = collections.Counter()
for r in res:
    for c, k in r["hits"].items(): pref[c] += k == "preferred"
OUT.write_text(json.dumps({"built": datetime.date.today().isoformat(), "top": hi,
    "source": "Recent postings on the NAAEE environmental education job board (jobs.naaee.org)", "postings": N,
    "items": [{"cert": c, "postings": n, "share": round(100 * n / N), "required": req[c], "preferred": pref[c], "where": where.get(c, "")}
              for c, n in tally.most_common()]}, indent=1))
