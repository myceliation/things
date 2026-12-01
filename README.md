# Things

Clubs, classes, meetups, talks, festivals and volunteer programs in New Jersey and two rings of neighboring counties (NY, PA, DE, MD, CT). It covers things to join or take part in, not places to visit.

- `index.html` is the public view: map, list, calendar, and a guide to free and cheap entry.
- `me/` is a personal view of the same data. It has a weekly pick, function layers, goal tracks, deadlines, New Jersey environmental education centers, and a saved list. Saved marks stay in the visitor's browser.

To publish from Windows, run `push_to_github.bat`. It checks for git and the GitHub CLI, signs you in if needed, creates or updates the repository, turns on GitHub Pages, and starts the first crawl. Run it again after any edit to push the changes.

No build step is needed. The pages read the JSON files in `data/` directly.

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

To add an entry, append an object with at least `n`, `c`, `k`, `t`, `zip`, `w` and `s`. Then run `pip install zipcodes` and `python tools/add_coords.py`. Personal tags for `me/` are in `data/me-tags.json`, keyed by entry `id`.

`data/centers.json` lists New Jersey nature and environmental education centers, plus networks for environmental educators.

## Crawler

`tools/crawl.py` reads `data/sources.json` and, for each source, looks for a machine-readable calendar. It tries the feed the source lists, then any iCal or RSS feed its home page advertises, then common endpoints for WordPress (The Events Calendar), Localist, LibCal and Meetup. It writes:

- `data/events.json`: dated events in the next 120 days, classified by topic and type and placed by the ZIP code in the event's address
- `data/mentions.json`: recent Reddit and RSS posts that may announce events
- `data/sources-status.json`: which method worked for each source

`.github/workflows/crawl.yml` runs it every day on GitHub's servers. To add a source, append an object to `data/sources.json` with `id`, `name`, `home`, a default topic `c` and a default `zip`. Set `type` to `manual` for sites that need a login, such as Facebook and Discord; those show on the Sources tab as links only.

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

## Trail map

`tools/trails.py` builds `data/trails.json` from OpenStreetMap: hiking, horse, mountain-bike and paddling route relations, bike routes that are trails rather than roads, and named paths and bridleways that are not part of a route. One trail mapped as separate hiking, bike and horse routes over the same ground is kept once, with the other uses listed. Geometry is simplified to about 25 m and stored as delta-encoded integers. The map's Trails button loads the file only when it is turned on.

The workflow `.github/workflows/trails.yml` (installed from `setup/trails.yml`) runs the script on the 3rd of each month, whenever `tools/trails.py` changes, and on demand from the Actions tab. A full download takes from several minutes to over an hour, depending on how busy the public Overpass servers are; `--cache FOLDER` saves each answer so a stopped run can resume. Trail data © OpenStreetMap contributors, under the Open Database License.

## Skills index

`data/skills.json` lists 170 skills in 18 families (crafts, trades, field skills, sciences and other pursuits). It draws on Wikipedia's Outline of crafts and the Heritage Crafts Red List of Endangered Crafts; `rl: true` marks Red List crafts. Each skill has `kw`, lowercase text fragments. The page tags every entry, including crawled feed events, by matching these against its name, description and notes; entries can also carry an explicit `sk` list. The Skills tab shows how many listings each skill has and lists the skills with none, which are the gaps to search for next.
