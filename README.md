# Things

Clubs, classes, meetups, talks, festivals, volunteer days, places and trails across North America. The hand-made list and the event crawler cover the US Northeast most closely; the map's places, trails and notable places cover the whole continent.

- `index.html` is the public view: map, list, calendar, and a guide to free and cheap entry.

To publish from Windows, run `push_to_github.bat`. It checks for git and the GitHub CLI, signs you in if needed, creates or updates the repository, turns on GitHub Pages, and starts the first crawl. Run it again after any edit to push the changes.

No build step is needed. The pages read the JSON files in `data/` directly. The map uses Leaflet with OpenStreetMap tiles.

## Map

- **Listed things** (the hand-made list and crawled events) are pins at their ZIP code's center. Where pins overlap, a tap fans them out: each one flies out on a spring and stays tied by a string to its real spot. Tap a pill for details; tap the map or press Escape to fold them back.
- **Places and trails** come from OpenStreetMap, one 1-degree square at a time (`data/cells/`). Places show from zoom 9 and trails from zoom 10. The Map layers panel switches each place type on or off: parks, trailheads, climbing, gyms, sports, paddle launches, campgrounds, viewpoints and caves, outcrops and fossil sites, archaeological sites, museums, zoos, attractions, observatories, cafés (cat, board-game and book cafés picked out), libraries, archives, seed banks and tool libraries, little free libraries, hackerspaces, community centres, bookshops, thrift and antique shops, game and record shops, co-ops, markets and gardens.
- **Notable places** come from Wikidata (`data/notable-*.json`): odd and unusual places; ghost towns and drive-ins; deep time (craters, caves, erratics, hot springs, mounds); archives, herbaria, seed banks and observatories; and notable food places with a Wikipedia article, with the year they opened where known.
- **Weather, next 4 days** shows National Weather Service forecasts (US only) across the view. Outdoor cards show effort in "mile-walks" (one mile-walk = walking a mile at 3 mph, 3.5 MET for 20 minutes; MET values rounded from the 2011 Compendium of Physical Activities) and a multiplier for cold, rain and wind. Cold-and-damp days and poor camping nights are flagged.
- The **When** menu hides things that have already happened (the default), or narrows to today or the next 4, 7, 30 or 90 days.

## Data

`data/things.json` holds one object per entry in `entries`:

| Field | Meaning |
|---|---|
| `n` | Name |
| `c` | Topic: nature, earth, history, art, craft, music, words, games, tech, talks, weird, outdoor, volunteer, homestead, skills |
| `k` | Type: club, meetup, class, workshop, talk, event, festival, volunteer, credential, freeday |
| `t`, `zip` | Town or venue label, and ZIP code (used for the map pin) |
| `w` | When, in words |
| `r` | Repeat rule. `w`: weekdays (0 = Monday). `n`: list of [nth, weekday], with -1 for last. `m`: months allowed. `t`: start time "HH:MM". `x`: skipped dates. `from` and `until`: active window. |
| `d` | Dated items: [start, end or null, title, time or null] |
| `cost`, `tier`, `f`, `free` | Cost text; cost band; 1 = free, 2 = cheap or has a discount route, 0 = paid or unknown; how to get it free or cheaper |
| `cad`, `fmt`, `phys`, `commit`, `mode` | Frequency, format, physical effort, what joining takes, and how you take part |
| `s` | v = confirmed, a = active (schedule not re-checked), k = listed from general knowledge, u = uncertain |
| `u`, `note` | Link and note |
| `lat`, `lon`, `st`, `co` | Filled in by `tools/add_coords.py`: position, state and county |

To add an entry, append an object with at least `n`, `c`, `k`, `t`, `zip`, `w` and `s`. Then run `pip install zipcodes` and `python tools/add_coords.py`. 


## Crawler

`tools/crawl.py` reads `data/sources.json` and, for each source, looks for a machine-readable calendar. It tries the feed the source lists, then any iCal or RSS feed its home page advertises, then common endpoints for WordPress (The Events Calendar), Localist, LibCal and Meetup. It writes:

- `data/events.json`: dated events in the next 365 days, classified by topic and type and placed by the ZIP code in the event's address
- `data/mentions.json`: recent Reddit and RSS posts that may announce events
- `data/sources-status.json`: which method worked for each source

`.github/workflows/crawl.yml` runs it every day on GitHub's servers. Hand-added sources go in `data/sources-extra.json`, which the crawler merges at run time, so a rebuild of `sources.json` keeps them. The crawler also reads Campus Labs Engage public-event feeds (`<school>.campuslabs.com/engage/events.rss`), which many colleges use. To add a source, append an object to `data/sources-extra.json` with `id`, `name`, `home`, a default topic `c` and a default `zip`. Set `type` to `manual` for sites that need a login, such as Facebook and Discord; those show on the Sources tab as links only.

Reddit feeds are experimental: Reddit sometimes refuses requests from GitHub's servers, and the crawler skips them when it does.

## License

Everything here is released under the Viral Public License (see `LICENSE`).

## Automation

`.github/workflows/links.yml` runs `tools/check_links.py` every Monday on GitHub's servers. The script writes `data/links.json`, and the pages flag any link that failed. Nothing depends on an outside service.

## Certification harvester

`tools/harvest_certs.py` runs in the same daily GitHub Actions job, after the event crawler. It reads `data/cert-sources.json` and collects dated certification courses from national and regional providers: the National Association for Interpretation (Certified Interpretive Guide and related courses), NOLS, Wilderness Medical Associates and SOLO wilderness medicine, Leave No Trace, Pennsylvania Master Naturalist, Rutgers continuing-education programs, Project Learning Tree and Project WILD, county EMS and fire academies, French exam centers and others. It keeps courses in NJ, PA, NY, DE, MD and CT, plus online courses, and writes `data/certs-feed.json` and `data/certs-status.json`. The page adds these to the Certs tab and calendar.

Each source is either `feed` (an iCal, WordPress Events Calendar or Localist feed, found the same way as the event crawler) or `text` (listing pages read as text blocks; the script finds a date and the nearest course title in each block). `kw` limits titles to a pattern, `region: true` drops courses outside the region, and `pages` walks numbered listing pages. The `areas` list maps course titles to certification areas. The page also uses it to tag crawled events from nature centers and other sources whose titles mention a certificate, license, exam, instructor course or educator workshop. To add a provider, add an entry to `make_cert_sources.py` (or edit `data/cert-sources.json` directly). If a provider changes its page layout, its count in `data/certs-status.json` drops to 0; check that file after a few runs.

### Rocks, minerals, fossils and archaeology

The same script runs a second time with `data/earth-sources.json` (`python tools/harvest_certs.py data/earth-sources.json`). It reads the Mindat show list, the Rock & Gem and XpoPress state show calendars, and the event pages of the Franklin and Sterling Hill museums, Edelman Fossil Park, the Rutgers Geology Museum, the Monmouth Museum, the University of Delaware Mineralogical Museum and the regional paleontology and archaeology societies. It writes `data/earth-feed.json` and `data/earth-status.json`; the page lists the results under "Rocks, fossils & digs". To add a source, edit `tools/make_earth_sources.py` and run it, or edit the JSON file.

### Library book sales and flea markets

A third run of the same script uses `data/market-sources.json` (built by `tools/make_market_sources.py`). It reads the BookSaleFinder pages for New Jersey, Pennsylvania and Delaware, the FleaMapKet event list and the New Jersey Punk Rock Flea Market site, and writes `data/market-feed.json` and `data/market-status.json`. Sales outside the site's counties are dropped: the script looks up the town's ZIP code and county, and keeps an item only if that county is in `data/counties.json`. Estate sales, auctions and yard sales are not scraped; the site links to the services that list them (EstateSales.NET, EstateSales.org, AuctionZip, HiBid, gsalr).

## Things Grabber (sites that block robots)

`grabber/` is a browser extension (load it unpacked from chrome://extensions in Developer mode; steps in `grabber/HOW-TO-USE.txt`). It opens listing pages in your own browser, follows their item links, reads schema.org event and place data (or map tags and coordinates on the page), and saves CSV files to `Downloads/things-grab/`. Sources: Atlas Obscura (all of North America), Roadside America, Weird NJ, Eventbrite, Idealist, VolunteerMatch, Volunteer.gov, NJ.com, Visit NJ, the American Chestnut Foundation and AllEvents; edit `grabber/sources.json` to add more. `tools/ingest_grabs.py` turns the files into `data/grabbed.json` (events, shown like crawled events) and `data/notable-found.json` (odd places, a map layer); `push_to_github.bat` runs it whenever the folder has files.

## Places, trails and notable places

`tools/places.py` fetches one 1-degree square at a time from OpenStreetMap (places, route relations and named paths, clipped to the square) and writes `data/cells/<lat>_<lon>.json` and `data/cells/index.json`. It starts at the square nearest its seed point and spreads outward, then refreshes squares older than 120 days. If a square is too big for one query, it splits it in four. `tools/notable.py` reads Wikidata through the QLever endpoint (falling back to the Wikidata Query Service) and writes `data/notable-<group>.json`. `tools/cert_demand.py` reads recent postings on the NAAEE job board and writes `data/cert-demand.json`, shown on the Certs tab as "what employers ask for".

`.github/workflows/places.yml` (installed from `setup/places.yml`) runs places.py for 50 minutes every day, and notable.py and cert_demand.py on the 1st of each month or when started by hand. A full pass over North America takes many weeks; squares nearest the seed fill first.

## Trail map (old)

`tools/trails.py` builds `data/trails.json` from OpenStreetMap: hiking, horse, mountain-bike and paddling route relations, bike routes that are trails rather than roads, and named paths and bridleways that are not part of a route. One trail mapped as separate hiking, bike and horse routes over the same ground is kept once, with the other uses listed. Geometry is simplified to about 25 m and stored as delta-encoded integers. The map's Trails button loads the file only when it is turned on.

`tools/trails.py` is now a library for `tools/places.py`, which puts trails into the same squares as places; the separate monthly trail workflow is retired.

## Skills index

`data/skills.json` lists 170 skills in 18 families (crafts, trades, field skills, sciences and other pursuits). It draws on Wikipedia's Outline of crafts and the Heritage Crafts Red List of Endangered Crafts; `rl: true` marks Red List crafts. Each skill has `kw`, lowercase text fragments. The page tags every entry, including crawled feed events, by matching these against its name, description and notes; entries can also carry an explicit `sk` list. The Skills tab shows how many listings each skill has and lists the skills with none, which are the gaps to search for next.
