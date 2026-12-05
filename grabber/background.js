// Things Grabber: reads listing pages in background tabs, follows item links, and saves events and places to CSV.
// It only runs when you press Start, opens a few pages at a time, and waits between pages.
const sleep = ms => new Promise(r => setTimeout(r, ms));
const COLS = ["source", "kind", "name", "start", "end", "time", "venue", "address", "zip", "lat", "lon", "url", "description"];

// ---- runs inside each page ----
function extract() {
  const out = [], flat = [];
  const walk = o => { if (!o || typeof o !== "object") return; if (Array.isArray(o)) { o.forEach(walk); return; }
    flat.push(o); if (o["@graph"]) walk(o["@graph"]); if (o.itemListElement) walk(o.itemListElement); if (o.item) walk(o.item); };
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) { try { walk(JSON.parse(s.textContent)); } catch (e) {} }
  const typ = o => [].concat(o["@type"] || []).join(" ");
  const txt = v => (typeof v === "string" ? v : v && (v.name || v["@value"]) || "").toString().replace(/\s+/g, " ").trim();
  for (const o of flat) {
    const t = typ(o);
    const isEv = /Event\b|Event$|VolunteerAction|Course/.test(t), isPl = /Place|Attraction|Landmark|Museum|Park|LocalBusiness|Restaurant|CafeOrCoffeeShop|Library|Zoo|Aquarium|NaturalFeature/.test(t);
    if (!isEv && !isPl) continue;
    const loc = isEv ? ([].concat(o.location || [])[0] || {}) : o, ad = loc.address || {}, geo = loc.geo || o.geo || {};
    out.push({ kind: isEv ? "event" : "place", name: txt(o.name), start: (o.startDate || "").toString(), end: (o.endDate || "").toString(),
      venue: isEv ? txt(loc.name) : "", address: typeof ad === "string" ? ad : [ad.streetAddress, ad.addressLocality, ad.addressRegion].filter(Boolean).join(", "),
      zip: (typeof ad === "object" && ad.postalCode) || "", lat: geo.latitude || "", lon: geo.longitude || "", url: o.url || location.href,
      description: txt(o.description).slice(0, 240) });
  }
  // places without structured data: map meta tags or coordinates written on the page
  if (!out.length) {
    const m = n => (document.querySelector(`meta[property="${n}"],meta[name="${n}"]`) || {}).content || "";
    let lat = m("place:location:latitude") || m("og:latitude") || m("geo.position").split(";")[0], lon = m("place:location:longitude") || m("og:longitude") || m("geo.position").split(";")[1];
    const el = document.querySelector("[data-lat][data-lng],[data-latitude][data-longitude]");
    if (!lat && el) { lat = el.dataset.lat || el.dataset.latitude; lon = el.dataset.lng || el.dataset.longitude; }
    if (!lat) { const c = (document.body ? document.body.innerText : "").match(/(-?\d{1,2}\.\d{3,}),\s*(-?\d{2,3}\.\d{3,})/); if (c) { lat = c[1]; lon = c[2]; } }
    const title = (m("og:title") || document.title || "").replace(/\s*[|–-]\s*(Atlas Obscura|Roadside America|Weird NJ).*$/i, "").trim();
    if (lat && lon && title) out.push({ kind: "place", name: title, start: "", end: "", venue: "", address: "", zip: "", lat, lon, url: location.href, description: m("og:description").slice(0, 240) });
    else { // "Name, Town, State" titles (Roadside America and others): the ingest script finds the town
      const t = title.match(/^(.+?),\s*([^,]+),\s*([A-Za-z .]+)$/);
      if (t && /(tip|story|places?|attraction)/i.test(location.pathname)) out.push({ kind: "place", name: t[1], start: "", end: "", venue: "", address: `${t[2]}, ${t[3]}`, zip: "", lat: "", lon: "", url: location.href, description: "" });
    }
  }
  const links = [...document.querySelectorAll("a[href]")].map(a => a.href.split("#")[0]).filter(h => h.startsWith("http"));
  return { rows: out, links: [...new Set(links)] };
}

async function readPage(url) {
  const tab = await chrome.tabs.create({ url, active: false });
  try {
    for (let i = 0; i < 60; i++) { const t = await chrome.tabs.get(tab.id); if (t.status === "complete") break; await sleep(500); }
    await sleep(3000);   // let script-built lists finish drawing
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: extract });
    return res.result || { rows: [], links: [] };
  } finally { try { await chrome.tabs.remove(tab.id); } catch (e) {} }
}

const csvCell = v => { v = String(v ?? ""); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
async function flush(id, rows, part) {
  if (!rows.length) return;
  const body = [COLS.join(","), ...rows.map(r => COLS.map(c => csvCell(c === "source" ? id : r[c])).join(","))].join("\n");
  await chrome.downloads.download({ url: "data:text/csv;charset=utf-8," + encodeURIComponent(body),
    filename: `things-grab/${id}-${new Date().toISOString().slice(0, 10)}-${part}.csv`, conflictAction: "uniquify", saveAs: false });
}

async function setStat(id, patch) { const s = (await chrome.storage.local.get("stat")).stat || {}; s[id] = { ...(s[id] || {}), ...patch, at: Date.now() }; await chrome.storage.local.set({ stat: s }); }

function expand(src, cfg) {
  if (!src.states) return src.lists;
  const out = [];
  for (const st of cfg.states) { const nm = cfg.statenames[st] || st.toLowerCase();
    for (const u of src.lists) out.push(u.replace("{state}", nm).replace("{STATE}", st).replace("{statename}", encodeURIComponent(nm.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase())))
      .replace("{statename-dash}", nm)); }
  return out;
}

async function runSource(src, cfg) {
  // pages read recently are skipped: listings for 5 days (so a stopped run resumes), single items for 60 days
  const seen = (await chrome.storage.local.get("seen2")).seen2 || {}, now = Date.now();
  const fresh = (u, days) => seen[u] && now - seen[u] < days * 864e5, mark = u => { seen[u] = Date.now(); };
  let rows = [], part = 1, total = 0, errs = 0;
  const lists = expand(src, cfg), rx = new RegExp(src.item, "i");
  await setStat(src.id, { state: "run", rows: 0, err: "" });
  for (const [i, lu] of lists.entries()) {
    if (!(await chrome.storage.local.get("running")).running) break;
    if (fresh(lu, 5)) continue;
    try {
      const p = await readPage(lu);
      rows.push(...p.rows);
      // listing pages that already carry full event data (Eventbrite and others) need no item visits
      const items = p.rows.filter(r => r.start || r.lat).length >= 5 ? [] : p.links.filter(h => rx.test(h) && !fresh(h, 60)).slice(0, src.max || 40);
      for (const it of items) {
        if (!(await chrome.storage.local.get("running")).running) break;
        await sleep((cfg.gap || 5) * 1000);
        try { const q = await readPage(it); rows.push(...q.rows.map(r => ({ ...r, url: r.url || it }))); mark(it); }
        catch (e) { errs++; }
      }
      mark(lu);
    } catch (e) { errs++; await setStat(src.id, { err: String(e).slice(0, 120) }); }
    total += rows.length;
    if (rows.length >= 150 || i === lists.length - 1) { await flush(src.id, rows, part++); rows = []; }
    { const ks = Object.keys(seen); if (ks.length > 40000) for (const k of ks.sort((a, b) => seen[a] - seen[b]).slice(0, ks.length - 40000)) delete seen[k]; }
    await chrome.storage.local.set({ seen2: seen });
    await setStat(src.id, { state: "run", rows: total, lists: `${i + 1}/${lists.length}`, errs });
    await sleep((cfg.gap || 5) * 1000);
  }
  await flush(src.id, rows, part);
  await setStat(src.id, { state: total ? "ok" : "empty", rows: total, errs });
}

async function loop() {
  const cfg = await (await fetch(chrome.runtime.getURL("sources.json"))).json();
  const opt = await chrome.storage.local.get(["groups", "states", "gap"]);
  cfg.states = (opt.states || cfg.states.join(",")).split(/[\s,]+/).map(s => s.trim().toUpperCase()).filter(Boolean);
  cfg.gap = opt.gap || 5;
  const groups = opt.groups || ["odd", "volunteer", "events"];
  for (const src of cfg.sources) {
    if (!(await chrome.storage.local.get("running")).running) break;
    if (!groups.includes(src.group)) continue;
    try { await runSource(src, cfg); } catch (e) { await setStat(src.id, { state: "err", err: String(e).slice(0, 120) }); }
  }
  await chrome.storage.local.set({ running: false });
}
chrome.runtime.onMessage.addListener(m => { if (m.cmd === "start") loop(); });
chrome.runtime.onStartup.addListener(async () => { if ((await chrome.storage.local.get("running")).running) loop(); });
