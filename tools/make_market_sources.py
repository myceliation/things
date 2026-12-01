"""Writes data/market-sources.json: dated library book sales and flea-market events for
tools/harvest_certs.py (python tools/harvest_certs.py data/market-sources.json)."""
import json, pathlib
S = []
def add(id, name, type, **kw):
    d = {"id": id, "name": name, "type": type}; d.update(kw); S.append(d)
for st, nm in (("NJ", "New Jersey"), ("PA", "Pennsylvania"), ("NY", "New York"), ("DE", "Delaware")):
    add("bsf-" + st.lower(), f"BookSaleFinder — {nm}", "text", region=True, title_link=True, suffix=" — book sale",
        urls=[f"https://www.booksalefinder.com/{st}.html"])
add("fleamapket", "FleaMapKet — flea market events", "text", region=True, kw=r"flea|market|bazaar|swap|vintage|antique|show",
    urls=["https://www.fleamapket.com/events/"])
add("njprfm", "New Jersey Punk Rock Flea Market", "text", zip="08611", kw=r"flea|market|fling|expo|holiday",
    urls=["https://www.punkmarket.com"])
pathlib.Path(__file__).resolve().parent.parent.joinpath("data/market-sources.json").write_text(json.dumps(
    {"note": "Library book sales and flea-market events. Same format as cert-sources.json.", "out": "market-feed.json",
     "status": "market-status.json", "region_counties": True, "areas": [], "sources": S}, indent=1))
print(len(S), "market sources")
