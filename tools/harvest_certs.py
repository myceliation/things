"""Dated-listing harvester for the Things site (certification courses, and with data/earth-sources.json, mineral shows, fossil digs and archaeology events).

Reads data/cert-sources.json, fetches each provider's course calendar or listing page,
keeps dated courses inside the region (NJ, PA, NY, DE, MD, CT) or online, and writes
data/certs-feed.json plus data/certs-status.json. Runs daily in GitHub Actions after the
event crawler; no outside service or AI is involved.

Source types:
  feed  - discover an iCal / WordPress Events Calendar / Localist feed from "home" (same as crawl.py)
  text  - fetch each URL in "urls", turn the page into lines, and pull out course titles and dates
Per-source options: "region": true keeps only items that name an allowed state or say online;
"pages": {"pattern": "...{n}...", "max": 30} walks numbered listing pages; "kw": regex a title must match.

Crawled events from nature centers and other sources (data/events.json) are tagged as
certification courses in the page itself, using the same "areas" rules in cert-sources.json.
"""
import json, os, re, sys, html, hashlib, datetime as dt, pathlib, time, urllib.parse
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from crawl import get, place, strip_html, ZIP_RE, candidates, sniff, PARSERS  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
CFG = json.loads(pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else os.environ.get("CERT_SOURCES", ROOT / "data/cert-sources.json")).read_text())
OUTNAME, STATNAME = CFG.get("out", "certs-feed.json"), CFG.get("status", "certs-status.json")
OUT = pathlib.Path(os.environ.get("CERT_OUT", ROOT / "data"))
TODAY = dt.date.today()
END = TODAY + dt.timedelta(days=400)

MONTHS = {m: i for i, m in enumerate(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}
MON = r"(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?"
RX_MDY = re.compile(MON + r"\s+(\d{1,2})(?!\d)(?:st|nd|rd|th)?(?:\s*(?:[-–—]|&|and|to|through)\s*(?:" + MON + r"\s+)?(\d{1,2})(?:st|nd|rd|th)?)?,?\s*(\d{4})?", re.I)
RX_DMYR = re.compile(r"\b(\d{1,2})(?:st|nd|rd|th)?(?:\s+" + MON + r")?\s*[-–]\s*(?:[A-Z][a-z]{2}\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+" + MON + r",?\s+(\d{4})", re.I)
RX_DMY = re.compile(r"\b(\d{1,2})(?:st|nd|rd|th)?\s+" + MON + r",?\s+(\d{4})", re.I)
RX_ISO = re.compile(r"\b(20\d\d)-(\d\d)-(\d\d)\b")
RX_NUM = re.compile(r"\b(\d{1,2})/(\d{1,2})/(\d{2}|\d{4})\b")
STATES = r"\b(N\.?J\.?|New Jersey|PA|Pennsylvania|NY|New York|DE|Delaware|MD|Maryland|CT|Connecticut)\b"
RX_STATE = re.compile(STATES)
RX_ONLINE = re.compile(r"\b(online|virtual|zoom|livestream|webinar|remote(?:ly)?)\b", re.I)  # "hybrid" is not online: hybrid courses have in-person days
RX_URLPLACE = re.compile(r"_([a-z0-9-]+)-([a-z]{2})-united-states", re.I)  # NOLS-style session links name the town and state
RX_COURSE = re.compile(r"(certif|course|training|workshop|class\b|exam|licen[cs]|instructor|responder|first aid|cpr|guide|academy|school|seminar|module|program)", re.I)
RX_JUNK = re.compile(r"^(call|tickets?|check|click|visit|please|see|note|home|menu|search|log ?in|register|share|print|back|next|previous|skip|donate|cart|subscribe|contact|facebook|twitter|instagram|youtube)\b", re.I)

def mkdate(y, m, d):
    try:
        return dt.date(int(y), int(m), int(d))
    except Exception:
        return None

def infer_year(m, d):
    """No year given: take the next occurrence on or after about a month ago."""
    for y in (TODAY.year, TODAY.year + 1):
        x = mkdate(y, m, d)
        if x and x >= TODAY - dt.timedelta(days=30):
            return x
    return None

def dates_in(line):
    """Return (start, end) pairs found in a line of text."""
    out, spans = [], []
    for m in RX_DMYR.finditer(line):  # "Sat 7th - Sun 8th Mar 2026", "30 Apr - 2 May 2027"
        mo2 = MONTHS[m.group(4).lower()[:3]]; mo1 = MONTHS[m.group(2).lower()[:3]] if m.group(2) else mo2
        y = int(m.group(5)); a = mkdate(y - (1 if mo1 > mo2 else 0), mo1, m.group(1)); b = mkdate(y, mo2, m.group(3))
        if a:
            out.append((a, b if b and b > a else None)); spans.append(m.span())
    inside = lambda m: any(x <= m.start() < y for x, y in spans)
    for m in RX_MDY.finditer(line):
        if inside(m): continue
        mo = MONTHS[m.group(1).lower()[:3]]; d1 = int(m.group(2))
        mo2 = MONTHS[m.group(3).lower()[:3]] if m.group(3) else mo
        d2 = int(m.group(4)) if m.group(4) else None
        y = m.group(5)
        if not y:  # a year later in the same phrase ("July 28, 29, and 30, 2026")
            tail = line[m.end():m.end() + 30]
            nm = re.search(MON, tail, re.I)  # stop at the next month name ("Dec 5; Jan 2, 2027")
            ly = re.search(r"\b(20\d\d)\b", tail[:nm.start()] if nm else tail)
            y = ly.group(1) if ly else None
        a = mkdate(y, mo, d1) if y else infer_year(mo, d1)
        if not a:
            continue
        b = mkdate(a.year + (1 if mo2 < mo else 0), mo2, d2) if d2 else None
        out.append((a, b if b and b > a else None))
    for m in RX_DMY.finditer(line):
        if inside(m): continue
        a = mkdate(m.group(3), MONTHS[m.group(2).lower()[:3]], m.group(1))
        if a: out.append((a, None))
    for m in RX_ISO.finditer(line):
        a = mkdate(*m.groups())
        if a: out.append((a, None))
    for m in RX_NUM.finditer(line):
        y = int(m.group(3)); y = y + 2000 if y < 100 else y
        a = mkdate(y, m.group(1), m.group(2))
        if a: out.append((a, None))
    return out

START_TAGS = re.compile(r"(?i)^\s*<(h[1-6]|li|tr|article|dt|section)\b")
def html_records(page, base):
    """Split page HTML into records (headings, list items, table rows, articles), each a list of (text, link)."""
    page = re.sub(r"(?is)<(script|style|noscript|svg|head|nav|footer)\b.*?</\1>", " ", page)
    page = re.sub(r"(?i)<(h[1-6]|li|tr|article|dt|section)\b", "\n<\\1", page)
    page = re.sub(r"(?i)<br\s*/?>|</(p|div|li|tr|td|th|h[1-6]|article|section|dt|dd|time)>", "\n", page)
    recs, cur = [], []
    for raw in page.split("\n"):
        href = re.search(r'(?i)<a\b[^>]*href=["\']([^"\'#][^"\']*)', raw)
        txt = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", raw))).strip()
        if START_TAGS.match(raw) and cur and (raw.lower().lstrip().startswith(("<h", "<tr", "<article", "<li", "<dt", "<section"))):
            recs.append(cur); cur = []
        if txt:
            cur.append((txt, urllib.parse.urljoin(base, html.unescape(href.group(1))) if href else None))
    if cur:
        recs.append(cur)
    # a heading followed by its details: merge a heading-only record into the next record
    out = []
    for r in recs:
        if out and len(out[-1]) == 1 and not dates_in(out[-1][0][0]):
            out[-1] = out[-1] + r
        else:
            out.append(r)
    return out

def is_title(t):
    if not (6 <= len(t) <= 160) or RX_JUNK.search(t) or not re.search(r"[A-Za-z]{3}", t):
        return False
    if dates_in(t) and len(RX_MDY.sub("", RX_NUM.sub("", t)).strip(" -–:,|$.0123456789")) < 8:
        return False
    # page headings such as "DECEMBER 2026", "Spring 2027 Courses", "Exam Schedule"
    if re.fullmatch(r"(?i)\s*((january|february|march|april|may|june|july|august|september|october|november|december|spring|summer|fall|autumn|winter)\s+\d{4}\b.*|.*\b(courses|classes|schedule|calendar|events|upcoming)\s*)", t):
        return False
    return not re.match(r"(?i)^(date|dates|time|location|cost|tuition|price|fee|sponsor|start date|end date|registration|hours?|venue|instructor)\b", t)

def harvest_text(src):
    items = []
    urls = list(src.get("urls", []))
    pg = src.get("pages")
    if pg:
        urls += [pg["pattern"].format(n=n) for n in range(2, pg.get("max", 10) + 1)]
    kw = re.compile(src["kw"], re.I) if src.get("kw") else None
    for k, url in enumerate(urls):
        try:
            _, _, page = get(url)
        except Exception:
            if k == 0:
                raise
            if pg:
                break
            continue
        found = 0
        for rec in html_records(page, url):
            texts = [t for t, _ in rec]
            ctx = " ".join(texts)
            a = b = None
            for t in texts:
                ds = dates_in(t)
                if not ds:
                    continue
                if a is None:
                    a, b = ds[0]
                elif re.match(r"(?i)\s*end", t) and not b:
                    b = ds[0][0]
            if a is None:
                continue
            if not b:  # a second bare date in the same table row is the end date
                more = [d for t in texts for d, _ in dates_in(t)]
                if len(more) >= 2 and 0 < (more[1] - more[0]).days <= 60:
                    b = more[1]
            if b and b <= a:
                b = None
            if not (TODAY <= (b or a) and a <= END):
                continue
            title = link = None
            if src.get("title_link"):  # listing sites: the first outside link names the event or host
                host = urllib.parse.urlparse(url).netloc
                for t, l in rec:
                    if l and urllib.parse.urlparse(l).netloc not in ("", host) and is_title(t):
                        title, link = t + src.get("suffix", ""), l; break
            for t, l in ([] if title else rec):
                if is_title(t) and (not kw or kw.search(t)):
                    title, link = t + (src.get("suffix", "") if src.get("title_link") else ""), l; break
            if not title:
                continue
            link = link or next((l for _, l in rec if l), None)
            up = RX_URLPLACE.search(link or "")
            uloc = f"{up.group(1).replace('-', ' ').title()}, {up.group(2).upper()}" if up else ""
            if uloc:
                ctx = uloc + " " + RX_ONLINE.sub("", ctx)  # the link's town wins over the word "online" in a hybrid course's blurb
            if src.get("region") and not (RX_STATE.search(ctx) or RX_ONLINE.search(ctx)):
                continue
            st = RX_STATE.search(ctx)
            loc = uloc or next((t for t in texts if RX_STATE.search(t) and len(t) < 120 and t != title), "")
            if not loc and RX_ONLINE.search(ctx):
                loc = "Online"
            zm = ZIP_RE.search(ctx)
            link = link or next((l for _, l in rec if l), None)
            items.append({"n": title[:160], "d": a.isoformat(), "d2": b.isoformat() if b else None, "loc": loc[:140],
                          "u": link or url, "st": st.group(1) if st else None, "online": bool(RX_ONLINE.search(ctx)),
                          "zip": zm.group(1) if zm else None})
            found += 1
        if pg and k > 0 and not found:
            break
        time.sleep(0.5)
    return items

def harvest_feed(src):
    for hint, url in candidates(src):
        try:
            _, ct, text = get(url)
            kind = sniff(ct, text, hint)
            if not kind or kind == "rss":
                continue
            out = []
            for e in PARSERS[kind](text, src):
                if not e.get("d") or not (TODAY.isoformat() <= (e.get("d2") or e["d"]) <= END.isoformat()):
                    continue
                ctx = e["n"] + " " + e.get("loc", "") + " " + e.get("desc", "")
                if src.get("kw") and not re.search(src["kw"], e["n"], re.I):
                    continue
                if src.get("region") and not (RX_STATE.search(ctx) or RX_ONLINE.search(ctx)):
                    continue
                zm = ZIP_RE.search(e.get("loc", ""))
                st = RX_STATE.search(ctx)
                out.append({"n": e["n"][:160], "d": e["d"], "d2": e.get("d2"), "loc": e.get("loc", "")[:140], "u": e.get("u") or src.get("home"),
                            "st": st.group(1) if st else None, "online": bool(RX_ONLINE.search(ctx)), "zip": zm.group(1) if zm else None})
            return out
        except Exception:
            continue
    return []

AREAS = [(re.compile(rx, re.I), area) for rx, area in CFG["areas"]]

# region check by county: counties.json ids are county FIPS codes; the first two digits give the state
FIPS_ST = {"34": "NJ", "42": "PA", "36": "NY", "10": "DE", "24": "MD", "09": "CT"}
STNAME = {"new jersey": "NJ", "pennsylvania": "PA", "new york": "NY", "delaware": "DE", "maryland": "MD", "connecticut": "CT"}
try:
    REGION = {(FIPS_ST.get(f["id"][:2]), f["properties"]["name"].lower()) for f in json.loads((ROOT / "data/counties.json").read_text())["c"]["features"]}
except Exception:
    REGION = set()
RX_TOWN = re.compile(r"([A-Z][A-Za-z.' -]{1,40}?)\s*(?:\([^)]*\))?,\s*(NJ|PA|NY|DE|MD|CT|New Jersey|Pennsylvania|New York|Delaware|Maryland|Connecticut)\b")
def town_zip(text):
    try:
        import zipcodes
    except ImportError:
        return None
    for m in RX_TOWN.finditer(text or ""):
        city, st = m.group(1).strip(), STNAME.get(m.group(2).lower(), m.group(2))
        for c in (city, city.replace("Twp", "").replace("Township", "").strip(), city.split(" (")[0]):
            try:
                hit = zipcodes.filter_by(city=c, state=st)
            except Exception:
                hit = []
            if hit:
                return hit[0]["zip_code"]
    return None
def in_region(it):
    if it.get("online"):
        return True
    st, co = it.get("st"), (it.get("co") or "").lower().replace(" county", "").strip()
    if co:
        return (st, co) in REGION
    return st == "NJ" or it.get("st_hint") == "NJ"
def area_for(text, default):
    for rx, a in AREAS:
        if rx.search(text):
            return a
    return default

def main():
    allitems, status = [], {}
    for src in CFG["sources"]:
        st = {"ok": False, "count": 0, "error": None, "checked": TODAY.isoformat()}
        try:
            its = harvest_feed(src) if src["type"] == "feed" else harvest_text(src)
            st.update(ok=True, count=len(its))
            kept = []
            for it in its:
                z = it.pop("zip") or (town_zip(it.get("loc", "") + " " + it["n"]) if CFG.get("region_counties") else None)
                hint = it.pop("st", None)
                loc = place(z) or place(src.get("zip"))
                if CFG.get("region_counties"):
                    probe = dict(loc, online=it.get("online"), st_hint=(STNAME.get((hint or "").lower(), hint) if hint else None))
                    if not loc and src.get("zip") is None and not in_region(probe):
                        continue
                    if loc and not in_region(probe):
                        continue
                kept.append(it)
                if hint and not loc.get("st"):
                    it["st"] = STNAME.get(hint.lower(), hint)
                it.update(src=src["name"], sid=src["id"], cg=area_for(it["n"], src.get("cg", "Other courses and credentials")) if AREAS or src.get("cg") else None, **loc)
                it["id"] = "c" + hashlib.md5((src["id"] + it["n"] + it["d"]).encode()).hexdigest()[:10]
                allitems.append(it)
            st["count"] = len(kept)
        except Exception as e:
            st["error"] = f"{type(e).__name__}: {str(e)[:140]}"
        status[src["id"]] = st
    seen, uniq = set(), []
    for it in sorted(allitems, key=lambda x: x["d"]):
        k = (re.sub(r"\W+", "", it["n"].lower())[:50], it["d"])
        if k not in seen:
            seen.add(k); uniq.append(it)
    (OUT / OUTNAME).write_text(json.dumps({"built": TODAY.isoformat(), "items": uniq}, ensure_ascii=False, separators=(",", ":")))
    (OUT / STATNAME).write_text(json.dumps(status, indent=1, sort_keys=True))
    ok = sum(1 for s in status.values() if s["ok"] and s["count"])
    print(f"{OUTNAME}: {len(CFG['sources'])} sources, {ok} returned items, {len(uniq)} dated items kept")

if __name__ == "__main__":
    main()
