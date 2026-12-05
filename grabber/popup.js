const $ = id => document.getElementById(id);
let first = true;
async function show() {
  const cfg = await (await fetch(chrome.runtime.getURL("sources.json"))).json();
  const s = await chrome.storage.local.get(["stat", "running", "groups", "states", "gap"]);
  const groups = s.groups || ["odd", "volunteer", "events"];
  if (first) { document.querySelectorAll(".g").forEach(c => c.checked = groups.includes(c.value)); first = false; }
  if (!$("states").value) $("states").value = s.states || cfg.states.join(",");
  if (!$("gap").value) $("gap").value = s.gap || 5;
  $("run").textContent = s.running ? "Running…" : "Stopped.";
  const st = s.stat || {};
  $("tab").innerHTML = cfg.sources.map(x => { const z = st[x.id] || {};
    return `<tr><td><span class="l ${z.state || ""}" title="${z.state || "not run"}"></span></td><td>${x.label}<div class="n">${z.state ? `${z.rows || 0} rows${z.lists ? " · lists " + z.lists : ""}${z.errs ? " · " + z.errs + " pages failed" : ""}${z.err ? " · " + z.err : ""}` : "not run yet"}</div></td></tr>`; }).join("");
}
async function saveOpts() {
  await chrome.storage.local.set({ groups: [...document.querySelectorAll(".g")].filter(c => c.checked).map(c => c.value),
    states: $("states").value, gap: Math.max(2, parseFloat($("gap").value) || 5) });
}
$("start").onclick = async () => { await saveOpts(); await chrome.storage.local.set({ running: true }); chrome.runtime.sendMessage({ cmd: "start" }); show(); };
$("stop").onclick = async () => { await chrome.storage.local.set({ running: false }); show(); };
$("reset").onclick = async () => { await chrome.storage.local.set({ running: false, seen2: {}, stat: {} }); show(); };
show(); setInterval(show, 2000);
