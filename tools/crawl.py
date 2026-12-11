"""Collect dated events from the sources in data/sources.json.

For each source it tries, in order: the feed URL given in the source, then any
calendar or RSS feed the home page advertises, then common endpoints used by
WordPress (The Events Calendar), Localist, LibCal and Meetup.

Writes:
  data/events.json          dated events in the next 365 days
  data/mentions.json        recent Reddit and RSS posts that may announce events
  data/sources-status.json  what worked for each source

Needs: pip install icalendar recurring-ical-events zipcodes
Run by .github/workflows/crawl.yml; also safe to run by hand.
"""
import json, re, sys, math, time, hashlib, datetime as dt, pathlib, urllib.request, urllib.parse, html
from concurrent.futures import ThreadPoolExecutor
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / (sys.argv[1] if len(sys.argv) > 1 else "data/sources.json")
TODAY = dt.date.today()
END = TODAY + dt.timedelta(days=365)  # a full year ahead, as far as each feed publishes
UA = {"User-Agent": "Mozilla/5.0 (compatible; things-crawler; +https://myceliation.github.io/things)"}

def get(url, timeout=25):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        ct = r.headers.get("Content-Type", "")
        return r.status, ct, r.read(3_000_000).decode("utf-8", "replace")

# ---------- location ----------
try:
    import zipcodes
except ImportError:
    zipcodes = None
def km(a, b):
    la1, lo1, la2, lo2 = map(math.radians, [*a, *b])
    h = math.sin((la2-la1)/2)**2 + math.cos(la1)*math.cos(la2)*math.sin((lo2-lo1)/2)**2
    return 2*6371*math.asin(math.sqrt(h))
def place(zipc):
    if not zipc or not zipcodes: return {}
    m = zipcodes.matching(zipc)
    if not m: return {}
    m = m[0]; lat, lon = round(float(m["lat"]), 4), round(float(m["long"]), 4)
    return {"lat": lat, "lon": lon, "st": m["state"], "co": m["county"], "town": (m.get("city") or "").title()}
ZIP_RE = re.compile(r"(?:(?<=[A-Z]{2} )|(?<=[A-Z]{2}, )|\b(?=0[6-9]|1\d|21))(\d{5})\b")  # "NJ 08540" anywhere in North America, or a bare Mid-Atlantic ZIP

# ---------- classification ----------
TOPIC_WORDS = [
 ("nature", r"bird|mushroom|fung|botan|plant|wildflower|insect|moth|butterfl|herp|frog|salamander|nature walk|naturalist|tree id|forest|wetland|ecolog"),
 ("earth", r"fossil|mineral|rock|geolog|archaeolog|artifact|dig\b"),
 ("talks", r"astronom|star party|telescope|planet|lecture|talk|science|stargaz|observatory"),
 ("music", r"jam\b|bluegrass|folk|concert|contra|dance|sing|ukulele|guitar|open mic"),
 ("art", r"paint|drawing|sketch|sculpt|ceramic|pottery|clay|figure|watercolor|printmak"),
 ("craft", r"blacksmith|forg|woodwork|woodturn|weav|knit|fiber|bookbind|letterpress|glass"),
 ("words", r"poetry|poet|writer|writing|book club|reading group|french|language|philosoph"),
 ("games", r"board game|game night|chess|d&d|tabletop|rpg|trivia|playtest"),
 ("tech", r"radio|ham\b|maker|hack|electronic|3d print|linux|robot|code|coding"),
 ("weird", r"oddit|taxiderm|death|cemetery|ghost|paranormal|cryptid|jersey devil|occult|alchemy"),
 ("outdoor", r"hike|hiking|paddle|kayak|canoe|bike|cycling|walk\b|trail"),
 ("volunteer", r"volunteer|clean.?up|invasive|stewardship|work day|workday"),
 ("homestead", r"bee|honey|garden|seed|ferment|compost|farm|foraging|harvest|cooking"),
 ("history", r"history|historic|heritage|antique|collector|postcard|bottle|ruin|abandon"),
]
KIND_WORDS = [("festival", r"festival|fair\b|fest\b|expo|convention|show and sale|conference|symposium"),
              ("class", r"class|course|workshop|lesson|training|certif|101\b|beginner"),
              ("talk", r"lecture|talk|speaker|presentation|seminar|panel"),
              ("meetup", r"meetup|meet-up|jam\b|open (hack|studio|mic)|game night|social|circle|club meeting|meeting")]
SKIP = re.compile(r"\b(closed|cancel+ed|storytime|story time|toddler|baby|preschool|homework help|tax prep|board of trustees|budget)\b", re.I)
def classify(text, default):
    t = text.lower()
    c = next((k for k, rx in TOPIC_WORDS if re.search(rx, t)), default or "talks")
    k = next((k for k, rx in KIND_WORDS if re.search(rx, t)), "event")
    return c, k

def strip_html(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()

# ---------- parsers ----------
def parse_ics(text, src):
    import icalendar, recurring_ical_events
    cal = icalendar.Calendar.from_ical(text)
    out = []
    for ev in recurring_ical_events.of(cal).between(TODAY, END):
        st = ev.get("DTSTART").dt
        en = ev.get("DTEND").dt if ev.get("DTEND") else None
        allday = not isinstance(st, dt.datetime)
        d0 = st if allday else st.date()
        d1 = (en - dt.timedelta(days=1)) if (allday and en) else (en.date() if en and not allday else None)
        out.append({"n": str(ev.get("SUMMARY", "")).strip(), "d": d0.isoformat(),
                    "d2": d1.isoformat() if d1 and d1 > d0 else None,
                    "tm": None if allday else st.strftime("%H:%M"),
                    "loc": str(ev.get("LOCATION", "")).strip(), "u": str(ev.get("URL", "")) or src.get("home", ""),
                    "desc": strip_html(str(ev.get("DESCRIPTION", "")))[:400]})
    return out

def parse_tribe(text, src):
    j = json.loads(text); out = []
    for e in j.get("events", []):
        sd = e.get("start_date", "")[:16]; ed = e.get("end_date", "")[:10]
        v = e.get("venue") or {}
        loc = ", ".join(x for x in [v.get("venue"), v.get("address"), v.get("city"), v.get("zip")] if x) if isinstance(v, dict) else ""
        out.append({"n": strip_html(e.get("title")), "d": sd[:10], "d2": ed if ed and ed > sd[:10] else None,
                    "tm": None if e.get("all_day") else sd[11:16] or None, "loc": loc, "u": e.get("url", ""),
                    "desc": strip_html(e.get("description"))[:400], "cost": strip_html(e.get("cost"))})
    return out

def parse_jsonld(text, src):
    """schema.org Event data embedded in a page (<script type="application/ld+json">): AllEvents, Eventbrite,
    many museum, library and venue sites. Events in the past or with no start date are skipped later."""
    out = []
    def walk(o):
        if isinstance(o, list):
            for x in o: yield from walk(x)
        elif isinstance(o, dict):
            t = o.get("@type", "")
            t = " ".join(t) if isinstance(t, list) else str(t)
            if t.endswith("Event") and o.get("startDate"): yield o
            for k in ("@graph", "itemListElement", "item", "subEvent", "event"):
                if k in o: yield from walk(o[k])
    for m in re.finditer(r'<script[^>]+application/ld\+json[^>]*>(.*?)</script>', text, re.S | re.I):
        try: j = json.loads(html.unescape(m.group(1).strip()))
        except Exception: continue
        for e in walk(j):
            sd, ed = str(e.get("startDate", "")), str(e.get("endDate", "") or "")
            if not re.match(r"\d{4}-\d\d-\d\d", sd): continue
            L = e.get("location") or {}
            if isinstance(L, list): L = L[0] if L else {}
            a = L.get("address") if isinstance(L, dict) else None
            if isinstance(a, dict):
                a = ", ".join(str(a.get(k, "")) for k in ("streetAddress", "addressLocality", "addressRegion", "postalCode") if a.get(k))
            loc = ", ".join(x for x in [L.get("name") if isinstance(L, dict) else str(L), a if isinstance(a, str) else ""] if x)
            if "OnlineEventAttendanceMode" in str(e.get("eventAttendanceMode", "")) and not a: continue  # online only
            off = e.get("offers") or {}
            if isinstance(off, list): off = off[0] if off else {}
            price = str(off.get("price", "")) if isinstance(off, dict) else ""
            out.append({"n": strip_html(str(e.get("name", ""))), "d": sd[:10], "d2": ed[:10] if ed[:10] > sd[:10] else None,
                        "tm": sd[11:16] if len(sd) >= 16 and sd[11:16] != "00:00" else None, "loc": loc[:200],
                        "u": str(e.get("url", "")) or src.get("home", ""), "desc": strip_html(str(e.get("description", "")))[:400],
                        "free": price in ("0", "0.0", "0.00") or None})
    seen, uniq = set(), []
    for x in out:
        k = (x["n"].lower(), x["d"])
        if x["n"] and k not in seen: seen.add(k); uniq.append(x)
    return uniq

def parse_localist(text, src):
    j = json.loads(text); out = []
    for w in j.get("events", []):
        e = w.get("event", w)
        for inst in e.get("event_instances", []):
            i = inst.get("event_instance", inst); s = i.get("start", "")
            out.append({"n": e.get("title", ""), "d": s[:10], "d2": None, "tm": None if i.get("all_day") else s[11:16] or None,
                        "loc": ", ".join(x for x in [e.get("location_name"), e.get("address")] if x), "u": e.get("localist_url", ""),
                        "desc": strip_html(e.get("description_text") or e.get("description", ""))[:400], "free": e.get("free")})
    return out

def parse_rss(text, src):
    root = ET.fromstring(text.encode("utf-8")); out = []
    items = root.findall(".//item") or root.findall(".//{http://www.w3.org/2005/Atom}entry")
    for it in items[:40]:
        g = lambda tag: (it.findtext(tag) or it.findtext("{http://www.w3.org/2005/Atom}" + tag) or "").strip()
        link = g("link") or (it.find("{http://www.w3.org/2005/Atom}link").get("href") if it.find("{http://www.w3.org/2005/Atom}link") is not None else "")
        out.append({"n": strip_html(g("title")), "u": link, "date": g("pubDate") or g("updated") or g("published"),
                    "desc": strip_html(g("description") or g("summary") or g("content"))[:300]})
    return out

def parse_engage(text, src):
    """Campus Labs Engage public-events RSS (many colleges): dates live in an "events" namespace."""
    root = ET.fromstring(text.encode("utf-8")); out = []
    for it in root.findall(".//item")[:int(src.get("max", 250))]:
        desc = it.findtext("description") or ""
        m = re.search(r'dt-start[^>]*datetime="(\d{4}-\d\d-\d\d)T(\d\d:\d\d)', desc)
        m2 = re.search(r'dt-end[^>]*datetime="(\d{4}-\d\d-\d\d)', desc)
        if not m: continue
        loc = it.findtext("{events}location") or ""
        if re.search(r"\b(students? only|members only|closed meeting|staff only|faculty only)\b", desc, re.I): continue
        out.append({"n": strip_html(it.findtext("title") or ""), "d": m.group(1), "d2": m2.group(1) if m2 and m2.group(1) > m.group(1) else None,
                    "tm": m.group(2), "loc": (loc + ", " + src.get("campus_name", src["name"])) if loc else src.get("campus_name", src["name"]),
                    "u": it.findtext("link") or src.get("home", ""), "desc": strip_html(desc)[:400]})
    return out

# ---------- discovery ----------
def candidates(src):
    home = src.get("home", "").rstrip("/")
    c = []
    if src.get("url"): c.append((src.get("type", "auto"), src["url"]))
    if src.get("type") == "meetup" and src.get("group"):
        c.append(("ics", f"https://www.meetup.com/{src['group']}/events/ical/"))
    if src.get("type") == "reddit":
        return [("rss", f"https://www.reddit.com/r/{src['sub']}/search.rss?q={urllib.parse.quote(src.get('q','event OR meetup OR festival'))}&restrict_sr=1&sort=new&t=month")]
    if home:
        page = ""
        for h in (home, home + "/"):
            try:
                _, _, page = get(h); break
            except Exception:
                continue
        try:
            for m in re.finditer(r'<link[^>]+rel=["\']alternate["\'][^>]*>', page, re.I):
                tag = m.group(0); href = re.search(r'href=["\']([^"\']+)', tag); typ = re.search(r'type=["\']([^"\']+)', tag)
                if href and typ:
                    u = urllib.parse.urljoin(home + "/", html.unescape(href.group(1)))
                    if "calendar" in typ.group(1): c.append(("ics", u))
                    elif "rss" in typ.group(1) or "atom" in typ.group(1):
                        c.append(("rss", u))
            for m in re.finditer(r'href=["\']([^"\']+(?:\.ics|ical=1|/ical/?|format=ical)[^"\']*)', page, re.I):
                c.append(("ics", urllib.parse.urljoin(home + "/", html.unescape(m.group(1)))))
        except Exception:
            pass
        c += [("tribe", home + "/wp-json/tribe/events/v1/events?per_page=50&start_date=" + TODAY.isoformat()),
              ("ics", home + "/events/?ical=1"), ("ics", home + "/?ical=1"),
              ("localist", home + "/api/2/events?days=365&pp=100"), ("jsonld", src.get("url") or home)]
    seen, out = set(), []
    for t, u in c:
        if u not in seen: seen.add(u); out.append((t, u))
    return out

PARSERS = {"jsonld": parse_jsonld, "ics": parse_ics, "tribe": parse_tribe, "localist": parse_localist, "rss": parse_rss, "engage": parse_engage}
def sniff(ct, text, hint):
    if hint == "jsonld":
        return "jsonld" if re.search(r'application/ld\+json', text[:3_000_000], re.I) and re.search(r'"startDate"', text) else None
    if "BEGIN:VCALENDAR" in text[:2000]: return "ics"
    if text.lstrip().startswith("{"):
        if '"events"' in text[:5000] and ('"start_date"' in text or '"event_instances"' in text):
            return "localist" if '"event_instances"' in text else "tribe"
        return None
    if ("<rss" in text[:500] or text.lstrip().startswith("<?xml")) and 'xmlns="events"' in text[:200000]: return "engage"
    if text.lstrip().startswith("<?xml") or "<rss" in text[:500] or "<feed" in text[:500]: return "rss"
    return None

def run(src):
    status = {"ok": False, "method": None, "url": None, "count": 0, "error": None, "checked": TODAY.isoformat()}
    if src.get("type") == "manual":
        status["error"] = "manual source"; return src, [], [], status
    for hint, url in candidates(src):
        try:
            code, ct, text = get(url)
            kind = sniff(ct, text, hint)
            if not kind: continue
            items = PARSERS[kind](text, src)
            status.update(ok=True, method=kind, url=url, count=len(items))
            if kind == "rss": return src, [], items, status
            return src, items, [], status
        except Exception as e:
            status["error"] = f"{type(e).__name__}: {str(e)[:120]}"
        time.sleep(0.3)
    return src, [], [], status

def main():
    sources = json.loads(SRC.read_text())["sources"]
    extra = ROOT / "data/sources-extra.json"  # hand-added sources kept apart from the generated list, so a rebuild keeps them
    if extra.exists():
        have = {x["id"] for x in sources}
        sources += [x for x in json.loads(extra.read_text())["sources"] if x["id"] not in have]
    events, mentions, stat = [], [], {}
    with ThreadPoolExecutor(6) as ex:
        for src, evs, rss, st in ex.map(run, sources):
            stat[src["id"]] = st
            for e in evs:
                if not e["n"] or SKIP.search(e["n"]): continue
                if not (TODAY.isoformat() <= (e.get("d2") or e["d"]) and e["d"] <= END.isoformat()): continue
                c, k = classify(e["n"] + " " + e.get("desc", ""), src.get("c"))
                zm = ZIP_RE.search(e.get("loc", "")); loc = place(zm.group(1)) if zm else {}
                if not loc: loc = place(src.get("zip"))
                eid = "x" + hashlib.md5((src["id"] + e["n"] + e["d"] + (e.get("tm") or "")).encode()).hexdigest()[:10]
                events.append({"id": eid, "n": e["n"][:160], "c": c, "k": k, "d": e["d"], "d2": e.get("d2"), "tm": e.get("tm"),
                               "loc": e.get("loc", "")[:160], "u": e.get("u") or src.get("home", ""), "src": src["name"], "sid": src["id"],
                               "desc": e.get("desc", ""), "free": bool(e.get("free")) or bool(re.search(r"\bfree\b", (e.get("cost") or "") + " " + e.get("desc", ""), re.I)),
                               "enved": bool(src.get("enved")), "campus": bool(src.get("campus")), **loc})
            for r in rss:
                mentions.append({"n": r["n"][:200], "u": r["u"], "date": r.get("date", ""), "desc": r.get("desc", ""), "src": src["name"], "sid": src["id"]})
    seen, uniq = set(), []
    for e in sorted(events, key=lambda e: (e["d"], e.get("tm") or "99")):
        key = (re.sub(r"\W+", "", e["n"].lower())[:60], e["d"])
        if key in seen: continue
        seen.add(key); uniq.append(e)
    (ROOT / "data/events.json").write_text(json.dumps({"built": TODAY.isoformat(), "events": uniq}, ensure_ascii=False, separators=(",", ":")))
    (ROOT / "data/mentions.json").write_text(json.dumps({"built": TODAY.isoformat(), "mentions": mentions[:400]}, ensure_ascii=False, separators=(",", ":")))
    (ROOT / "data/sources-status.json").write_text(json.dumps(stat, indent=1, sort_keys=True))
    ok = sum(1 for s in stat.values() if s["ok"])
    print(f"{len(sources)} sources, {ok} with a working feed, {len(uniq)} events, {len(mentions)} mentions")

if __name__ == "__main__":
    main()
