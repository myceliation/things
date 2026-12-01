import json
KW = r"show|fair|swap|sale|expo|dig|auction|symposium|conference|festival|fossil|mineral|gem|rock|field trip|collecting|lecture|meeting|archaeolog|workshop"
S = []
def add(id, name, type, **kw):
    d = {"id": id, "name": name, "type": type}; d.update(kw); S.append(d)
# show calendars, filtered to NJ/PA/NY/DE/MD/CT
add("mindat-events", "Mindat — mineral shows and events", "text", region=True, kw=KW,
    urls=["https://www.mindat.org/eventlist.php", "https://www.mindat.org/shows.php?y=2027"])
for st, nm in (("NJ", "New Jersey"), ("PA", "Pennsylvania"), ("NY", "New York"), ("DE", "Delaware")):
    add("rockngem-" + st.lower(), f"Rock & Gem magazine show dates — {nm}", "text", kw=KW,
        urls=[f"https://www.rockngem.com/ShowDatesFiles/ShowDatesDisplayAll.php?ShowState={st}"])
    add("xpo-" + st.lower(), f"XpoPress show calendar — {nm}", "text", kw=KW, urls=[f"https://www.xpopress.com/show/state/{nm.replace(' ', '%20')}"])
add("efmls", "Eastern Federation of Mineralogical and Lapidary Societies — shows", "text", region=True, kw=KW, urls=["https://efmls.org/shows/"], unverified_url=True)
# museums and clubs with their own event calendars
add("franklin", "Franklin Mineral Museum", "feed", home="https://franklinmineralmuseum.com", zip="07416")
add("sterling", "Sterling Hill Mining Museum — special events", "text", zip="07439", kw=KW, urls=["https://www.sterlinghillminingmuseum.org/special-events"])
add("edelman", "Edelman Fossil Park & Museum", "text", zip="08051", kw=KW + r"|quarry|citizen science|bioblitz", urls=["https://www.efm.org/events"])
add("rutgers-geo", "Rutgers Geology Museum events", "text", zip="08901", kw=KW + r"|trip|open house", urls=["https://geologymuseum.rutgers.edu/museum-events"])
add("monmouth-museum", "Monmouth Museum fossil hunts", "text", zip="07738", kw=r"fossil|dig|rock|mineral", urls=["https://www.monmouthmuseum.org/events"])
add("udel-minerals", "University of Delaware Mineralogical Museum", "feed", home="https://events.udel.edu", zip="19716", kw=r"miner|gem|fossil|geolog|rock|meteor")
add("asnj", "Archaeological Society of New Jersey news", "text", kw=r"meeting|conference|archaeolog|dig|lecture|symposium|field", urls=["https://www.asnj.org", "https://asnj.squarespace.com/asnj-news-archive"])
add("spa", "Society for Pennsylvania Archaeology events", "text", kw=r"meeting|archaeolog|chapter|workshop|lecture|dig|month", urls=["https://pennsylvaniaarchaeology.com/?p=17"])
add("dvps", "Delaware Valley Paleontological Society meetings", "text", zip="08051", kw=r"meeting|program|fair|trip|fossil", urls=["https://sites.google.com/site/dvpspaleo/home/monthly-meetings"])
add("nyps", "New York Paleontological Society", "text", zip="10024", kw=r"meeting|trip|fossil|lecture", urls=["https://www.nyps.org"])
json.dump({"note": "Sources for rocks, minerals, fossils, digs and amateur archaeology. Run: python tools/harvest_certs.py data/earth-sources.json. "
           "Same source format as cert-sources.json.", "out": "earth-feed.json", "status": "earth-status.json", "region_counties": True, "areas": [], "sources": S},
          open(__import__("pathlib").Path(__file__).resolve().parent.parent / "data/earth-sources.json", "w"), indent=1)
print(len(S), "earth sources")
