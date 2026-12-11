{
const PAGE=document.body.dataset.page, ROOT=PAGE==="me"?"../":"./";
const CATS={nature:["Nature & field science","#2e7d32"],earth:["Rocks, fossils & digs","#a0522d"],history:["History, collecting & decay","#607d8b"],
art:["Art: painting, drawing, sculpture","#d81b60"],craft:["Craft & trades","#ef6c00"],music:["Music & dance","#1e88e5"],words:["Writing, language & ideas","#c49000"],
games:["Games","#e53935"],tech:["Tech, radio & making","#3949ab"],talks:["Talks, astronomy & science nights","#00897b"],weird:["Weird, death & esoteric","#8e24aa"],
outdoor:["Outdoors & fitness","#7cb342"],social:["Social: cafés, leagues, people your age","#f06292"],volunteer:["Volunteer & stewardship","#00acc1"],homestead:["Bees, homestead & food","#ff8f00"],skills:["Courses & credentials","#5d4037"],shops:["Books, thrift & flea markets","#546e7a"],food:["Food: notable, old and extreme","#c62828"]};
const KINDS={club:"Club or society",meetup:"Meetup, jam or open session",class:"Class or course",workshop:"Workshop",talk:"Talk or lecture series",
event:"Event night",place:"Shop, museum or site",market:"Market or sale",festival:"Festival, fair, show or conference",volunteer:"Volunteer program",credential:"Credential or certificate",freeday:"Free or pay-what-you-wish day"};
const TIERS=["free","under $20","$20–$99","$100+","unknown"],CADS=["weekly","twice monthly","monthly","annual","dated","self-paced","ongoing"];
const ST={v:["confirmed","b-v"],a:["active",""],k:["listed",""],u:["uncertain","b-u"],w:["listed",""],c:["from a feed","b-v"]};

const MARKS=["","want","going","been","skip"],MLAB={"":"＋ Save",want:"Want",going:"Going",been:"Been",skip:"Skip"};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const $=id=>document.getElementById(id);
const _iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const WSTART=(()=>{const d=new Date();d.setDate(d.getDate()-60);return _iso(d)})(),REND=(()=>{const d=new Date();d.setFullYear(d.getFullYear()+1);return _iso(d)})(); // rolling: 60 days back, one year ahead
const WHEN={upcoming:"Upcoming and ongoing",today:"Today",d4:"Next 4 days",week:"Next 7 days",month:"Next 30 days",q:"Next 90 days",past:"Already happened",any:"Any time, past included"};
let SK=null,SKRX=[],SKN={},CDEM=null,CDEM_ME=null;
let OCCBY={},E=[],OCC=[],G=null,TAGS={},CEN={centers:[],networks:[]},LINKS={},SRC={sources:[]},SSTAT={},MENT=[],FEEDBUILT="",sel=null;
const mk=e=>String(e.xid||e.id);
const miles=(a,b,c,d)=>{const r=Math.PI/180,x=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2;return 7917.6*Math.asin(Math.sqrt(x))};
const st={near:null,q:"",drive:999,area:"",base:0,free:false,unc:false,cats:new Set(Object.keys(CATS)),kinds:new Set(Object.keys(KINDS)),tier:"",cad:"",fmt:"",phys:"",
  spec:false,mine:false,skill:"",feeds:true,campus:true,centers:PAGE==="me",month:null,day:null,seed:1,when:"upcoming"};
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
let marks=load("things.marks",{});
st.solo=load("things.solo",false);st.things=load("things.th."+PAGE,true);
{const f=load("things.f."+PAGE,null);if(f){Object.assign(st,{drive:999,area:f.area??"",base:f.base??0,free:!!f.free,unc:!!f.unc,tier:f.tier??"",cad:f.cad??"",fmt:f.fmt??"",phys:f.phys??"",when:WHEN[f.when]?f.when:"upcoming",near:f.near&&f.near.lat!=null?f.near:null});
  if(f.cats)st.cats=new Set(f.cats);if(f.kinds)st.kinds=new Set(f.kinds);}}
const saveF=()=>save("things.f."+PAGE,{near:st.near,when:st.when,drive:st.drive,area:st.area,base:st.base,free:st.free,unc:st.unc,tier:st.tier,cad:st.cad,fmt:st.fmt,phys:st.phys,cats:[...st.cats],kinds:[...st.kinds]});
const todayISO=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`};
const addDays=(s,n)=>{const d=new Date(s+"T12:00");d.setDate(d.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`};
const fmtT=t=>{let [h,m]=t.split(":").map(Number);const ap=h>=12?"PM":"AM";h=h%12||12;return `${h}:${String(m).padStart(2,"0")} ${ap}`};
const fmtD=s=>new Date(s+"T12:00").toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",year:s.slice(0,4)!==todayISO().slice(0,4)?"numeric":undefined});

function expand(e){
  const out=[],r=e.r;
  if(r){let a=r.from||WSTART;if(a<WSTART)a=WSTART;const b=r.until&&r.until<REND?r.until:REND;const x=new Set(r.x||[]);
    for(let t=Date.parse(a+"T00:00Z");t<=Date.parse(b+"T00:00Z");t+=864e5){
      const d=new Date(t),ds=d.toISOString().slice(0,10),wd=(d.getUTCDay()+6)%7,mo=d.getUTCMonth()+1;
      if(r.m&&!r.m.includes(mo)||x.has(ds))continue;
      let hit=!!(r.w&&r.w.includes(wd));
      if(r.n){const dom=d.getUTCDate(),dim=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
        for(const [n,w] of r.n)if(w===wd&&(n===Math.ceil(dom/7)||(n===-1&&dom+7>dim)))hit=true;}
      if(hit)out.push({e:e.id,d:ds,tm:r.t||null,ti:null,rec:1});}}
  for(const [s0,s1,ti,tm] of (e.d||[]))out.push({e:e.id,d:s0,d2:s1,tm,ti,rec:0});
  return out;
}
let NXT=null;const nextD=e=>{if(!NXT){NXT={};const t=todayISO();for(const o of OCC)if((o.d2||o.d)>=t&&(!NXT[o.e]||o.d<NXT[o.e]))NXT[o.e]=o.d}return NXT[e.id]||"9999"};
const mins=o=>null,dmin=e=>null,fromL=()=>"";
function inWhen(e){
  if(st.when==="any")return true;const o=OCCBY[e.id],t=todayISO();
  if(!o||!o.length)return st.when==="upcoming";
  const [a,b]={upcoming:[t,"9999"],today:[t,t],d4:[t,addDays(t,3)],week:[t,addDays(t,6)],month:[t,addDays(t,29)],q:[t,addDays(t,89)],past:["0000",addDays(t,-1)]}[st.when];
  return st.when==="past"?o.some(x=>x.d<=b)&&!o.some(x=>(x.d2||x.d)>=t):o.some(x=>(x.d2||x.d)>=a&&x.d<=b);
}
function pass(e,ig,noWhen){
  if(noWhen!==true&&!inWhen(e))return false;
  if(ig!==true&&st.skill&&!(e.sk||[]).includes(st.skill))return false;
  if(!st.cats.has(e.c)||!st.kinds.has(e.k))return false;
  if(st.free&&!(e.f>0))return false; if(st.unc&&e.s==="u")return false;
  if(st.drive<999&&(dmin(e)==null||dmin(e)>st.drive))return false;
  if(st.area==="none"&&e.st)return false; if(st.area&&st.area!=="none"&&e.st!==st.area)return false;
  if(st.tier&&e.tier!==st.tier)return false; if(st.cad&&e.cad!==st.cad)return false; if(st.fmt&&e.fmt!==st.fmt)return false; if(st.phys&&e.phys!==st.phys)return false;
  if(st.mine&&!marks[mk(e)])return false;
  if(e.crawled&&!st.feeds)return false; if(e.campus&&!st.campus)return false;
  if(st.near&&(e.lat==null||e.fmt==="online"||miles(st.near.lat,st.near.lon,e.lat,e.lon)>st.near.mi))return false;
  const q=st.q.trim().toLowerCase();
  if(q){const h=(e.n+" "+e.t+" "+e.w+" "+(e.note||"")+" "+CATS[e.c][0]+" "+KINDS[e.k]+" "+(e.co||"")+" "+(e.st||"")+" "+(e.src||"")).toLowerCase();if(!q.split(/\s+/).every(w=>h.includes(w)))return false}
  return true;
}
function card(e,extra=""){
  const c=CATS[e.c],s=ST[e.s],m=marks[mk(e)]||"",mn=dmin(e);
  return `<article class="card"><button class="star" data-id="${mk(e)}" data-s="${m}" aria-label="Save status: ${MLAB[m]}">${MLAB[m]}</button>
  <h3><span class="dot" style="background:${c[1]}"></span> ${esc(e.n)}</h3>
  <div class="meta">${esc(KINDS[e.k])} · ${esc(e.t)}${e.st&&e.st!=="NJ"?", "+esc(e.st):""}</div>
  ${e.w?`<p style="margin:8px 0 0">${esc(e.w)}</p>`:""}
  ${e.cost?`<div class="freeline">Cost: ${esc(e.cost)}</div>`:""}
  ${e.free?`<div class="freeline"><b>Free or cheaper:</b> ${esc(e.free)}</div>`:""}
  ${e.note?`<div class="note" style="margin-top:6px">${esc(e.note)}</div>`:""}
  <div class="tags"><span class="tag ${s[1]}">${s[0]}${e.crawled?": "+esc(e.src):""}</span>${e.campus?`<span class="tag">campus event: check that it is open to visitors</span>`:""}<span class="tag">${esc(c[0])}</span><span class="tag">${esc(e.cad)}</span><span class="tag">${esc(e.fmt)}</span><span class="tag">${esc(e.tier)}</span><span class="tag">effort: ${esc(e.phys)}</span><span class="tag">${esc(e.commit)}</span>${e.u&&LINKS[e.u]&&!LINKS[e.u].ok?`<span class="tag b-u">link failed ${esc(LINKS[e.u].checked)}</span>`:""}</div>
  ${extra}
  ${e.u?`<div style="margin-top:8px"><a href="${esc(e.u)}" target="_blank" rel="noopener">${esc(e.u.replace(/^https?:\/\/(www\.)?/,"").replace(/\/$/,""))}</a></div>`:""}</article>`;
}
function centerCard(c){
  return `<article class="card"><h3><span class="sq"></span> ${esc(c.n)}</h3><div class="meta">${esc(c.op)} · ${esc(c.t)}, ${esc(c.co)} County · </div>
  ${c.note?`<p style="margin:8px 0 0">${esc(c.note)}</p>`:""}<div class="tags"><span class="tag">${c.s==="w"?"on the Wikipedia list of NJ nature centers":c.s==="a"?"active, from other sources":"listed from general knowledge"}</span></div>
  ${c.u?`<div style="margin-top:8px"><a href="${esc(c.u)}" target="_blank" rel="noopener">${esc(c.u.replace(/^https?:\/\/(www\.)?/,"").replace(/\/$/,""))}</a></div>`:""}</article>`;
}
function nextFor(e){const t=todayISO();const n=OCC.filter(o=>o.e===e.id&&(o.d2||o.d)>=t).slice(0,4);
  return n.length?`<p class="note">Next in calendar: ${n.map(o=>esc(fmtD(o.d))+(o.tm?" "+esc(fmtT(o.tm)):"")).join(" · ")}</p>`:"";}

/* ---------- filters UI ---------- */
function opt(v,l,cur){return `<option value="${esc(v)}"${v===cur?" selected":""}>${esc(l)}</option>`}
function renderFilters(){
  const act=(Object.keys(CATS).length-st.cats.size?1:0)+(Object.keys(KINDS).length-st.kinds.size?1:0)+[st.free,st.unc,st.mine,st.area,st.tier,st.cad,st.fmt,st.phys,st.base].filter(Boolean).length;
  $("filters").innerHTML=`<div class="row"><input id="q" type="search" placeholder="Search anything, or a town to look near" aria-label="Search" autocomplete="off" value="${esc(st.q)}" aria-controls="qdrop"><select id="when" aria-label="When">${Object.entries(WHEN).map(([v,l])=>opt(v,l,st.when)).join("")}</select><div id="qdrop" class="qdrop" role="listbox" hidden></div></div>
  ${st.near?`<div class="row"><button class="chip" id="nearClear" aria-pressed="true">Near ${esc(st.near.n)} ✕</button><select id="nearmi" aria-label="How far">${[2,5,10,25,50,100,250].map(m=>opt(String(m),"within "+m+" miles",String(st.near.mi))).join("")}</select></div>`:""}${st.skill?`<div class="row"><button class="chip" id="skClear" aria-pressed="true">Skill: ${esc(SKN[st.skill]||st.skill)} ✕</button></div>`:""}
  <details id="fbox"><summary>Filters${act?` <span class="count">(${act} set)</span>`:""}</summary><div class="filters" style="margin-top:4px"><div class="row">
</div>
  <div class="row"><button class="chip" id="freeOnly" aria-pressed="${st.free}">Free or cheap only</button><button class="chip" id="hideUnc" aria-pressed="${st.unc}">Hide uncertain</button>
  <button class="chip" id="feedsOn" aria-pressed="${st.feeds}">Include feed events</button><button class="chip" id="campusOn" aria-pressed="${st.campus}">Include campus events</button>${PAGE==="me"?`<button class="chip" id="mineOnly" aria-pressed="${st.mine}">Saved only</button>`:""}</div>
  <details><summary>Topics <span class="count">(${st.cats.size} of ${Object.keys(CATS).length})</span></summary>
   <div class="row" style="margin:6px 0"><button class="chip" data-all="cats">All</button><button class="chip" data-none="cats">None</button><button class="chip" data-solo="1" aria-pressed="${st.solo}">Tap picks just one</button></div>
   <div class="row">${Object.entries(CATS).map(([k,v])=>`<button class="chip" data-cat="${k}" aria-pressed="${st.cats.has(k)}"><span class="dot" style="background:${v[1]}"></span>${esc(v[0])}</button>`).join("")}</div></details>
  <details><summary>Type <span class="count">(${st.kinds.size} of ${Object.keys(KINDS).length})</span></summary>
   <div class="row" style="margin:6px 0"><button class="chip" data-all="kinds">All</button><button class="chip" data-none="kinds">None</button><button class="chip" data-solo="1" aria-pressed="${st.solo}">Tap picks just one</button></div>
   <div class="row">${Object.entries(KINDS).map(([k,v])=>`<button class="chip" data-kind="${k}" aria-pressed="${st.kinds.has(k)}">${esc(v)}</button>`).join("")}</div></details>
  <details><summary>More filters</summary><div class="row" style="margin-top:6px">
   <select id="area" aria-label="State">${[["","All areas"],["NJ","New Jersey"],["PA","Pennsylvania"],["NY","New York"],["DE","Delaware"],["MD","Maryland"],["CT","Connecticut"],["none","Online or statewide"]].map(([v,l])=>opt(v,l,st.area)).join("")}</select>
   <select id="tier" aria-label="Cost">${[["","Any cost"],...TIERS.map(t=>[t,t==="unknown"?"Cost not listed":t[0].toUpperCase()+t.slice(1)])].map(([v,l])=>opt(v,l,st.tier)).join("")}</select>
   <select id="cad" aria-label="How often">${[["","Any frequency"],...CADS.map(c=>[c,c[0].toUpperCase()+c.slice(1)])].map(([v,l])=>opt(v,l,st.cad)).join("")}</select>
   <select id="fmt" aria-label="Format">${[["","Any format"],["in person","In person"],["hybrid","Hybrid"],["online","Online"]].map(([v,l])=>opt(v,l,st.fmt)).join("")}</select>
   <select id="phys" aria-label="Physical effort">${[["","Any effort"],["low","Low effort"],["moderate","Moderate effort"],["high","High effort"]].map(([v,l])=>opt(v,l,st.phys)).join("")}</select>
  </div></details></div></details><div class="count" id="count"></div>`;
}
document.addEventListener("input",ev=>{if(ev.target.id==="nearmi"&&st.near){st.near.mi=+ev.target.value;saveF();renderAll(true);fitNear();return}
  const id=ev.target.id;if(!["q","base","drive","area","tier","cad","fmt","phys","when"].includes(id))return;
  const v=ev.target.value;if(id==="q"){st.q=v;qSuggest()}else if(id==="base"||id==="drive")st[id]=+v;else st[id]=v;saveF();renderAll(id!=="q");});
document.addEventListener("click",ev=>{
  const t=ev.target.closest("button");if(!t)return;
  if(t.id==="skClear"||t.dataset.sk!==undefined){st.skill=t.id==="skClear"||st.skill===t.dataset.sk?"":t.dataset.sk;renderFilters();renderAll();
    if(t.dataset.sk&&$("skcards"))$("skcards").scrollIntoView({behavior:"smooth",block:"start"});return;}
  if(t.classList.contains("star")){const id=t.dataset.id,cur=marks[id]||"",nx=MARKS[(MARKS.indexOf(cur)+1)%MARKS.length];if(nx)marks[id]=nx;else delete marks[id];save("things.marks",marks);
    document.querySelectorAll(`.star[data-id="${id}"]`).forEach(b=>{b.dataset.s=nx;b.textContent=MLAB[nx];b.setAttribute("aria-label","Save status: "+MLAB[nx])});if(PAGE==="me"&&$("v-saved")&&!$("v-saved").hidden)renderSaved();return;}
  if(t.id==="nearClear"){st.near=null;saveF();renderFilters();renderAll(true);return}
  if(t.dataset.solo){st.solo=!st.solo;save("things.solo",st.solo);document.querySelectorAll("[data-solo]").forEach(b=>b.setAttribute("aria-pressed",st.solo));return}
  if(t.dataset.cat){const k=t.dataset.cat;if(st.solo)st.cats=new Set([k]);else st.cats.has(k)?st.cats.delete(k):st.cats.add(k);}
  else if(t.dataset.kind){const k=t.dataset.kind;if(st.solo)st.kinds=new Set([k]);else st.kinds.has(k)?st.kinds.delete(k):st.kinds.add(k);}
  else if(t.dataset.all){st[t.dataset.all]=new Set(Object.keys(t.dataset.all==="cats"?CATS:KINDS));}
  else if(t.dataset.none){st[t.dataset.none]=new Set();}
  else if(t.id==="freeOnly")st.free=!st.free; else if(t.id==="hideUnc")st.unc=!st.unc; else if(t.id==="mineOnly")st.mine=!st.mine; else if(t.id==="feedsOn")st.feeds=!st.feeds; else if(t.id==="campusOn")st.campus=!st.campus;
  else return;
  saveF();const open=[...document.querySelectorAll("#filters details")].map(d=>d.open);renderFilters();document.querySelectorAll("#filters details").forEach((d,i)=>d.open=open[i]);renderAll(true);
});

/* ---------- map: Leaflet, North America. Things from the lists, places and trails from OpenStreetMap cells,
   notable places from Wikidata. Tapping where several pins overlap fans them out on elastic strings. ---------- */
const PLC={park:["Parks and preserves","#3f8f3a","out"],trailhead:["Trailheads","#6b8e23","out"],climb:["Climbing","#c17900","out"],gym:["Gyms and fitness","#8d6e63","out"],
 sport:["Sports: rinks, archery, fencing, disc golf, rowing","#00897b","out"],paddle:["Boat and paddle launches","#0277bd","out"],camp:["Campgrounds","#558b2f","out"],
 view:["Viewpoints, waterfalls, caves, springs","#00796b","out"],garden:["Gardens","#7cb342","out"],geo:["Outcrops and fossil sites","#a0522d","earth"],arch:["Archaeological sites","#795548","earth"],
 museum:["Museums and galleries","#6a1b9a","see"],zoo:["Zoos and aquariums","#2e7d32","see"],sight:["Attractions","#8e24aa","see"],obs:["Observatories and planetariums","#283593","see"],
 cafe:["Cafés","#a1887f","nook"],catcafe:["Cat, board-game and book cafés","#d81b60","nook"],lib:["Libraries","#1565c0","nook"],archive:["Archives","#37474f","nook"],
 seed:["Seed banks, seed and tool libraries","#827717","nook"],bookcase:["Little free libraries","#90a4ae","nook"],hack:["Hackerspaces and makerspaces","#3949ab","nook"],comm:["Community and arts centres","#ef6c00","nook"],
 books:["Bookshops","#546e7a","shop"],thrift:["Thrift, charity and antique shops","#78909c","shop"],hobby:["Game, comic, record and hobby shops","#e53935","shop"],coop:["Co-ops","#f9a825","shop"],market:["Markets","#ff8f00","shop"],
 bakery:["Bakeries and patisseries","#c98a3b","food"],sweets:["Chocolate and candy shops","#6d3b1f","food"],ice:["Ice cream","#ec7fb0","food"],
 world:["World food markets: Asian, Indian, Latin and more","#d84315","food"],foodshop:["Specialty food: cheese, spices, tea, delis, farm shops","#9e9d24","food"]};
const PGRP={out:"Outdoors, sport and fitness",earth:"Rocks and archaeology",see:"Day visits",nook:"Cafés, libraries and other nooks",shop:"Shops and markets",food:"Food shops and sweets"};
const NOT={weird:["Odd and unusual places","#6a1b9a"],found:["Atlas Obscura, Roadside America, Weird NJ (from the grabber)","#ad1457"],gone:["Ghost towns and drive-in theaters","#78909c"],deep:["Deep time: craters, caves, stones, mounds","#5d4037"],repo:["Archives, collections, seed banks, observatories","#263238"],food:["Notable food places (with a Wikipedia article)","#c62828"],mindat:["Mineral localities: mines, quarries, outcrops (Mindat)","#8d6e63"]};
const PZ=9,TZ=10,HIT=16,NA=[45,-96,3];
const PL_DEF=PAGE==="me"?["park","trailhead","climb","view","geo","arch","museum","sight","obs","catcafe","lib","archive","seed","hack","books","thrift","hobby","coop","market","comm","camp","paddle","sport","garden","zoo","bakery","sweets","ice","world","foodshop","cafe"]:Object.keys(PLC).filter(k=>k!=="bookcase");
st.pl=new Set(load("things.pl."+PAGE,PL_DEF));st.nt=new Set(load("things.nt."+PAGE,PAGE==="me"?["weird","found","deep","repo","food","mindat"]:["weird","found","deep","mindat"]));
st.trails=load("things.trails2",true);st.wx=false;
let MAP=null,RND=null,LY={},CIDX=null,CELLS={},CLOAD={},CLY={},NOTD={},SP=null,WX={},WXP={},HL=null;
const saveLayers=()=>{save("things.th."+PAGE,st.things);save("things.pl."+PAGE,[...st.pl]);save("things.nt."+PAGE,[...st.nt]);save("things.trails2",st.trails)};

function initMap(){
  const box=$("lmap");if(!box||MAP||box.clientWidth===0)return;
  MAP=L.map(box,{preferCanvas:true,zoomControl:false,minZoom:2,worldCopyJump:true});RND=L.canvas({padding:.4,tolerance:4});
  const dark=matchMedia("(prefers-color-scheme: dark)").matches;
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,className:dark?"tiles-dark":"tiles",
    attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors (map, places and trails, ODbL) · notable places: <a href="https://www.wikidata.org/">Wikidata</a> · mineral localities: <a href="https://www.mindat.org/">mindat.org</a>'}).addTo(MAP);
  for(const k of ["cov","near","trails","places","notable","things","stacks","centers","wx","hl"])LY[k]=L.layerGroup().addTo(MAP);
  const v=load("things.view."+PAGE,null);v?MAP.setView([v[0],v[1]],v[2]):MAP.setView([NA[0],NA[1]],NA[2]);
  MAP.on("movestart zoomstart",()=>closeSpider(true));
  MAP.on("moveend",()=>{const c=MAP.getCenter();save("things.view."+PAGE,[+c.lat.toFixed(4),+c.lng.toFixed(4),MAP.getZoom()]);loadCells();if(st.wx)loadWxGrid();});
  MAP.on("click",onMapClick);
  MAP.on("zoomend",()=>{const r=notR();LY.notable.eachLayer(l=>l.setRadius&&l.setRadius(r))});
  $("zin").onclick=()=>MAP.zoomIn();$("zout").onclick=()=>MAP.zoomOut();$("zre").onclick=()=>MAP.setView([NA[0],NA[1]],NA[2]);
  $("zme").onclick=()=>navigator.geolocation?.getCurrentPosition(p=>MAP.setView([p.coords.latitude,p.coords.longitude],11),()=>{$("mapnote").textContent="Location not available."},{maximumAge:6e5,timeout:8000});
  window.thingsMap=MAP;renderLayerPanel();renderMap();opt2("data/cells/index.json").then(j=>{CIDX=j||{cells:{},q:1e4};loadCells()});loadNotable();
}

/* things (curated + crawled) and env-ed centers */
const thingPts=()=>st.things?E.filter(e=>e.lat!=null&&e.fmt!=="online"&&pass(e)):[]; // online courses have no real place; they stay in the List
function renderMap(){
  if(!MAP)return;closeSpider(true);LY.things.clearLayers();LY.near.clearLayers();
  if(st.near)L.circle([st.near.lat,st.near.lon],{renderer:RND,radius:st.near.mi*1609.34,color:"#ff3d00",weight:1.6,dashArray:"6 5",fillOpacity:.03,interactive:false}).addTo(LY.near);LY.stacks.clearLayers();LY.centers.clearLayers();
  const P=thingPts(),grp={};
  for(const e of P){const k=e.lat.toFixed(4)+","+e.lon.toFixed(4);(grp[k]=grp[k]||[]).push(e)}
  for(const L_ of Object.values(grp)){const e=L_[0];
    L.circleMarker([e.lat,e.lon],{renderer:RND,radius:6,color:"#fff",weight:1.4,fillColor:CATS[e.c][1],fillOpacity:.95,interactive:false}).addTo(LY.things);
    if(L_.length>1)L.marker([e.lat,e.lon],{interactive:false,keyboard:false,icon:L.divIcon({className:"stack",html:String(L_.length),iconSize:[22,22]})}).addTo(LY.stacks);}
  if(st.centers)for(const c of CEN.centers)if(c.lat!=null)L.marker([c.lat,c.lon],{interactive:false,keyboard:false,icon:L.divIcon({className:"cen",iconSize:[12,12]})}).addTo(LY.centers);
  const onl=E.filter(e=>e.fmt==="online"&&pass(e)).length;
  $("mapnote").textContent=!st.things?"Listed things and events are hidden (Map layers).":`${P.length} listed things on the map${st.when!=="any"?" ("+WHEN[st.when].toLowerCase()+")":""}.${onl?` ${onl} online courses and events are in the List, not on the map.`:""}`;
}

/* OpenStreetMap cells: places and trails, loaded for the part of the map in view */
function cellsInView(){const b=MAP.getBounds(),o=[];for(let a=Math.floor(b.getSouth());a<=Math.floor(b.getNorth());a++)for(let w=Math.floor(b.getWest());w<=Math.floor(b.getEast());w++)o.push(a+"_"+w);return o}
function decodeCell(j){const q=(CIDX&&CIDX.q)||1e4;j.t=(j.t||[]).map(f=>({...f,lines:f.g.map(a=>{let x=0,y=0;const p=[];for(let i=0;i<a.length;i+=2){x+=a[i];y+=a[i+1];p.push([y/q,x/q])}return p})}));j.p=j.p||[];return j}
async function loadCells(){
  if(!MAP||!CIDX)return;const z=MAP.getZoom(),anyPl=st.pl.size>0||st.trails;
  LY.cov.clearLayers();
  if(z<PZ){for(const k in CLY)detachCell(k);
    if(anyPl){for(const [k,v] of Object.entries(CIDX.cells)){if(!(v[1]||v[2]))continue;const [a,w]=k.split("_").map(Number);
      L.rectangle([[a,w],[a+1,w+1]],{renderer:RND,weight:0,fillColor:"#3f8f3a",fillOpacity:Math.min(.35,.05+Math.log10(1+v[1]+v[2])/12),interactive:false}).addTo(LY.cov)}}
    const n=Object.values(CIDX.cells).filter(v=>v[1]||v[2]).length;
    $("plnote").textContent=n?`Zoom in to see places and trails. Shaded squares have them (${n} one-degree squares so far; the robot adds more each day).`:"Places and trails appear here once the robot has fetched the first squares.";return}
  const vis=cellsInView().filter(k=>CIDX.cells[k]&&(CIDX.cells[k][1]||CIDX.cells[k][2]));
  for(const k in CLY)if(!vis.includes(k))detachCell(k);
  if(vis.length>16){$("plnote").textContent="Zoom in a little more to load places.";return}
  $("plnote").textContent=vis.some(k=>!CELLS[k])?"Loading places…":"";
  await Promise.all(vis.map(k=>CLOAD[k]||(CLOAD[k]=fetch(ROOT+"data/cells/"+k+".json").then(r=>r.ok?r.json():{}).then(j=>{CELLS[k]=decodeCell(j)}).catch(()=>{CELLS[k]={p:[],t:[]}}))));
  if(MAP.getZoom()<PZ)return;
  for(const k of cellsInView())if(CELLS[k])attachCell(k);
  const np=vis.reduce((s,k)=>s+(CELLS[k]?CELLS[k].p.filter(p=>st.pl.has(p[0])).length:0),0);
  $("plnote").textContent=`${np.toLocaleString()} places in the squares in view${MAP.getZoom()<TZ&&st.trails?"; zoom in once more for trails":""}.`;
}
function attachCell(k){
  const z=MAP.getZoom();if(!CLY[k]){const c=CELLS[k],pg=L.layerGroup(),tg=L.layerGroup();
    for(const p of c.p)if(st.pl.has(p[0]))L.circleMarker([p[1],p[2]],{renderer:RND,radius:4.2,stroke:true,color:"#fff",weight:.8,fillColor:PLC[p[0]][1],fillOpacity:.9,interactive:false}).addTo(pg);
    if(st.trails)for(const f of c.t)L.polyline(f.lines,{renderer:RND,color:TRK[f.t][1],weight:f.r?2.4:1.6,opacity:.85,dashArray:f.t==="path"?"4 3":null,interactive:false}).addTo(tg);
    CLY[k]={pg,tg,on:false,ton:false}}
  const l=CLY[k];if(!l.on){l.pg.addTo(LY.places);l.on=true}
  if(z>=TZ&&!l.ton){l.tg.addTo(LY.trails);l.ton=true}else if(z<TZ&&l.ton){LY.trails.removeLayer(l.tg);l.ton=false}
}
function detachCell(k){const l=CLY[k];if(!l)return;if(l.on)LY.places.removeLayer(l.pg);if(l.ton)LY.trails.removeLayer(l.tg);l.on=l.ton=false}
function rebuildCells(){for(const k in CLY)detachCell(k);CLY={};loadCells()}

/* Wikidata layers */
const notR=()=>MAP&&MAP.getZoom()<5?2.6:MAP&&MAP.getZoom()<8?3.6:4.8;
async function loadNotable(){
  LY.notable.clearLayers();
  for(const g of Object.keys(NOT)){if(!st.nt.has(g))continue;
    if(!NOTD[g])NOTD[g]=await opt2(`data/notable-${g}.json`)||{items:[]};
    for(const it of NOTD[g].items)L.circleMarker([it[1],it[2]],{renderer:RND,radius:notR(),color:NOT[g][1],weight:2,fillColor:"#fff",fillOpacity:.9,interactive:false}).addTo(LY.notable);}
}

/* tap: one item opens its card; several within reach fan out */
function itemsNear(cp){
  const out=[],b=MAP.getBounds().pad(.05),d=ll=>MAP.latLngToContainerPoint(ll).distanceTo(cp);
  const add=(k,o,ll,col,n,sub)=>{const x=d(ll);if(x<=HIT)out.push({k,o,ll,col,n,sub,d:x})};
  for(const e of thingPts())if(b.contains([e.lat,e.lon]))add("t",e,[e.lat,e.lon],CATS[e.c][1],e.n,KINDS[e.k]);
  if(st.centers)for(const c of CEN.centers)if(c.lat!=null)add("c",c,[c.lat,c.lon],"var(--acc)",c.n,"Environmental education center");
  if(MAP.getZoom()>=PZ)for(const k of cellsInView()){const c=CELLS[k];if(!c||!CLY[k]?.on)continue;for(const p of c.p)if(st.pl.has(p[0]))add("p",p,[p[1],p[2]],PLC[p[0]][1],p[3],PLC[p[0]][0])}
  for(const g of st.nt)for(const it of (NOTD[g]?.items||[]))if(b.contains([it[1],it[2]]))add("n",{g,it},[it[1],it[2]],NOT[g][1],it[3],it[0]+(g==="mindat"?(it[5]?", "+it[5]:""):it[6]?", since "+it[6]:""));
  return out.sort((a,b)=>a.d-b.d);
}
function nearestTrail(cp){
  if(!st.trails||MAP.getZoom()<TZ)return null;let best=null,bd=9;
  for(const k of cellsInView()){const c=CELLS[k];if(!c)continue;
    for(const f of c.t)for(const ln of f.lines){let pp=null;for(const ll of ln){const p=MAP.latLngToContainerPoint(ll);
      if(pp){const dx=p.x-pp.x,dy=p.y-pp.y,L2=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((cp.x-pp.x)*dx+(cp.y-pp.y)*dy)/L2)),dd=Math.hypot(pp.x+t*dx-cp.x,pp.y+t*dy-cp.y);if(dd<bd){bd=dd;best=f}}pp=p}}}
  return best;
}
function onMapClick(ev){
  if(SP){closeSpider();return}
  const near=itemsNear(ev.containerPoint);
  if(!near.length){const t=nearestTrail(ev.containerPoint);if(t){highlight(t.lines,true);$("pick").innerHTML=trailCard(t)}return}
  if(near.length===1){showItem(near[0]);return}
  openSpider(near);
}
function highlight(ll,line){LY.hl.clearLayers();if(!ll)return;
  if(line)L.polyline(ll,{renderer:RND,color:"#ff3d00",weight:5,opacity:.9,interactive:false}).addTo(LY.hl);
  else L.circleMarker(ll,{renderer:RND,radius:11,color:"#ff3d00",weight:3,fill:false,interactive:false}).addTo(LY.hl);}
function showItem(it){
  highlight(it.ll);
  if(it.k==="t"){sel=it.o.id;$("pick").innerHTML=card(it.o,nextFor(it.o)+effortLine(EFF_T(it.o),it.ll,it.o))}
  else if(it.k==="c")$("pick").innerHTML=centerCard(it.o);
  else if(it.k==="p")$("pick").innerHTML=placeCard(it.o);
  else $("pick").innerHTML=notableCard(it.o.g,it.o.it);
  fillWx();
}

/* the fan-out ("spider"): pills fly out on springs; strings tie each pill to its true spot */
function openSpider(items){
  closeSpider(true);const fig=$("fig"),W=fig.clientWidth,H=fig.clientHeight,n=items.length;
  const pts=items.map(it=>MAP.latLngToContainerPoint(it.ll)),ax=pts.reduce((s,p)=>s+p.x,0)/n,ay=pts.reduce((s,p)=>s+p.y,0)/n;
  const box=document.createElement("div");box.className="spider";
  const NS="http://www.w3.org/2000/svg",sv=document.createElementNS(NS,"svg");sv.setAttribute("class","strings");box.appendChild(sv);
  const ring=n<=8,col=document.createElement("div");col.className=ring?"sp-ring":"sp-col";box.appendChild(col);
  if(!ring){const right=ax<W/2;const cw=W<=600?186:226;col.style.cssText=`${right?"left":"right"}:${right?Math.max(8,Math.min(ax+48,W-cw-64)):Math.max(8,Math.min(W-ax+48,W-cw-8))}px;top:10px;max-height:${H-20}px`}
  const P=items.map((it,i)=>{
    const b=document.createElement("button");b.className="pill";b.type="button";
    b.innerHTML=`<span class="dot" style="background:${it.col}"></span><span class="pn">${esc(it.n)}</span><span class="ps">${esc(it.sub||"")}</span>`;
    col.appendChild(b);b.onclick=e=>{e.stopPropagation();col.querySelectorAll(".pill").forEach(x=>x.classList.remove("on"));b.classList.add("on");showItem(it)};
    const s=document.createElementNS(NS,"path");s.setAttribute("stroke",it.col);sv.appendChild(s);
    const dot=document.createElementNS(NS,"circle");dot.setAttribute("r","3.5");dot.setAttribute("fill",it.col);sv.appendChild(dot);
    return {it,b,s,dot,p:pts[i],x:0,y:0,vx:0,vy:0,delay:i*(ring?28:14)};});
  fig.appendChild(box);
  if(ring){const r=Math.max(74,30+n*12);P.forEach((q,i)=>{const a=-Math.PI/2+i/n*2*Math.PI,bw=q.b.offsetWidth,bh=q.b.offsetHeight;
    let l=ax+Math.cos(a)*r-(Math.cos(a)<-.3?bw:Math.cos(a)>.3?0:bw/2),t=ay+Math.sin(a)*r-bh/2;
    l=Math.max(6,Math.min(W-bw-6,l));t=Math.max(6,Math.min(H-bh-6,t));q.b.style.left=l+"px";q.b.style.top=t+"px"})}
  const fr=fig.getBoundingClientRect();
  for(const q of P){const r=q.b.getBoundingClientRect();q.x=ax-(r.left-fr.left+r.width/2);q.y=ay-(r.top-fr.top+r.height/2);q.b.style.transform=`translate(${q.x}px,${q.y}px) scale(.3)`}
  const K=210,C=15;let last=performance.now(),t0=last,settled=false;
  SP={box,P,raf:0,closing:false};
  const step=now=>{const dt=Math.min(.033,(now-last)/1000);last=now;let moving=false;const cr=ring?null:col.getBoundingClientRect();
    for(const q of P){const live=now-t0>=q.delay;
      if(live&&!settled){const tx=SP.closing?q.cx:0,ty=SP.closing?q.cy:0;q.vx+=(-K*(q.x-tx)-C*q.vx)*dt;q.vy+=(-K*(q.y-ty)-C*q.vy)*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;
        if(Math.abs(q.x-tx)+Math.abs(q.y-ty)+Math.abs(q.vx)+Math.abs(q.vy)>.4)moving=true;}
      else if(!live)moving=true;
      const sc=live?Math.min(1,.3+.7*Math.min(1,(now-t0-q.delay)/180)):.3;
      q.b.style.transform=`translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) scale(${sc.toFixed(2)})`;
      const r=q.b.getBoundingClientRect(),cx=r.left-fr.left+r.width/2,cy=r.top-fr.top+r.height/2;
      const ex=Math.abs(cx-q.p.x)>r.width/2?(cx>q.p.x?r.left-fr.left:r.right-fr.left):cx,ey=ex===cx?(cy>q.p.y?r.top-fr.top:r.bottom-fr.top):cy;
      const mx=(ex+q.p.x)/2,my=(ey+q.p.y)/2,len=Math.hypot(ex-q.p.x,ey-q.p.y)||1,nx=-(ey-q.p.y)/len,ny=(ex-q.p.x)/len;
      const sag=Math.max(-40,Math.min(40,(q.vx*nx+q.vy*ny)*-.06))+len*.06;
      q.s.setAttribute("d",`M${q.p.x.toFixed(1)},${q.p.y.toFixed(1)}Q${(mx+nx*sag).toFixed(1)},${(my+ny*sag+len*.04).toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`);
      q.dot.setAttribute("cx",q.p.x.toFixed(1));q.dot.setAttribute("cy",q.p.y.toFixed(1));
      q.s.style.opacity=cr&&(r.bottom<cr.top+4||r.top>cr.bottom-4)?"0":"";}
    if(SP&&SP.closing&&!moving){box.remove();SP=null;return}
    if(!moving&&!SP.closing){settled=true}
    if(SP)SP.raf=requestAnimationFrame(step);};
  col.addEventListener("scroll",()=>{settled=false;last=performance.now()},{passive:true});
  SP.raf=requestAnimationFrame(step);
  SP.wake=()=>{settled=false;last=performance.now()};
}
function closeSpider(now){
  if(!SP)return;
  if(now){cancelAnimationFrame(SP.raf);SP.box.remove();SP=null;return}
  SP.closing=true;const fr=$("fig").getBoundingClientRect();
  for(const q of SP.P){const r=q.b.getBoundingClientRect();q.cx=q.x+(q.p.x-(r.left-fr.left+r.width/2));q.cy=q.y+(q.p.y-(r.top-fr.top+r.height/2));q.b.style.opacity=".0";q.b.style.transition="opacity .25s"}
  SP.wake();setTimeout(()=>{if(SP&&SP.closing){cancelAnimationFrame(SP.raf);SP.box.remove();SP=null}},420);
}
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeSpider()});

/* cards for places, notable places and trails */
const TRK={hike:["Hiking trail","#b0412e"],bike:["Bike trail","#1565c0"],horse:["Horse trail","#795548"],paddle:["Water trail","#0277bd"],path:["Named path","#6d6d6d"]};
const osmUrl=id=>`https://www.openstreetmap.org/${{n:"node",w:"way",r:"relation"}[id[0]]}/${id.slice(1)}`;
const hostOf=u=>esc(String(u).replace(/^https?:\/\/(www\.)?/,"").replace(/\/$/,"").slice(0,60));
function placeCard(p){const [c,la,lo,n,id,x={}]=p,web=x.w&&!/^https?:/.test(x.w)?"https://"+x.w:x.w;
  return `<div class="card"><h3><span class="dot" style="background:${PLC[c][1]}"></span> ${esc(n)}</h3><p class="meta">${esc(PLC[c][0])}${x.s?" · "+esc(x.s.replace(/;/g,", ").replace(/_/g," ")):""}${x.o?" · run by "+esc(x.o):""}</p>
  ${x.h?`<p class="meta">Hours (as mapped): ${esc(x.h)}</p>`:""}${x.f?`<p class="meta">Fee: ${esc(x.f)}</p>`:""}
  ${effortLine(EFF_P[c],[la,lo])}
  <p class="meta">${web?`<a href="${esc(web)}" target="_blank" rel="noopener">${hostOf(web)}</a> · `:""}<a href="${osmUrl(id)}" target="_blank" rel="noopener">OpenStreetMap</a></p>
  <p class="note">From OpenStreetMap. Hours and details are what volunteers mapped; check before going.</p></div>`}
function notableCard(g,it){const [cls,la,lo,n,q,art,yr,d]=it;
  if(g==="mindat")return `<div class="card"><h3><span class="dot" style="background:${NOT[g][1]}"></span> ${esc(n)}</h3><p class="meta">Mineral locality${art?" · "+esc(art):""}${yr?` · ${yr} chemical elements recorded`:""}</p>
  ${effortLine(3.5,[la,lo])}
  <p class="meta"><a href="https://www.mindat.org/loc-${q}.html" target="_blank" rel="noopener">Minerals found here, on Mindat</a> · <a href="https://www.openstreetmap.org/?mlat=${la}&mlon=${lo}#map=15/${la}/${lo}" target="_blank" rel="noopener">OpenStreetMap</a></p>
  <p class="note">From mindat.org (Hudson Institute of Mineralogy). Many localities are on private land or in closed quarries: collect only where you have permission, and check the land owner's rules.</p></div>`;
  if(g==="found")return `<div class="card"><h3><span class="dot" style="background:${NOT[g][1]}"></span> ${esc(n)}</h3><p class="meta">${esc(cls)}${art?" · "+esc(art):""}</p><p class="meta"><a href="${esc(q)}" target="_blank" rel="noopener">Read about it on ${esc(cls)}</a></p><p class="note">Collected by the Things Grabber. Places without exact coordinates sit at their town's center.</p></div>`;
  return `<div class="card"><h3><span class="dot" style="background:${NOT[g][1]}"></span> ${esc(n)}</h3><p class="meta">${esc(cls)}${yr?` · since ${yr}`:""}</p>${d?`<p>${esc(d)}</p>`:""}
  ${g==="deep"?effortLine(3.5,[la,lo]):""}
  <p class="meta">${art?`<a href="https://en.wikipedia.org/wiki/${encodeURIComponent(art.replace(/ /g,"_"))}" target="_blank" rel="noopener">Wikipedia</a> · `:""}<a href="https://www.wikidata.org/wiki/${q}" target="_blank" rel="noopener">Wikidata</a> · <a href="https://www.atlasobscura.com/search?q=${encodeURIComponent(n)}" target="_blank" rel="noopener">Atlas Obscura</a></p>
  <p class="note">${esc(NOT[g][0])}. Some entries (drive-ins, ghost towns) may be long gone; that is part of the point.</p></div>`}
function trailCard(f){const u=f.r?`https://www.openstreetmap.org/relation/${f.r}`:`https://www.openstreetmap.org/way/${f.w}`;
  const wm=f.r?` · <a href="https://${f.t==="bike"?"cycling":f.t==="horse"?"riding":"hiking"}.waymarkedtrails.org/#route?id=${f.r}" target="_blank" rel="noopener">Waymarked Trails</a>`:"";
  return `<div class="card"><h3>${esc(f.n)}</h3><p class="meta">${esc(TRK[f.t][0])}${f.c?` · blaze or color: ${esc(f.c)}`:""} · about ${f.km} km (${(f.km*.621371).toFixed(1)} mi) mapped in this one-degree square</p>
  ${f.o?`<p class="meta">Managed by ${esc(f.o)}</p>`:""}${effortLine(EFF_P.trailhead,f.lines[0][Math.floor(f.lines[0].length/2)])}
  <p class="meta"><a href="${u}" target="_blank" rel="noopener">OpenStreetMap</a>${wm}</p><p class="note">Trails are what volunteers have drawn in OpenStreetMap; check the land manager for closures and permits.</p></div>`}

/* layer panel */
function renderLayerPanel(){
  const box=$("layerbox");if(!box)return;
  const grp=Object.entries(PGRP).map(([g,t])=>{const ks=Object.keys(PLC).filter(k=>PLC[k][2]===g),on=ks.filter(k=>st.pl.has(k)).length;
    return `<details><summary>${esc(t)} <span class="count">(${on} of ${ks.length})</span></summary><div class="row" style="margin:6px 0"><button class="chip" data-plall="${g}">All</button><button class="chip" data-plnone="${g}">None</button></div><div class="row">${ks.map(k=>`<button class="chip" data-pl="${k}" aria-pressed="${st.pl.has(k)}"><span class="dot" style="background:${PLC[k][1]}"></span>${esc(PLC[k][0])}</button>`).join("")}</div></details>`}).join("");
  box.innerHTML=`<details id="lbox"><summary>Map layers <span class="count">(${st.pl.size} place types, ${st.nt.size} notable sets${st.trails?", trails":""})</span></summary>
   <div class="row" style="margin-top:6px"><button class="chip" id="layAll">Everything on</button><button class="chip" id="layNone">Everything off</button><button class="chip" data-solo="1" aria-pressed="${st.solo}">Tap picks just one</button></div>
   <div class="row" style="margin-top:6px"><button class="chip" id="thOn" aria-pressed="${st.things}">Listed things and events</button><button class="chip" id="trOn" aria-pressed="${st.trails}">Trails</button><button class="chip" id="wxOn" aria-pressed="${st.wx}">Weather, next 4 days</button></div>
   <p class="note" style="margin:6px 0 2px">Notable places (Wikidata), shown at every zoom:</p><div class="row">${Object.entries(NOT).map(([k,v])=>`<button class="chip" data-nt="${k}" aria-pressed="${st.nt.has(k)}"><span class="nring" style="border-color:${v[1]}"></span>${esc(v[0])}</button>`).join("")}</div>
   <p class="note" style="margin:8px 0 2px">Places from OpenStreetMap, shown when zoomed in:</p>${grp}
   ${PAGE==="me"?`<p class="row" style="margin-top:8px"><label class="note" for="kg">Body weight for calorie figures (kept in this browser only)</label><input id="kg" type="number" inputmode="decimal" min="60" max="500" placeholder="lb" value="${esc(load("things.lb",""))}" style="width:6em"></p>`:""}
  </details>`;
}
document.addEventListener("click",ev=>{const t=ev.target.closest("button");if(!t||!MAP)return;
  const reopen=()=>{const o=$("lbox")?.open,dd=[...document.querySelectorAll("#layerbox details details")].map(d=>d.open);renderLayerPanel();if($("lbox"))$("lbox").open=o;document.querySelectorAll("#layerbox details details").forEach((d,i)=>d.open=dd[i]);saveLayers()};
  const solo1=()=>{st.pl=new Set();st.nt=new Set();st.trails=false;st.things=false};
  if(t.id==="layAll"||t.id==="layNone"){const on=t.id==="layAll";st.pl=new Set(on?Object.keys(PLC):[]);st.nt=new Set(on?Object.keys(NOT):[]);st.trails=on;st.things=on;reopen();rebuildCells();loadNotable();renderMap()}
  else if(t.id==="thOn"){if(st.solo&&!st.things){solo1();reopen();rebuildCells();loadNotable()}st.things=!st.things;reopen();renderMap()}
  else if(t.dataset.pl){const k=t.dataset.pl;if(st.solo){solo1();st.pl.add(k);loadNotable();renderMap()}else st.pl.has(k)?st.pl.delete(k):st.pl.add(k);reopen();rebuildCells()}
  else if(t.dataset.plall||t.dataset.plnone){const g=t.dataset.plall||t.dataset.plnone;for(const k of Object.keys(PLC))if(PLC[k][2]===g)t.dataset.plall?st.pl.add(k):st.pl.delete(k);reopen();rebuildCells()}
  else if(t.dataset.nt){const k=t.dataset.nt;if(st.solo){solo1();st.nt.add(k);rebuildCells();renderMap()}else st.nt.has(k)?st.nt.delete(k):st.nt.add(k);reopen();loadNotable()}
  else if(t.id==="trOn"){st.trails=!st.trails;reopen();rebuildCells()}
  else if(t.id==="wxOn"){st.wx=!st.wx;reopen();st.wx?loadWxGrid():LY.wx.clearLayers()}
  else if(t.id==="toggleCen"){st.centers=!st.centers;t.setAttribute("aria-pressed",st.centers);renderMap()}});
document.addEventListener("input",ev=>{if(ev.target.id==="kg"){save("things.lb",ev.target.value);}});

/* effort: mile-walk equivalents from MET values (2011 Compendium of Physical Activities), adjusted for the forecast */
const EFF_P={trailhead:6.0,park:3.5,climb:5.8,gym:3.5,sport:5.0,paddle:5.0,camp:2.5,view:3.5,garden:3.8,geo:3.5,arch:3.5};
const EFF_T=e=>({outdoor:6.0,volunteer:3.8,earth:3.5,nature:3.5,homestead:3.8}[e.c]||(e.phys==="high"?6:e.phys==="moderate"?3.8:null));
const MILE_MET_MIN=70; // walking 1 mile at 3 mph: 3.5 MET for 20 minutes
function wxMult(f){if(!f)return [1,""];let m=1,why=[];const t=f.t;
  if(t<=14){m+=.15;why.push("deep cold")}else if(t<=32){m+=.10;why.push("freezing")}else if(t<=50){m+=.05;why.push("cool")}
  if(f.pop>=50){m+=.05;why.push("wet")}if(f.wind>=15){m+=.03;why.push("windy")}return [m,why.join(", ")]}
function effortLine(met,ll,e){
  if(!met)return "";const per=met*60/MILE_MET_MIN,lb=parseFloat(load("things.lb",""));
  const kcal=lb>0?` (about ${Math.round(met*(lb*.4536))} kcal an hour at your weight)`:"";
  const key=wxKey(ll),day=e?firstDayIn4(e):null;
  return `<p class="meta eff" data-wx="${key}" data-met="${met}" data-day="${day||""}">Effort: about ${per.toFixed(1)} mile-walks an hour (${met} MET)${kcal}.<span class="wxl"></span></p>`;
}
function firstDayIn4(e){const t=todayISO(),end=addDays(t,3);const o=OCC.find(o=>o.e===e.id&&(o.d2||o.d)>=t&&o.d<=end);return o?(o.d<t?t:o.d):null}

/* weather: National Weather Service point forecasts (US only), cached per tenth of a degree */
const wxKey=ll=>ll?`${(+ll[0]).toFixed(1)},${(+ll[1]).toFixed(1)}`:"";
async function nws(key){
  if(WXP[key])return WXP[key];
  WXP[key]=(async()=>{try{const p=await fetch(`https://api.weather.gov/points/${key}`).then(r=>{if(!r.ok)throw 0;return r.json()});
    const f=await fetch(p.properties.forecast).then(r=>{if(!r.ok)throw 0;return r.json()});
    return f.properties.periods.map(x=>({d:x.startTime.slice(0,10),day:x.isDaytime,name:x.name,t:x.temperatureUnit==="C"?x.temperature*9/5+32:x.temperature,pop:x.probabilityOfPrecipitation?.value||0,wind:Math.max(...((x.windSpeed||"").match(/\d+/g)||[0]).map(Number)),txt:x.shortForecast}))}
    catch(e){return null}})();
  return WXP[key];
}
async function fillWx(){
  for(const el of document.querySelectorAll("#pick .eff[data-wx]")){const key=el.dataset.wx;if(!key)continue;
    const F=await nws(key),out=el.querySelector(".wxl");if(!out)continue;
    if(!F){out.textContent=" No National Weather Service forecast here (outside the US).";continue}
    const days=[...new Set(F.map(p=>p.d))].slice(0,4),want=el.dataset.day;
    out.innerHTML=" "+days.map(d=>{const dp=F.find(p=>p.d===d&&p.day)||F.find(p=>p.d===d),np=F.find(p=>p.d===d&&!p.day);const [m,why]=wxMult(dp);
      const cd=dp.t<=45&&dp.pop>=40,camp=np&&np.t<=40&&np.pop>=40;
      return `<span class="wxd${d===want?" on":""}${cd?" bad":""}">${esc(fmtD(d).replace(/, \d{4}$/,""))}: ${Math.round(dp.t)}°F, ${dp.pop}% rain${np?`, night ${Math.round(np.t)}°F`:""} → ×${m.toFixed(2)}${why?" ("+why+")":""}${cd?" · cold and damp":""}${camp?" · poor night for camping":""}</span>`}).join("");}
}
async function loadWxGrid(){
  LY.wx.clearLayers();if(!st.wx||!MAP)return;const b=MAP.getBounds(),pts=[];
  const g=$("fig").clientWidth<600?2:3;
  for(let i=1;i<=g;i++)for(let j=1;j<=g;j++)pts.push([b.getSouth()+(b.getNorth()-b.getSouth())*i/(g+1),b.getWest()+(b.getEast()-b.getWest())*j/(g+1)]);
  $("mapnote").textContent="Loading forecasts from the National Weather Service…";let ok=0;
  await Promise.all(pts.map(async ll=>{const F=await nws(wxKey(ll));if(!F||!st.wx)return;ok++;
    const days=[...new Set(F.map(p=>p.d))].slice(0,4);
    const html=days.map(d=>{const dp=F.find(p=>p.d===d&&p.day)||F.find(p=>p.d===d);const [m]=wxMult(dp);return `<b>${esc(fmtD(d).slice(0,3))}</b> ${Math.round(dp.t)}° ${dp.pop}% ×${m.toFixed(2)}`}).join("<br>");
    L.marker(ll,{interactive:false,keyboard:false,icon:L.divIcon({className:"wxchip",html,iconSize:[118,70]})}).addTo(LY.wx)}));
  $("mapnote").textContent=ok?"Forecast boxes: daytime high (°F), chance of rain, and the effort multiplier for outdoor activity. Tap any outdoor pin for its own forecast.":"No National Weather Service forecasts for this view (it covers the US only).";
}

/* ---------- search dropdown: what is on the map in view, listings and events, and towns to search near ---------- */
let QRES=[],QT=0,QG=0;const QGEO={};
const hasAll=(s,w)=>{s=String(s||"").toLowerCase();return w.every(x=>s.includes(x))};
function itemsInView(w){
  if(!MAP)return [];const b=MAP.getBounds(),c0=MAP.getCenter(),out=[];
  const add=(k,o,ll,col,n,sub)=>{if(b.contains(ll)&&hasAll(n+" "+(sub||""),w))out.push({k,o,ll,col,n,sub,d:MAP.distance(c0,ll)})};
  for(const e of thingPts())if(b.contains([e.lat,e.lon]))out.push({k:"t",o:e,ll:[e.lat,e.lon],col:CATS[e.c][1],n:e.n,sub:KINDS[e.k],d:MAP.distance(c0,[e.lat,e.lon])});
  if(MAP.getZoom()>=PZ)for(const k of cellsInView()){const c=CELLS[k];if(!c||!CLY[k]?.on)continue;for(const p of c.p)if(st.pl.has(p[0]))add("p",p,[p[1],p[2]],PLC[p[0]][1],p[3],PLC[p[0]][0]+(p[5]&&p[5].s?" · "+p[5].s.replace(/[;_]/g," "):""))}
  for(const g of st.nt)for(const it of (NOTD[g]?.items||[]))add("n",{g,it},[it[1],it[2]],NOT[g][1],it[3],it[0]+(g==="mindat"&&it[5]?", "+it[5]:""));
  return out.sort((a,b)=>a.d-b.d);
}
function qSuggest(){clearTimeout(QT);QT=setTimeout(qRender,120);clearTimeout(QG);const q=st.q.trim();if(q.length>=3)QG=setTimeout(()=>qGeo(q),450)}
async function qGeo(q){
  if(!QGEO[q])QGEO[q]=fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5&lang=en&osm_tag=place&bbox=-170,14,-50,72`).then(r=>r.ok?r.json():null).then(j=>(j?.features||[]).map(f=>{const p=f.properties;
    return {n:[p.name,p.state||p.country].filter(Boolean).join(", "),sub:[p.osm_value,p.county].filter(Boolean).join(" · "),lat:f.geometry.coordinates[1],lon:f.geometry.coordinates[0]}})).catch(()=>[]);
  const r=await QGEO[q];if(st.q.trim()===q){QGEO._last=r;qRender()}}
function qRender(){
  const box=$("qdrop");if(!box)return;const raw=st.q.trim(),w=raw.toLowerCase().split(/\s+/).filter(Boolean),onMap=location.hash==="#map";
  QRES=[];const sec=[],row=(it,i)=>`<button class="qr" role="option" data-qi="${i}"><span class="dot" style="background:${it.col||"var(--acc)"}"></span><span class="qn">${esc(it.n)}</span><span class="qs">${esc(it.sub||"")}</span></button>`;
  const push=(title,items,more)=>{if(!items.length)return;sec.push((title?`<div class="qh">${esc(title)}</div>`:"")+items.map(it=>{QRES.push(it);return row(it,QRES.length-1)}).join("")+(more?`<div class="qm">${esc(more)}</div>`:""))};
  if(MAP&&(onMap||w.length)){const V=itemsInView(w);push(w.length?"On the map in view":"Everything on the map in view",V.slice(0,w.length?40:80),V.length>(w.length?40:80)?`${V.length-(w.length?40:80)} more in view: zoom in or type more`:MAP.getZoom()<PZ&&st.pl.size?"Zoom in to search shops, parks and other OpenStreetMap places too.":"")}
  if(w.length){const inV=new Set(QRES.filter(x=>x.k==="t").map(x=>x.o.id)),L_=E.filter(e=>pass(e)&&!inV.has(e.id)).sort((a,b)=>nextD(a).localeCompare(nextD(b)));
    push("Listings and events",L_.slice(0,12).map(e=>({k:"e",o:e,col:CATS[e.c][1],n:e.n,sub:KINDS[e.k]+(e.t?" · "+e.t:"")+(e.d&&e.d[0]&&e.d[0][0]&&nextD(e)!=="9999"?" · "+fmtD(nextD(e)):""),ll:e.lat!=null&&e.fmt!=="online"?[e.lat,e.lon]:null})),L_.length>12?`${L_.length-12} more in the List tab`:"");
    const G=(QGEO._last||[]).filter(g=>hasAll(g.n,[w[0]]));
    push("Search near a place",G.map(g=>({k:"g",o:g,n:"Near "+g.n,sub:g.sub,col:"#ff3d00"})));}
  push("",[{k:"me",n:"Near my location",sub:"uses your browser's location",col:"#ff3d00"}].filter(()=>w.length===0||"near me".includes(raw.toLowerCase())||w.includes("near")));
  box.innerHTML=sec.join("")||(w.length?`<div class="qm">Nothing found. Check the Filters (topics, type, when) or zoom the map out.</div>`:"");
  box.hidden=!box.innerHTML;
}
function fitNear(){if(MAP&&st.near)MAP.fitBounds(L.latLng(st.near.lat,st.near.lon).toBounds(st.near.mi*1609.34*2),{maxZoom:13})}
function setNear(n,lat,lon){st.near={n,lat,lon,mi:st.near?.mi||25};st.q="";saveF();renderFilters();renderAll(true);fitNear();
  const c=E.filter(e=>pass(e)).length;$("count")&&($("count").textContent=`${c} listed things and events within ${st.near.mi} miles of ${n}`)}
function goItem(it){
  if(location.hash!=="#map"){location.hash="#map";route()}
  const z=Math.max(MAP.getZoom(),it.k==="p"?PZ+5:13);MAP.setView(it.ll,z);
  setTimeout(()=>{showItem(it);$("pick").scrollIntoView({behavior:"smooth",block:"nearest"})},60)}
document.addEventListener("click",ev=>{const b=ev.target.closest&&ev.target.closest("[data-qi]"),box=$("qdrop");
  if(!b){if(box&&!box.hidden&&!ev.target.closest("#qdrop,#q"))box.hidden=true;return}
  const it=QRES[+b.dataset.qi];box.hidden=true;if(!it)return;
  if(it.k==="g")setNear(it.o.n,it.o.lat,it.o.lon);
  else if(it.k==="me")navigator.geolocation?.getCurrentPosition(p=>setNear("my location",+p.coords.latitude.toFixed(3),+p.coords.longitude.toFixed(3)),()=>{if($("count"))$("count").textContent="Location not available."},{maximumAge:6e5,timeout:8000});
  else if(it.k==="e"){if(it.ll)goItem({k:"t",o:it.o,ll:it.ll,col:it.col,n:it.n,sub:it.sub});else{st.q=it.o.n;location.hash="#list";renderFilters();renderAll()}}
  else goItem(it);});
document.addEventListener("focusin",ev=>{if(ev.target.id==="q")qRender()});
document.addEventListener("keydown",ev=>{if(ev.key==="Escape"&&$("qdrop"))$("qdrop").hidden=true;
  if(ev.key==="Enter"&&ev.target.id==="q"){const b=$("qdrop")?.querySelector("[data-qi]");if(b&&location.hash==="#map")b.click();else if($("qdrop"))$("qdrop").hidden=true}});

/* ---------- list ---------- */
function renderList(){
  const L=E.filter(pass),so=$("sort")?$("sort").value:"soon",dm=e=>nextD(e);
  L.sort(so==="name"?(a,b)=>a.n.localeCompare(b.n):so==="cat"?(a,b)=>a.c.localeCompare(b.c)||dm(a).localeCompare(dm(b)):so==="kind"?(a,b)=>a.k.localeCompare(b.k)||dm(a).localeCompare(dm(b)):(a,b)=>dm(a).localeCompare(dm(b))||a.n.localeCompare(b.n));
  if($("list"))$("list").innerHTML=L.map(e=>card(e)).join("")||`<p class="note">Nothing matches these filters.</p>`;
  if($("freelist"))$("freelist").innerHTML=E.filter(e=>e.f>0&&pass(e)).sort((a,b)=>b.f-a.f||dm(a)-dm(b)).map(e=>card(e)).join("");
  if($("count"))$("count").textContent=`${L.length} of ${E.length} match`;
}

/* ---------- calendar ---------- */
const MN=["January","February","March","April","May","June","July","August","September","October","November","December"];
function occOn(day){return OCC.filter(o=>{const e=E[o.e];if(!pass(e,false,true))return false;if(st.spec&&o.rec)return false;return day>=o.d&&day<=(o.d2||o.d)})}
function evRow(o){const e=E[o.e],mn=dmin(e);return `<div class="ev ${o.rec?"":"sp"}"><div class="tm">${o.tm?esc(fmtT(o.tm)):(o.d2?"All days":"Any time")}</div><div><span class="dot" style="background:${CATS[e.c][1]}"></span> <span class="nm">${esc(o.ti||e.n)}</span><div class="meta">${o.ti?esc(e.n)+" · ":""}${esc(e.t)}${e.f===1?" · free":""}${o.rec?" · usual pattern, confirm":""}</div>${e.u?`<a class="meta" href="${esc(e.u)}" target="_blank" rel="noopener">details</a>`:""}</div></div>`}
function renderCal(){
  if(!$("cal")||!st.month)return;const [y,m]=st.month;$("mtitle").textContent=`${MN[m]} ${y}`;
  const off=(new Date(y,m,1).getDay()+6)%7,dim=new Date(y,m+1,0).getDate(),today=todayISO(),pad=n=>String(n).padStart(2,"0");
  let h=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(x=>`<div class="h">${x}</div>`).join("");for(let i=0;i<off;i++)h+="<div></div>";
  for(let d=1;d<=dim;d++){const ds=`${y}-${pad(m+1)}-${pad(d)}`,L=occOn(ds),dots=[...new Set(L.map(o=>E[o.e].c))].slice(0,6).map(c=>`<span class="dot" style="background:${CATS[c][1]}"></span>`).join("");
    h+=`<button data-d="${ds}" class="${ds===st.day?"sel":""} ${ds===today?"today":""} ${ds<today?"out":""}" aria-label="${ds}, ${L.length} items"><span class="n">${d}</span><span class="ds">${dots}</span></button>`;}
  $("cal").innerHTML=h;
  const days=st.day?[st.day]:Array.from({length:dim},(_,i)=>`${y}-${pad(m+1)}-${pad(i+1)}`).filter(s=>s>=today);
  let a="";for(const ds of days){const L=occOn(ds);if(L.length)a+=`<div class="day">${esc(fmtD(ds))}</div>`+L.map(evRow).join("");}
  $("agenda").innerHTML=(st.day?`<p><button class="btn" id="clr">Show whole month</button></p>`:"")+(a||`<p class="note">Nothing in this view. Repeating meetings are shown a year ahead; one-off events as far ahead as their organizers post them.</p>`);
}
document.addEventListener("click",ev=>{const b=ev.target.closest("#cal [data-d]");if(b){st.day=st.day===b.dataset.d?null:b.dataset.d;renderCal();}
  if(ev.target.id==="clr"){st.day=null;renderCal();}
  if(ev.target.id==="prev"||ev.target.id==="next"){let [y,m]=st.month;m+=ev.target.id==="next"?1:-1;if(m<0){m=11;y--}if(m>11){m=0;y++}
    {const n=new Date(),c=n.getFullYear()*12+n.getMonth();if(y*12+m<c-2||y*12+m>c+12)return;}st.month=[y,m];st.day=null;renderCal();}
  if(ev.target.id==="specials"){st.spec=!st.spec;ev.target.setAttribute("aria-pressed",st.spec);renderCal();}});

/* ---------- personal views ---------- */
const LAYERS={ne:["Ne — new ideas and possibilities","Talks, festivals, oddities and anything with many new inputs."],ti:["Ti — systems and logic","Design, radio, code, astronomy and close reading."],
se:["Se — physical stretch","Things that ask the body to do more: rowing, hikes, digs, dancing, animal care."],si:["Si — craft, comfort and the senses","Hands-on making and calm routines: clay, forge, wood, bees, farms."],
fe:["Fe — group energy","Lively rooms: jams, contra dances, game nights, science bars."],fi:["Fi — small trusted groups","Small circles where people get to know each other slowly."]};
const TRACKS={creds:"Credentials and certificates",ecosystems:"Every kind of ecosystem: forests, grasslands, mountains, caves, coasts, soils",body:"Moving more: hikes, climbing, rowing, dance, varied effort",cold:"Cold-weather, rescue and survival skills",people:"Rooms with people around my age or younger",visit:"Day visits: odd places, museums, food",forage:"Botany, fungi and foraging",insects:"Insects",decay:"Decay Atlas sources: digs, collectors, ruins",guitar:"Guitar, music and dance",
french:"French",writing:"Writing",gamedev:"Game design and playtesting",teach:"Places you could teach or give a talk"};
const DEADLINES=[["2026-12-01","Ocean County free EMT academy: applications close","Ocean County EMS Academy — free EMT-Basic"],["2027-01-19","Rutgers Environmental Stewards class starts (2027 registration open)","Rutgers Environmental Stewards"],
["2027-01-12","TCF Canada (Jan 25 exam): registration closes","TCF Canada exam (L'Alliance New York, Montclair campus)"],
["2026-12-14","ASNJ conference call for papers and posters closes","Archaeological Society of New Jersey"],["2026-12-14","Christmas Bird Count season opens; contact a compiler first","Christmas Bird Count — Assunpink circle"],
["2026-12-14","Alliance Française Adult Beginner 2 (A1.2) starts","Alliance Française de Princeton — conversation group"],["2026-12-20","Princeton Christmas Bird Count","Washington Crossing Audubon Society"],
["2027-01-02","Trenton Marsh Christmas Bird Count","Washington Crossing Audubon Society"],["2027-01-15","ASNJ conference at Lambert Castle (through Jan 17)","ASNJ Annual Conference 2027"],
["2027-01-18","Rutgers online beekeeping course opens","Rutgers online Bee-ginner's Beekeeping"],
["2027-01-25","Catherine Project reading group starts","Catherine Project — Readings on Technology"],["2027-02-17","Registration closes for the Rutgers online beekeeping course","Rutgers online Bee-ginner's Beekeeping"],
["2027-03-06","Pinelands Short Course; South Jersey beekeeping course starts","Pinelands Short Course (Stockton)"],["2027-03-30","Rowing barge spring session (expected)","PNRA — Row in the Barge / Learn to Row"],
["2027-04-02","Vintage Computer Festival East (through Apr 4)","InfoAge Science & History Museums (Camp Evans)"]];
const byName=n=>E.find(e=>e.n===n);
const CL={nature:["ne"],earth:["se","ne"],history:["ne"],art:["si"],craft:["si"],music:["fe"],words:["fi","ti"],games:["fe","ti"],tech:["ti"],talks:["ne"],weird:["ne"],outdoor:["se"],volunteer:["se"],homestead:["si"],skills:["ti"],shops:["se","si"],food:["se","si"]};
function layersOf(e){if(!e.crawled)return TAGS[e.id]?.l||[];const L=[...(CL[e.c]||[])];if(e.k==="meetup")L.push("fe");if(e.k==="festival")L.push("ne");return [...new Set(L)]}
function shuffle(a,seed){a=a.slice();let s=seed;for(let i=a.length-1;i>0;i--){s=(s*9301+49297)%233280;const j=Math.floor(s/233280*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function renderWeek(){
  if(!$("week"))return;const t=todayISO(),end=addDays(t,7),lim=st.drive<999?st.drive:60;
  const O=OCC.filter(o=>o.d<=end&&(o.d2||o.d)>=t&&pass(E[o.e])&&(dmin(E[o.e])??0)<=lim&&marks[mk(E[o.e])]!=="skip");
  const groups=[["Comfort zone",["ne","ti","si"]],["Stretch",["se"]],["Social",["fe","fi"]]];const used=new Set();let h="";
  for(const [g,ls] of groups){const c=shuffle(O.filter(o=>layersOf(E[o.e]).some(l=>ls.includes(l))&&!used.has(o.e)),st.seed)[0];
    h+=`<h3 style="margin-top:18px">${g}</h3>`+(c?(used.add(c.e),`<div class="card pick"><p style="margin:0 0 6px;font-weight:700">${esc(fmtD(c.d))}${c.tm?" · "+esc(fmtT(c.tm)):""}</p>${card(E[c.e]).replace('<article class="card">','<div>').replace(/<\/article>$/,"</div>")}</div>`):`<p class="note">Nothing in this group within ${lim} minutes this week.</p>`);}
  $("week").innerHTML=h;
}
function renderLayers(){if(!$("layers"))return;const dm=e=>dmin(e)??999;
  $("layers").innerHTML=Object.entries(LAYERS).map(([l,[t,d]])=>{const L=E.filter(e=>(TAGS[e.id]?.l||[]).includes(l)&&pass(e)).sort((a,b)=>dm(a)-dm(b));
    return `<details${l==="se"?" open":""}><summary>${esc(t)} <span class="count">(${L.length})</span></summary><p class="note">${esc(d)}</p><div class="grid">${L.map(e=>card(e)).join("")}</div></details>`}).join("");}
function renderGoals(){if(!$("goals"))return;const dm=e=>dmin(e)??999;
  $("goals").innerHTML=Object.entries(TRACKS).map(([k,t])=>{const L=E.filter(e=>(TAGS[e.id]?.t||[]).includes(k)&&pass(e)).sort((a,b)=>dm(a)-dm(b));
    return `<details><summary>${esc(t)} <span class="count">(${L.length})</span></summary><div class="grid">${L.map(e=>card(e)).join("")}</div></details>`}).join("");}
function renderDeadlines(){if(!$("deadlines"))return;const t=todayISO();
  $("deadlines").innerHTML=`<dl class="dl">${DEADLINES.filter(d=>d[0]>=t).sort((a,b)=>a[0].localeCompare(b[0])).map(([d,txt,n])=>{const e=byName(n);return `<dt>${esc(fmtD(d))}</dt><dd>${esc(txt)}${e&&e.u?` · <a href="${esc(e.u)}" target="_blank" rel="noopener">link</a>`:""}</dd>`}).join("")}</dl>`;}
function renderCenters(){if(!$("centers"))return;const op=$("cop")?$("cop").value:"";
  const C=CEN.centers.filter(c=>(!op||c.op.includes(op))&&(st.drive>=999||mins(c)<=st.drive)).sort((a,b)=>(a.co||"").localeCompare(b.co||"")||a.n.localeCompare(b.n));
  $("centers").innerHTML=C.map(centerCard).join("")||`<p class="note">None match.</p>`;
  $("nets").innerHTML=CEN.networks.map(n=>`<li><b>${esc(n.n)}.</b> ${esc(n.note)}${n.u?` <a href="${esc(n.u)}" target="_blank" rel="noopener">${esc(n.u.replace(/^https?:\/\/(www\.)?/,"").replace(/\/$/,""))}</a>`:""}</li>`).join("");}
function renderSources(){
  if($("srcs")){const A=SRC.sources.filter(s=>s.type!=="manual"),ok=A.filter(s=>SSTAT[s.id]?.ok),built=FEEDBUILT?`Last crawl: ${esc(fmtD(FEEDBUILT))}.`:"The crawler has not run yet.";
    $("srcstat").textContent=`${built} ${ok.length} of ${A.length} automatic sources have a working feed; ${E.filter(e=>e.crawled).length} upcoming events came from them.`;
    const row=s=>{const z=SSTAT[s.id];return `<li><a href="${esc(s.home||s.url||"")}" target="_blank" rel="noopener">${esc(s.name)}</a> <span class="note">${z?(z.ok?`feed found (${esc(z.method)}), ${z.count} items`:"no feed found"):"not checked yet"}${s.enved?" · env-ed":""}</span></li>`};
    $("srcs").innerHTML=`<details open><summary>Working feeds (${ok.length})</summary><ul>${ok.map(row).join("")}</ul></details><details><summary>Checked, no feed yet (${A.length-ok.length})</summary><p class="note">These sites publish events only as web pages, or behind a login. Open them directly.</p><ul>${A.filter(s=>!SSTAT[s.id]?.ok).map(row).join("")}</ul></details>`;
    $("manual").innerHTML=SRC.sources.filter(s=>s.type==="manual").map(s=>`<li><a href="${esc(s.home)}" target="_blank" rel="noopener">${esc(s.name)}</a>${s.note?` <span class="note">${esc(s.note)}</span>`:""}</li>`).join("");
    $("ment").innerHTML=MENT.length?MENT.slice(0,60).map(m=>`<li><a href="${esc(m.u)}" target="_blank" rel="noopener">${esc(m.n)}</a> <span class="note">${esc(m.src)}${m.date?" · "+esc(m.date.slice(0,16)):""}</span></li>`).join(""):`<li class="note">None yet. The crawler fills this in.</li>`;}
  if($("envev")){const t=todayISO(),L=E.filter(e=>e.crawled&&e.enved&&(e.d[0][1]||e.d[0][0])>=t&&(st.drive>=999||(dmin(e)??0)<=st.drive)).sort((a,b)=>a.d[0][0].localeCompare(b.d[0][0]));
    $("envev").innerHTML=L.length?L.slice(0,80).map(e=>`<div class="ev sp"><div class="tm">${esc(fmtD(e.d[0][0]).replace(/, \d{4}$/,""))}</div><div><span class="nm">${esc(e.n)}</span><div class="meta">${esc(e.src)}</div>${e.u?`<a class="meta" href="${esc(e.u)}" target="_blank" rel="noopener">details</a>`:""}</div></div>`).join(""):`<p class="note">No center events yet. They appear here after the crawler runs on GitHub.</p>`;}
}
function renderSaved(){if(!$("saved"))return;
  $("saved").innerHTML=["going","want","been","skip"].map(s=>{const L=E.filter(e=>marks[mk(e)]===s);return L.length?`<h3 style="margin-top:16px">${MLAB[s]} (${L.length})</h3><div class="grid">${L.map(e=>card(e)).join("")}</div>`:""}).join("")||`<p class="note">Nothing saved yet. Tap “＋ Save” on any card; tap again to cycle Want, Going, Been, Skip.</p>`;}
document.addEventListener("click",ev=>{
  if(ev.target.id==="shuffle"){st.seed=(st.seed*7+3)%233280||1;renderWeek();}
  if(ev.target.id==="exp"){const txt=JSON.stringify(Object.fromEntries(Object.entries(marks).map(([i,s])=>[(E.find(e=>mk(e)===i)||{}).n||i,s])),null,1);$("io").value=txt;
    navigator.clipboard?.writeText(txt).then(()=>{$("iomsg").textContent="Copied."},()=>{$("iomsg").textContent="Select the text above and copy it."});}
  if(ev.target.id==="imp"){try{const o=JSON.parse($("io").value);let n=0;for(const [name,s] of Object.entries(o)){const e=byName(name)||E[+name];if(e&&MARKS.includes(s)){marks[mk(e)]=s;n++}}save("things.marks",marks);$("iomsg").textContent=`Loaded ${n} marks.`;renderSaved();}catch(e){$("iomsg").textContent="That text isn't valid JSON."}}
});
document.addEventListener("change",ev=>{if(ev.target.id==="cop")renderCenters();if(ev.target.id==="sort")renderList();});

/* ---------- skills index ---------- */
function tagSkills(e){const t=(e.n+" "+e.w+" "+(e.note||"")+" "+(e.t||"")).toLowerCase(),s=new Set(e.sk||[]);for(const [id,rx] of SKRX)if(rx.test(t))s.add(id);e.sk=[...s];}
function renderSkills(){
  const box=$("skills");if(!box||!SK)return;
  const cnt={};for(const e of E)if(pass(e,true))for(const id of e.sk||[])cnt[id]=(cnt[id]||0)+1;
  const all=SK.families.flatMap(f=>f.skills),have=all.filter(k=>cnt[k.id]).length;
  box.innerHTML=`<p class="note">${all.length} skills in ${SK.families.length} families; ${have} have at least one group, class or event here under the current filters. Tap a skill to list them. “Red List” marks crafts on the Heritage Crafts Red List of endangered crafts (UK). Skills with nothing listed are gaps to search for.</p>`+
  SK.families.map(f=>{const n=f.skills.filter(k=>cnt[k.id]).length;return `<details class="skf"${st.skill&&f.skills.some(k=>k.id===st.skill)?" open":""}><summary>${esc(f.name)} <span class="count">(${n} of ${f.skills.length})</span></summary><div class="row">`+
    f.skills.map(k=>`<button class="chip${cnt[k.id]?"":" gap"}" data-sk="${k.id}" aria-pressed="${st.skill===k.id}">${esc(k.name)} <span class="count">${cnt[k.id]||"none yet"}</span>${k.rl?` <span class="badge">Red List</span>`:""}</button>`).join("")+`</div></details>`}).join("")+
  `<div id="skcards">${st.skill?`<h2>${esc(SKN[st.skill])}</h2><div class="grid">${E.filter(e=>pass(e)).sort((a,b)=>(dmin(a)??999)-(dmin(b)??999)).map(e=>card(e)).join("")||`<p class="note">Nothing listed yet for this skill under the current filters.</p>`}</div>`:""}</div>`;
}

/* ---------- certifications ---------- */
const CGO=["Field medicine and rescue","Fire and public safety","Outdoor leadership and guiding","Water, boating and diving","Hunting and trapping","Wetlands, environment and safety",
  "Trees, landscape and pesticides","Naturalist, garden and bees","Professional science certifications","Interpretation and teaching","Health care","Fitness and body","Food and drink",
  "Computing and IT","Trades and licenses","Driving and vehicles","Aviation and drones","Business, legal and money","Language certificates","Test out and cheap credit","Death care",
  "Other courses and credentials"];
function renderCerts(){
  const box=$("certs");if(!box)return;const L=E.filter(e=>e.cg&&pass(e)),t=todayISO();
  const nxt=e=>{const o=OCC.find(o=>o.e===e.id&&(o.d2||o.d)>=t&&!o.rec);return o?o.d:"9999"};
  const groups=[...CGO,...new Set(L.map(e=>e.cg).filter(g=>!CGO.includes(g)))];
  const dem=CDEM&&CDEM.items?`<details class="skf"${PAGE==="me"?" open":""}><summary>${PAGE==="me"?"Priority certificates: what employers ask for":"What environmental-education employers ask for"} <span class="count">(${CDEM.postings} postings)</span></summary>
   <p class="note">Share of ${CDEM.postings} recent postings on the NAAEE job board that name each certificate or check, and how many call it required. Collected ${esc(fmtD(CDEM.built))} by tools/cert_demand.py.</p>
   <table class="dem"><thead><tr><th>Certificate</th><th>Postings</th><th>Required</th><th>Where to get it</th></tr></thead><tbody>${CDEM.items.filter(x=>x.postings>=3).map(x=>`<tr><td>${esc(x.cert)}</td><td>${x.share}%</td><td>${x.required}</td><td class="note">${esc(x.where)}</td></tr>`).join("")}</tbody></table></details>`:"";
  const dme=PAGE==="me"&&CDEM_ME&&CDEM_ME.items?`<details class="skf" open><summary>From job postings I saved <span class="count">(${CDEM_ME.postings} postings)</span></summary>
   <p class="note">${esc(CDEM_ME.note)} Scanned ${esc(fmtD(CDEM_ME.built))} by tools/my_cert_scan.py on the home PC. Counts only; no employers are named here.</p>
   <table class="dem"><thead><tr><th>Certificate</th><th>Postings</th><th>Required</th><th>Preferred</th><th>Where to get it</th><th></th></tr></thead><tbody>${CDEM_ME.items.filter(x=>x.postings>=3).map(x=>`<tr><td>${esc(x.cert)}</td><td>${x.postings} (${x.share}%)</td><td>${x.required}</td><td>${x.preferred}</td><td class="note">${esc(x.where)}</td><td>${/background|driver|bear safety/i.test(x.cert)?"":`<a href="#certs" data-certq="${esc(x.cert.replace(/\s*\(.*$/,"").split(" / ")[0])}">Courses</a>`}</td></tr>`).join("")}</tbody></table></details>`:"";
  box.innerHTML=dme+dem+`<p class="note">${L.length} certification courses, licenses and credit-by-exam routes under the current filters, grouped by field. Dated ones sort first; deadlines also appear in the calendar.</p>`+
   groups.map(g=>{const G=L.filter(e=>e.cg===g).sort((a,b)=>nxt(a).localeCompare(nxt(b))||(dmin(a)??999)-(dmin(b)??999));if(!G.length)return"";
     return `<details class="skf" open><summary>${esc(g)} <span class="count">(${G.length})</span></summary><div class="grid">${G.map(e=>card(e)).join("")}</div></details>`}).join("");
}


/* ---------- Get moving: outdoor and active things besides walking ---------- */
let ACT=null,MOVEWX=null;
const COSTL={free:"free",low:"cheap",mid:"some gear or fees",high:"costly"};
function renderMove(){
  const box=$("move");if(!box)return;if(!ACT){box.innerHTML='<p class="note">Loading…</p>';return}
  const lb=parseFloat(load("things.lb","")),kg=lb>0?lb*.4536:null,mq=(st.mq||"").toLowerCase(),cold=!!st.mcold;
  const A=ACT.activities.filter(a=>(!mq||(a.n+" "+a.g+" "+a.how+" "+(a.find||[]).join(" ")).toLowerCase().includes(mq))&&(!cold||a.cold));
  const groups=[...new Set(ACT.activities.map(a=>a.g))];
  const wxm=MOVEWX&&MOVEWX[0]?wxMult(MOVEWX[0])[0]:1;
  const row=a=>{const per=a.met*60/MILE_MET_MIN,k=kg?Math.round(a.met*kg*wxm):null;
    const lay=(a.layers||[]).filter(x=>PLC[x]);
    return `<tr><td><b>${esc(a.n)}</b><div class="note">${esc(a.how)}</div>${a.find&&a.find.length?`<div class="note">Look for: ${a.find.map(esc).join("; ")}</div>`:""}${a.skill?`<div class="note">Tip: ${esc(a.skill)}</div>`:""}</td>
      <td class="num">${a.met}</td><td class="num">${per.toFixed(1)}</td>${kg?`<td class="num">${k}</td>`:""}<td>${esc(COSTL[a.cost]||a.cost||"")}${a.cold?'<div class="note">good in cold</div>':""}</td>
      <td>${lay.length?`<a href="#map" data-lay="${lay.join(",")}">Map: ${lay.map(x=>esc(PLC[x][0].split(/[:,]/)[0].toLowerCase())).join(", ")}</a><br>`:""}${a.q?`<a href="#list" data-q="${esc(a.q)}">Listings for “${esc(a.q)}”</a>`:""}</td></tr>`};
  box.innerHTML=`<p>Ways to burn real energy outdoors and around other people, besides walking. Effort is in <b>mile-walks an hour</b>: one mile-walk is the energy of walking a mile at an easy 3 mph, so 2.0 means an hour of it burns about as much as walking two miles.</p>
  <p class="row"><label class="note" for="kg2">Body weight in pounds, for calorie figures (kept in this browser only)</label> <input id="kg2" type="number" inputmode="decimal" min="60" max="600" style="width:6em" value="${lb>0?lb:""}">
   <button type="button" class="btn" id="mwx">${MOVEWX?"Forecast loaded":"Use my location: 4-day weather multiplier"}</button></p>
  ${MOVEWX?`<p class="note">${MOVEWX[0]===null?"No National Weather Service forecast for your location (it covers the US only).":"Next 4 days near you: "+MOVEWX.filter(Boolean).map(f=>{const [m,why]=wxMult(f);return `${esc(fmtD(f.d).replace(/, \d{4}$/,""))} ${Math.round(f.t)}°F, ${f.pop}% rain → ×${m.toFixed(2)}${why?" ("+esc(why)+")":""}`}).join(" · ")+". Calories below use today's multiplier. Cold, wet and wind make the body work harder; dress for it, since being chilled is a risk, not a bonus."}</p>`:""}
  <p class="row"><input id="mq" type="search" placeholder="Filter activities (wood, water, snow…)" value="${esc(st.mq||"")}" aria-label="Filter activities"> <label><input type="checkbox" id="mcold"${cold?" checked":""}> Good in cold weather only</label></p>
  <p class="note">${A.length} of ${ACT.activities.length} activities. ${esc(ACT.note)}</p>
  ${groups.map(g=>{const G=A.filter(a=>a.g===g).sort((a,b)=>b.met-a.met);if(!G.length)return"";
    return `<details class="skf" open><summary>${esc(g)} <span class="count">(${G.length})</span></summary><div class="tw"><table class="dem move"><thead><tr><th>Activity</th><th>MET</th><th>Mile-walks an hour</th>${kg?"<th>kcal an hour</th>":""}<th>Cost</th><th>Where</th></tr></thead><tbody>${G.map(row).join("")}</tbody></table></div></details>`}).join("")}`;
}
document.addEventListener("input",ev=>{
  if(ev.target.id==="kg2"){save("things.lb",ev.target.value);clearTimeout(renderMove.t);renderMove.t=setTimeout(()=>{renderMove();$("kg2")?.focus()},600)}
  if(ev.target.id==="mq"){st.mq=ev.target.value;const p=ev.target.selectionStart;renderMove();const m=$("mq");m.focus();m.setSelectionRange(p,p)}});
document.addEventListener("change",ev=>{if(ev.target.id==="mcold"){st.mcold=ev.target.checked;renderMove()}});
document.addEventListener("click",ev=>{
  const t=ev.target.closest&&ev.target.closest("#move a[data-lay],#move a[data-q],#mwx");if(!t)return;
  if(t.id==="mwx"){navigator.geolocation?.getCurrentPosition(async p=>{const F=await nws(wxKey([p.coords.latitude,p.coords.longitude]));
      MOVEWX=F?[...new Set(F.map(x=>x.d))].slice(0,4).map(d=>F.find(x=>x.d===d&&x.day)||F.find(x=>x.d===d)):[null];renderMove()},
    ()=>{t.textContent="Location not available"},{maximumAge:6e5,timeout:8000});return}
  if(t.dataset.lay){st.pl=new Set(t.dataset.lay.split(","));saveLayers();if(MAP){renderLayerPanel();rebuildCells()}}
  if(t.dataset.q){st.q=t.dataset.q;renderFilters();renderAll()}
});
document.addEventListener("click",ev=>{const t=ev.target.closest&&ev.target.closest("a[data-certq]");if(!t)return;ev.preventDefault();st.q=t.dataset.certq;renderFilters();renderAll();$("certs").scrollIntoView()});

/* ---------- routing ---------- */
const VIEWS=PAGE==="me"?["week","calendar","map","move","skills","certs","layers","goals","deadlines","centers","saved"]:["calendar","map","list","move","skills","certs","free","sources"];
function renderAll(full){renderList();renderSkills();renderCerts();renderMap();renderCal();renderSources();if(PAGE==="me"){renderWeek();renderLayers();renderGoals();renderDeadlines();renderCenters();renderSaved();}}
function route(){
  const v=(location.hash||"#"+VIEWS[0]).slice(1),ok=VIEWS.includes(v)?v:VIEWS[0];
  for(const s of VIEWS)$("v-"+s).hidden=s!==ok;
  document.querySelectorAll("nav.tabs a").forEach(a=>{if(a.getAttribute("href")==="#"+ok)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
  if(ok==="map"){if(!MAP)initMap();else setTimeout(()=>MAP.invalidateSize(),0)}
}
window.addEventListener("hashchange",route);
renderFilters();
const want=[fetch(ROOT+"data/things.json").then(r=>r.json()),fetch(ROOT+"data/counties.json").then(r=>r.json())];
if(PAGE==="me")want.push(fetch(ROOT+"data/me-tags.json").then(r=>r.json()),fetch(ROOT+"data/centers.json").then(r=>r.json()));
fetch(ROOT+"data/links.json").then(r=>r.ok?r.json():{}).then(j=>{LINKS=j||{}}).catch(()=>{});
const opt2=u=>fetch(ROOT+u).then(r=>r.ok?r.json():null).catch(()=>null);
Promise.all([Promise.all(want),opt2("data/events.json"),opt2("data/sources.json"),opt2("data/sources-status.json"),opt2("data/mentions.json"),opt2("data/skills.json"),opt2("data/certs-feed.json"),opt2("data/cert-sources.json"),opt2("data/earth-feed.json"),opt2("data/market-feed.json"),opt2("data/grabbed.json")]).then(([[d,g,t,c],ev,so,ss,me,sk,cf,cs,ef,mf,gr])=>{
  SK=sk;if(SK)for(const f of SK.families)for(const k of f.skills){SKN[k.id]=k.name;try{SKRX.push([k.id,new RegExp(k.kw.map(x=>"\\b"+x.trim()).join("|"),"i")])}catch(e){}}
  E=d.entries;G=g;TAGS=t||{};CEN=c||CEN;SRC=so||SRC;SSTAT=ss||{};MENT=(me&&me.mentions)||[];FEEDBUILT=(ev&&ev.built)||"";
  for(const x of [...((ev&&ev.events)||[]),...((gr&&gr.events)||[])])E.push({id:E.length,xid:x.id,crawled:true,n:x.n,c:CATS[x.c]?x.c:"talks",k:KINDS[x.k]?x.k:"event",t:[x.loc||x.src,x.town&&!String(x.loc||"").toLowerCase().includes(x.town.toLowerCase())?x.town:""].filter(Boolean).join(" · "),w:x.desc||"",cost:"",tier:x.free?"free":"unknown",
    f:x.free?1:0,free:"",u:x.u,s:"c",note:"",cad:"dated",fmt:"in person",mode:"attend",commit:"drop in or RSVP",phys:x.c==="outdoor"||x.c==="volunteer"?"moderate":"low",
    d:[[x.d,x.d2||null,null,x.tm||null]],lat:x.lat,lon:x.lon,st:x.st,co:x.co,m:x.m,src:x.src,enved:x.enved,campus:x.campus});for(const x of (cf&&cf.items)||[])E.push({id:E.length,xid:x.id,crawled:true,n:x.n,c:"skills",k:"credential",cg:x.cg,t:x.loc||(x.online?"Online":x.src),w:"Listed by "+x.src,cost:"",tier:"unknown",
    f:0,free:"",u:x.u,s:"c",note:"",cad:"dated",fmt:x.online?"online":"in person",mode:"learn",commit:"register",phys:"low",d:[[x.d,x.d2||null,null,null]],lat:x.lat,lon:x.lon,st:x.st,co:x.co,m:x.m,src:x.src});
  for(const x of (ef&&ef.items)||[])E.push({id:E.length,xid:x.id,crawled:true,n:x.n,c:"earth",k:/show|fair|swap|sale|expo|conference|symposium|festival/i.test(x.n)?"festival":"event",t:x.loc||(x.online?"Online":x.src),w:"Listed by "+x.src,cost:"",tier:"unknown",
    f:0,free:"",u:x.u,s:"c",note:"",cad:"dated",fmt:x.online?"online":"in person",mode:"attend",commit:"drop in or RSVP",phys:"low",d:[[x.d,x.d2||null,null,null]],lat:x.lat,lon:x.lon,st:x.st,co:x.co,src:x.src});
  for(const x of (mf&&mf.items)||[])E.push({id:E.length,xid:x.id,crawled:true,n:x.n,c:"shops",k:"market",t:x.loc||x.src,w:"Listed by "+x.src,cost:"",tier:"unknown",
    f:0,free:"",u:x.u,s:"c",note:"",cad:"dated",fmt:"in person",mode:"attend",commit:"drop in or RSVP",phys:"low",d:[[x.d,x.d2||null,null,null]],lat:x.lat,lon:x.lon,st:x.st,co:x.co,src:x.src});
  const CAR=((cs&&cs.areas)||[]).map(([r,a])=>{try{return[new RegExp(r,"i"),a]}catch(e){return null}}).filter(Boolean);
  const CERTW=/certif|certificate|licen[cs]e|\bexam\b|instructor course|trainer course|educator workshop|first aid|\bcpr\b|responder/i;
  for(const e of E)if(e.crawled&&!e.cg&&CERTW.test(e.n)){const h=CAR.find(([r])=>r.test(e.n));e.cg=h?h[1]:"Other courses and credentials"}
  E.forEach(tagSkills);OCC=E.flatMap(expand).sort((a,b)=>a.d.localeCompare(b.d)||(a.tm||"99").localeCompare(b.tm||"99"));
  for(const o of OCC)(OCCBY[o.e]=OCCBY[o.e]||[]).push(o);
  const now=new Date();st.month=[now.getFullYear(),now.getMonth()];
  if($("upd"))$("upd").textContent="Last updated "+fmtD(FEEDBUILT>(d.built||"")?FEEDBUILT:d.built)+".";
  route();renderAll(true);
  opt2("data/cert-demand.json").then(j=>{CDEM=j;renderCerts()});
  if(PAGE==="me")opt2("data/cert-demand-me.json").then(j=>{CDEM_ME=j;renderCerts()});
  opt2("data/activities.json").then(j=>{ACT=j;renderMove()});
  new ResizeObserver(()=>{if($("v-map").hidden)return;if(!MAP)initMap();else MAP.invalidateSize()}).observe($("fig"));
}).catch(err=>{$("count").textContent="Data failed to load. Reload the page.";console.error(err)});
}
