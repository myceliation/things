{
const PAGE=document.body.dataset.page, ROOT=PAGE==="me"?"../":"./";
const CATS={nature:["Nature & field science","#2e7d32"],earth:["Rocks, fossils & digs","#a0522d"],history:["History, collecting & decay","#607d8b"],
art:["Art: painting, drawing, sculpture","#d81b60"],craft:["Craft & trades","#ef6c00"],music:["Music & dance","#1e88e5"],words:["Writing, language & ideas","#c49000"],
games:["Games","#e53935"],tech:["Tech, radio & making","#3949ab"],talks:["Talks, astronomy & science nights","#00897b"],weird:["Weird, death & esoteric","#8e24aa"],
outdoor:["Outdoors & fitness","#7cb342"],volunteer:["Volunteer & stewardship","#00acc1"],homestead:["Bees, homestead & food","#ff8f00"],skills:["Courses & credentials","#5d4037"],shops:["Books, thrift & flea markets","#546e7a"]};
const KINDS={club:"Club or society",meetup:"Meetup, jam or open session",class:"Class or course",workshop:"Workshop",talk:"Talk or lecture series",
event:"Event night",place:"Shop, museum or site",market:"Market or sale",festival:"Festival, fair, show or conference",volunteer:"Volunteer program",credential:"Credential or certificate",freeday:"Free or pay-what-you-wish day"};
const TIERS=["free","under $20","$20–$99","$100+","unknown"],CADS=["weekly","twice monthly","monthly","annual","dated","self-paced","ongoing"];
const ST={v:["confirmed","b-v"],a:["active",""],k:["listed",""],u:["uncertain","b-u"],w:["listed",""],c:["from a feed","b-v"]};

const MARKS=["","want","going","been","skip"],MLAB={"":"＋ Save",want:"Want",going:"Going",been:"Been",skip:"Skip"};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const $=id=>document.getElementById(id);
const WSTART="2026-11-28",REND="2027-06-30";
let SK=null,SKRX=[],SKN={};
let E=[],OCC=[],G=null,TAGS={},CEN={centers:[],networks:[]},LINKS={},SRC={sources:[]},SSTAT={},MENT=[],FEEDBUILT="",sel=null;
const mk=e=>String(e.xid||e.id);
const st={q:"",drive:999,area:"",base:0,free:false,unc:false,cats:new Set(Object.keys(CATS)),kinds:new Set(Object.keys(KINDS)),tier:"",cad:"",fmt:"",phys:"",
  spec:false,mine:false,skill:"",feeds:true,centers:PAGE==="me",month:null,day:null,seed:1};
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
let marks=load("things.marks",{});
{const f=load("things.f."+PAGE,null);if(f){Object.assign(st,{drive:999,area:f.area??"",base:f.base??0,free:!!f.free,unc:!!f.unc,tier:f.tier??"",cad:f.cad??"",fmt:f.fmt??"",phys:f.phys??""});
  if(f.cats)st.cats=new Set(f.cats);if(f.kinds)st.kinds=new Set(f.kinds);}}
const saveF=()=>save("things.f."+PAGE,{drive:st.drive,area:st.area,base:st.base,free:st.free,unc:st.unc,tier:st.tier,cad:st.cad,fmt:st.fmt,phys:st.phys,cats:[...st.cats],kinds:[...st.kinds]});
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
function pass(e,ig){
  if(ig!==true&&st.skill&&!(e.sk||[]).includes(st.skill))return false;
  if(!st.cats.has(e.c)||!st.kinds.has(e.k))return false;
  if(st.free&&!(e.f>0))return false; if(st.unc&&e.s==="u")return false;
  if(st.drive<999&&(dmin(e)==null||dmin(e)>st.drive))return false;
  if(st.area==="none"&&e.st)return false; if(st.area&&st.area!=="none"&&e.st!==st.area)return false;
  if(st.tier&&e.tier!==st.tier)return false; if(st.cad&&e.cad!==st.cad)return false; if(st.fmt&&e.fmt!==st.fmt)return false; if(st.phys&&e.phys!==st.phys)return false;
  if(st.mine&&!marks[mk(e)])return false;
  if(e.crawled&&!st.feeds)return false;
  const q=st.q.trim().toLowerCase();
  if(q&&!(e.n+" "+e.t+" "+e.w+" "+e.note+" "+CATS[e.c][0]+" "+KINDS[e.k]+" "+(e.co||"")).toLowerCase().includes(q))return false;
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
  <div class="tags"><span class="tag ${s[1]}">${s[0]}${e.crawled?": "+esc(e.src):""}</span><span class="tag">${esc(c[0])}</span><span class="tag">${esc(e.cad)}</span><span class="tag">${esc(e.fmt)}</span><span class="tag">${esc(e.tier)}</span><span class="tag">effort: ${esc(e.phys)}</span><span class="tag">${esc(e.commit)}</span>${e.u&&LINKS[e.u]&&!LINKS[e.u].ok?`<span class="tag b-u">link failed ${esc(LINKS[e.u].checked)}</span>`:""}</div>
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
  $("filters").innerHTML=`<div class="row"><input id="q" type="search" placeholder="Search names, towns, topics" aria-label="Search" value="${esc(st.q)}"></div>${st.skill?`<div class="row"><button class="chip" id="skClear" aria-pressed="true">Skill: ${esc(SKN[st.skill]||st.skill)} ✕</button></div>`:""}
  <details id="fbox"><summary>Filters${act?` <span class="count">(${act} set)</span>`:""}</summary><div class="filters" style="margin-top:4px"><div class="row">
</div>
  <div class="row"><button class="chip" id="freeOnly" aria-pressed="${st.free}">Free or cheap only</button><button class="chip" id="hideUnc" aria-pressed="${st.unc}">Hide uncertain</button>
  <button class="chip" id="feedsOn" aria-pressed="${st.feeds}">Include feed events</button>${PAGE==="me"?`<button class="chip" id="mineOnly" aria-pressed="${st.mine}">Saved only</button>`:""}</div>
  <details><summary>Topics <span class="count">(${st.cats.size} of ${Object.keys(CATS).length})</span></summary>
   <div class="row" style="margin:6px 0"><button class="chip" data-all="cats">All</button><button class="chip" data-none="cats">None</button></div>
   <div class="row">${Object.entries(CATS).map(([k,v])=>`<button class="chip" data-cat="${k}" aria-pressed="${st.cats.has(k)}"><span class="dot" style="background:${v[1]}"></span>${esc(v[0])}</button>`).join("")}</div></details>
  <details><summary>Type <span class="count">(${st.kinds.size} of ${Object.keys(KINDS).length})</span></summary>
   <div class="row" style="margin:6px 0"><button class="chip" data-all="kinds">All</button><button class="chip" data-none="kinds">None</button></div>
   <div class="row">${Object.entries(KINDS).map(([k,v])=>`<button class="chip" data-kind="${k}" aria-pressed="${st.kinds.has(k)}">${esc(v)}</button>`).join("")}</div></details>
  <details><summary>More filters</summary><div class="row" style="margin-top:6px">
   <select id="area" aria-label="State">${[["","All areas"],["NJ","New Jersey"],["PA","Pennsylvania"],["NY","New York"],["DE","Delaware"],["MD","Maryland"],["CT","Connecticut"],["none","Online or statewide"]].map(([v,l])=>opt(v,l,st.area)).join("")}</select>
   <select id="tier" aria-label="Cost">${[["","Any cost"],...TIERS.map(t=>[t,t==="unknown"?"Cost not listed":t[0].toUpperCase()+t.slice(1)])].map(([v,l])=>opt(v,l,st.tier)).join("")}</select>
   <select id="cad" aria-label="How often">${[["","Any frequency"],...CADS.map(c=>[c,c[0].toUpperCase()+c.slice(1)])].map(([v,l])=>opt(v,l,st.cad)).join("")}</select>
   <select id="fmt" aria-label="Format">${[["","Any format"],["in person","In person"],["hybrid","Hybrid"],["online","Online"]].map(([v,l])=>opt(v,l,st.fmt)).join("")}</select>
   <select id="phys" aria-label="Physical effort">${[["","Any effort"],["low","Low effort"],["moderate","Moderate effort"],["high","High effort"]].map(([v,l])=>opt(v,l,st.phys)).join("")}</select>
  </div></details></div></details><div class="count" id="count"></div>`;
}
document.addEventListener("input",ev=>{const id=ev.target.id;if(!["q","base","drive","area","tier","cad","fmt","phys"].includes(id))return;
  const v=ev.target.value;if(id==="q")st.q=v;else if(id==="base"||id==="drive")st[id]=+v;else st[id]=v;saveF();renderAll(id!=="q");});
document.addEventListener("click",ev=>{
  const t=ev.target.closest("button");if(!t)return;
  if(t.id==="skClear"||t.dataset.sk!==undefined){st.skill=t.id==="skClear"||st.skill===t.dataset.sk?"":t.dataset.sk;renderFilters();renderAll();
    if(t.dataset.sk&&$("skcards"))$("skcards").scrollIntoView({behavior:"smooth",block:"start"});return;}
  if(t.classList.contains("star")){const id=t.dataset.id,cur=marks[id]||"",nx=MARKS[(MARKS.indexOf(cur)+1)%MARKS.length];if(nx)marks[id]=nx;else delete marks[id];save("things.marks",marks);
    document.querySelectorAll(`.star[data-id="${id}"]`).forEach(b=>{b.dataset.s=nx;b.textContent=MLAB[nx];b.setAttribute("aria-label","Save status: "+MLAB[nx])});if(PAGE==="me"&&$("v-saved")&&!$("v-saved").hidden)renderSaved();return;}
  if(t.dataset.cat){const k=t.dataset.cat;st.cats.has(k)?st.cats.delete(k):st.cats.add(k);}
  else if(t.dataset.kind){const k=t.dataset.kind;st.kinds.has(k)?st.kinds.delete(k):st.kinds.add(k);}
  else if(t.dataset.all){st[t.dataset.all]=new Set(Object.keys(t.dataset.all==="cats"?CATS:KINDS));}
  else if(t.dataset.none){st[t.dataset.none]=new Set();}
  else if(t.id==="freeOnly")st.free=!st.free; else if(t.id==="hideUnc")st.unc=!st.unc; else if(t.id==="mineOnly")st.mine=!st.mine; else if(t.id==="feedsOn")st.feeds=!st.feeds;
  else return;
  saveF();const open=[...document.querySelectorAll("#filters details")].map(d=>d.open);renderFilters();document.querySelectorAll("#filters details").forEach((d,i)=>d.open=open[i]);renderAll(true);
});

/* ---------- map ---------- */
let svg,gMap,gPts,gCen,gTr,zoom,proj,k=1,lastW=0,TR=null,trSel=null;
function initMap(){
  const fig=$("fig");if(!fig||!G||fig.clientWidth===0)return;lastW=fig.clientWidth;
  svg=d3.select("#svg");svg.selectAll("*").remove();gMap=svg.append("g");
  const W=fig.clientWidth,H=fig.clientHeight;proj=d3.geoMercator().fitExtent([[12,12],[W-12,H-12]],G.c);const path=d3.geoPath(proj);
  const fill={0:"var(--nj)",1:"var(--r1)",2:"var(--r2)"};
  gMap.append("g").selectAll("path").data(G.c.features).join("path").attr("d",path).attr("fill",d=>fill[d.properties.ring]).attr("stroke","var(--edge)").attr("stroke-width",.6).attr("vector-effect","non-scaling-stroke");
  gMap.append("path").datum(G.s).attr("d",path).attr("fill","none").attr("stroke","var(--mute)").attr("stroke-width",1.6).attr("vector-effect","non-scaling-stroke");
  gTr=gMap.append("g").attr("class","trails");gCen=gMap.append("g");gPts=gMap.append("g");
  zoom=d3.zoom().scaleExtent([1,40]).on("zoom",ev=>{k=ev.transform.k;gMap.attr("transform",ev.transform);sizeMarks();});
  svg.call(zoom);
  $("zin").onclick=()=>svg.transition().call(zoom.scaleBy,1.8);$("zout").onclick=()=>svg.transition().call(zoom.scaleBy,1/1.8);
  $("zre").onclick=()=>svg.transition().call(zoom.transform,d3.zoomIdentity);
  const h=proj([-74.55,40.15]);svg.call(zoom.transform,d3.zoomIdentity.translate(W/2,H/2).scale(1.8).translate(-h[0],-h[1]));
  renderMap();drawTrails();
}
function sizeMarks(){if(!gMap)return;const s=Math.sqrt(k);gPts.selectAll("circle").attr("r",d=>(d.id===sel?8:5.5)/s).attr("stroke-width",1.2/s);
  gCen.selectAll("rect").attr("width",9/s).attr("height",9/s).attr("x",d=>proj([d.lon,d.lat])[0]-4.5/s).attr("y",d=>proj([d.lon,d.lat])[1]-4.5/s).attr("stroke-width",2/s);}
function renderMap(){
  if(!svg)return;
  const jit=e=>{const a=(e.id*137.5)%360*Math.PI/180,r=(e.id%5)*0.006;return [e.lon+Math.cos(a)*r,e.lat+Math.sin(a)*r]};
  const P=E.filter(e=>e.lat!=null&&pass(e));
  gPts.selectAll("circle").data(P,d=>d.id).join("circle").attr("cx",d=>proj(jit(d))[0]).attr("cy",d=>proj(jit(d))[1])
    .attr("fill",d=>CATS[d.c][1]).attr("stroke","var(--bg)").style("cursor","pointer")
    .on("click",(ev,d)=>{sel=d.id;$("pick").innerHTML=card(d,nextFor(d));sizeMarks();});
  const C=st.centers?CEN.centers.filter(c=>st.drive>=999||(mins(c)??0)<=st.drive):[];
  gCen.selectAll("rect").data(C,d=>d.n).join("rect").attr("fill","var(--bg)").attr("stroke","var(--acc)").style("cursor","pointer")
    .on("click",(ev,d)=>{$("pick").innerHTML=centerCard(d);});
  sizeMarks();
}

/* ---------- trails (OpenStreetMap, built monthly by tools/trails.py) ---------- */
const TRK={hike:["Hiking trail","#b0412e"],bike:["Bike trail","#1565c0"],horse:["Horse trail","#795548"],paddle:["Water trail","#0277bd"],path:["Named path","#6d6d6d"]};
st.trails=(()=>{try{return localStorage.getItem("things.trails")==="1"}catch(e){return false}})();
function trMi(km){return (km*0.621371).toFixed(km<16?1:0)}
async function loadTrails(){
  if(TR)return TR;
  $("trnote").textContent="Loading trails…";
  try{const d=await fetch(ROOT+"data/trails.json").then(r=>{if(!r.ok)throw 0;return r.json()});
    const q=d.q||1e4;
    TR=d.f.map((f,i)=>({...f,i,lines:f.g.map(a=>{let x=0,y=0;const p=[];for(let j=0;j<a.length;j+=2){x+=a[j];y+=a[j+1];p.push([x/q,y/q])}return p})}));
    TR.built=d.built;$("trnote").textContent=`${TR.length.toLocaleString()} trails · OpenStreetMap, ${d.built}`;
    const names=[...new Set(TR.map(f=>f.n))].sort((a,b)=>a.localeCompare(b));$("trlist").innerHTML=names.map(n=>`<option value="${esc(n)}">`).join("");
  }catch(e){TR=[];$("trnote").textContent="Trail map not built yet; it is added by the next monthly run."}
  return TR;
}
function trPath(f){return f.lines.map(l=>"M"+l.map(p=>proj(p).map(v=>v.toFixed(1)).join(",")).join("L")).join("")}
async function drawTrails(){
  if(!gTr)return;
  if($("toggleTr"))$("toggleTr").setAttribute("aria-pressed",st.trails);
  if($("trq"))$("trq").hidden=!st.trails;
  if(!st.trails){gTr.selectAll("*").remove();if($("trleg"))$("trleg").textContent="";if($("trnote"))$("trnote").textContent="";return}
  const T=await loadTrails();if(!st.trails||!T.length)return;
  if($("trleg"))$("trleg").innerHTML=" · "+Object.entries(TRK).map(([k,v])=>`<span style="color:${v[1]}">━</span> ${v[0].toLowerCase()}`).join(" ");
  gTr.selectAll("g").data(T,d=>d.i).join(enter=>{const g=enter.append("g").style("cursor","pointer").on("click",(ev,d)=>{ev.stopPropagation();trSel=d.i;$("pick").innerHTML=trailCard(d);styleTrails()});
      g.append("path").attr("class","trv").attr("fill","none").attr("vector-effect","non-scaling-stroke").attr("stroke-linecap","round").attr("d",trPath);
      g.append("path").attr("class","trh").attr("fill","none").attr("stroke","transparent").attr("stroke-width",10).attr("vector-effect","non-scaling-stroke").attr("d",trPath);
      g.append("title").text(d=>d.n);return g});
  styleTrails();
}
function styleTrails(){gTr.selectAll("path.trv").attr("stroke",d=>d.i===trSel?"var(--new)":TRK[d.t][1]).attr("stroke-width",d=>d.i===trSel?3.5:(d.r?1.8:1.1))
  .attr("stroke-dasharray",d=>d.t==="path"?"3 2":null).attr("opacity",d=>d.i===trSel?1:.85)}
function trailCard(f){
  const osm=f.r?`https://www.openstreetmap.org/relation/${f.r}`:`https://www.openstreetmap.org/way/${f.w}`;
  const wm=f.r?` · <a href="https://${f.t==="bike"?"cycling":f.t==="horse"?"riding":"hiking"}.waymarkedtrails.org/#route?id=${f.r}" target="_blank" rel="noopener">Waymarked Trails</a>`:"";
  return `<div class="card"><h3>${esc(f.n)}</h3><p class="meta">${esc(TRK[f.t][0])}${f.also?` · also mapped as ${f.also.map(a=>TRK[a][0].toLowerCase()).join(" and ")}`:""}${f.c?` · blaze or color: ${esc(f.c)}`:""} · about ${f.km} km (${trMi(f.km)} mi) mapped</p>
  ${f.o?`<p class="meta">Managed by ${esc(f.o)}</p>`:""}${f.d?`<p>${esc(f.d)}</p>`:""}
  <p class="meta"><a href="${osm}" target="_blank" rel="noopener">OpenStreetMap</a>${wm} · <a href="#" data-trzoom="${f.i}">Zoom to trail</a></p>
  <p class="note">Mapped length is what volunteers have drawn in OpenStreetMap; check the land manager for closures and permits.</p></div>`}
function zoomToTrail(f){const P=f.lines.flat().map(p=>proj(p)),xs=P.map(p=>p[0]),ys=P.map(p=>p[1]);
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),fig=$("fig"),W=fig.clientWidth,H=fig.clientHeight;
  const sc=Math.max(1,Math.min(40,.85/Math.max((x1-x0)/W,(y1-y0)/H,1e-6)));
  svg.transition().duration(600).call(zoom.transform,d3.zoomIdentity.translate(W/2,H/2).scale(sc).translate(-(x0+x1)/2,-(y0+y1)/2));}
document.addEventListener("click",ev=>{
  if(ev.target.id==="toggleTr"){st.trails=!st.trails;try{localStorage.setItem("things.trails",st.trails?"1":"0")}catch(e){}drawTrails();return}
  const z=ev.target.closest&&ev.target.closest("[data-trzoom]");if(z&&TR){ev.preventDefault();zoomToTrail(TR[+z.dataset.trzoom]);}});
document.addEventListener("change",ev=>{if(ev.target.id!=="trq"||!TR)return;const v=ev.target.value.trim().toLowerCase();if(!v)return;
  const hits=TR.filter(f=>f.n.toLowerCase()===v);if(!hits.length)return;const f=hits.sort((a,b)=>b.km-a.km)[0];trSel=f.i;styleTrails();$("pick").innerHTML=trailCard(f)+(hits.length>1?`<p class="note">${hits.length} trails share this name; showing the longest. Tap others on the map.</p>`:"");zoomToTrail(f);});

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
function occOn(day){return OCC.filter(o=>{const e=E[o.e];if(!pass(e))return false;if(st.spec&&o.rec)return false;return day>=o.d&&day<=(o.d2||o.d)})}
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
  $("agenda").innerHTML=(st.day?`<p><button class="btn" id="clr">Show whole month</button></p>`:"")+(a||`<p class="note">Nothing in this view. Repeating meetings are shown through June 2027; one-off events through 2027.</p>`);
}
document.addEventListener("click",ev=>{const b=ev.target.closest("#cal [data-d]");if(b){st.day=st.day===b.dataset.d?null:b.dataset.d;renderCal();}
  if(ev.target.id==="clr"){st.day=null;renderCal();}
  if(ev.target.id==="prev"||ev.target.id==="next"){let [y,m]=st.month;m+=ev.target.id==="next"?1:-1;if(m<0){m=11;y--}if(m>11){m=0;y++}
    if(y*12+m<2026*12+10||y*12+m>2027*12+11)return;st.month=[y,m];st.day=null;renderCal();}
  if(ev.target.id==="specials"){st.spec=!st.spec;ev.target.setAttribute("aria-pressed",st.spec);renderCal();}});

/* ---------- personal views ---------- */
const LAYERS={ne:["Ne — new ideas and possibilities","Talks, festivals, oddities and anything with many new inputs."],ti:["Ti — systems and logic","Design, radio, code, astronomy and close reading."],
se:["Se — physical stretch","Things that ask the body to do more: rowing, hikes, digs, dancing, animal care."],si:["Si — craft, comfort and the senses","Hands-on making and calm routines: clay, forge, wood, bees, farms."],
fe:["Fe — group energy","Lively rooms: jams, contra dances, game nights, science bars."],fi:["Fi — small trusted groups","Small circles where people get to know each other slowly."]};
const TRACKS={creds:"Credentials and certificates",forage:"Botany, fungi and foraging",insects:"Insects",decay:"Decay Atlas sources: digs, collectors, ruins",guitar:"Guitar, music and dance",
french:"French",writing:"Writing",gamedev:"Game design and playtesting",teach:"Places you could teach or give a talk"};
const DEADLINES=[["2026-12-01","Ocean County free EMT academy: applications close","Ocean County EMS Academy — free EMT-Basic"],["2027-01-06","Rutgers winter wetland plant ID: early-bird price ends","Rutgers — Identification of Wetland Plants in Winter"],
["2027-01-12","TCF Canada (Jan 25 exam): registration closes","TCF Canada exam (L'Alliance New York, Montclair campus)"],["2027-02-03","Rutgers Intro to Wetland Identification: early-bird price ends","Rutgers — Introduction to Wetland Identification"],
["2027-02-26","Rutgers GIS for Wetland Professionals: online registration closes","Rutgers — GIS for Wetland Professionals"],["2026-12-14","ASNJ conference call for papers and posters closes","Archaeological Society of New Jersey"],["2026-12-14","Christmas Bird Count season opens; contact a compiler first","Christmas Bird Count — Assunpink circle"],
["2026-12-14","Alliance Française Adult Beginner 2 (A1.2) starts","Alliance Française de Princeton — conversation group"],["2026-12-20","Princeton Christmas Bird Count","Washington Crossing Audubon Society"],
["2027-01-02","Trenton Marsh Christmas Bird Count","Washington Crossing Audubon Society"],["2027-01-15","ASNJ conference at Lambert Castle (through Jan 17)","ASNJ Annual Conference 2027"],
["2027-01-18","Rutgers online beekeeping course opens","Rutgers online Bee-ginner's Beekeeping"],["2027-01-19","Rutgers Environmental Stewards class starts; register before","Rutgers Environmental Stewards"],
["2027-01-25","Catherine Project reading group starts","Catherine Project — Readings on Technology"],["2027-02-17","Registration closes for the Rutgers online beekeeping course","Rutgers online Bee-ginner's Beekeeping"],
["2027-03-06","Pinelands Short Course; South Jersey beekeeping course starts","Pinelands Short Course (Stockton)"],["2027-03-30","Rowing barge spring session (expected)","PNRA — Row in the Barge / Learn to Row"],
["2027-04-02","Vintage Computer Festival East (through Apr 4)","InfoAge Science & History Museums (Camp Evans)"]];
const byName=n=>E.find(e=>e.n===n);
const CL={nature:["ne"],earth:["se","ne"],history:["ne"],art:["si"],craft:["si"],music:["fe"],words:["fi","ti"],games:["fe","ti"],tech:["ti"],talks:["ne"],weird:["ne"],outdoor:["se"],volunteer:["se"],homestead:["si"],skills:["ti"],shops:["se","si"]};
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
  if(ev.target.id==="toggleCen"){st.centers=!st.centers;ev.target.setAttribute("aria-pressed",st.centers);renderMap();}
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
  box.innerHTML=`<p class="note">${L.length} certification courses, licenses and credit-by-exam routes under the current filters, grouped by field. Dated ones sort first; deadlines also appear in the calendar.</p>`+
   groups.map(g=>{const G=L.filter(e=>e.cg===g).sort((a,b)=>nxt(a).localeCompare(nxt(b))||(dmin(a)??999)-(dmin(b)??999));if(!G.length)return"";
     return `<details class="skf" open><summary>${esc(g)} <span class="count">(${G.length})</span></summary><div class="grid">${G.map(e=>card(e)).join("")}</div></details>`}).join("");
}

/* ---------- routing ---------- */
const VIEWS=PAGE==="me"?["week","calendar","map","skills","certs","layers","goals","deadlines","centers","saved"]:["calendar","map","list","skills","certs","free","sources"];
function renderAll(full){renderList();renderSkills();renderCerts();renderMap();renderCal();renderSources();if(PAGE==="me"){renderWeek();renderLayers();renderGoals();renderDeadlines();renderCenters();renderSaved();}}
function route(){
  const v=(location.hash||"#"+VIEWS[0]).slice(1),ok=VIEWS.includes(v)?v:VIEWS[0];
  for(const s of VIEWS)$("v-"+s).hidden=s!==ok;
  document.querySelectorAll("nav.tabs a").forEach(a=>{if(a.getAttribute("href")==="#"+ok)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
  if(ok==="map"&&!svg)initMap();
}
window.addEventListener("hashchange",route);
renderFilters();
const want=[fetch(ROOT+"data/things.json").then(r=>r.json()),fetch(ROOT+"data/counties.json").then(r=>r.json())];
if(PAGE==="me")want.push(fetch(ROOT+"data/me-tags.json").then(r=>r.json()),fetch(ROOT+"data/centers.json").then(r=>r.json()));
fetch(ROOT+"data/links.json").then(r=>r.ok?r.json():{}).then(j=>{LINKS=j||{}}).catch(()=>{});
const opt2=u=>fetch(ROOT+u).then(r=>r.ok?r.json():null).catch(()=>null);
Promise.all([Promise.all(want),opt2("data/events.json"),opt2("data/sources.json"),opt2("data/sources-status.json"),opt2("data/mentions.json"),opt2("data/skills.json"),opt2("data/certs-feed.json"),opt2("data/cert-sources.json"),opt2("data/earth-feed.json"),opt2("data/market-feed.json")]).then(([[d,g,t,c],ev,so,ss,me,sk,cf,cs,ef,mf])=>{
  SK=sk;if(SK)for(const f of SK.families)for(const k of f.skills){SKN[k.id]=k.name;try{SKRX.push([k.id,new RegExp(k.kw.map(x=>"\\b"+x.trim()).join("|"),"i")])}catch(e){}}
  E=d.entries;G=g;TAGS=t||{};CEN=c||CEN;SRC=so||SRC;SSTAT=ss||{};MENT=(me&&me.mentions)||[];FEEDBUILT=(ev&&ev.built)||"";
  for(const x of (ev&&ev.events)||[])E.push({id:E.length,xid:x.id,crawled:true,n:x.n,c:CATS[x.c]?x.c:"talks",k:KINDS[x.k]?x.k:"event",t:x.loc||x.src,w:x.desc||"",cost:"",tier:x.free?"free":"unknown",
    f:x.free?1:0,free:"",u:x.u,s:"c",note:"",cad:"dated",fmt:"in person",mode:"attend",commit:"drop in or RSVP",phys:x.c==="outdoor"||x.c==="volunteer"?"moderate":"low",
    d:[[x.d,x.d2||null,null,x.tm||null]],lat:x.lat,lon:x.lon,st:x.st,co:x.co,m:x.m,src:x.src,enved:x.enved});for(const x of (cf&&cf.items)||[])E.push({id:E.length,xid:x.id,crawled:true,n:x.n,c:"skills",k:"credential",cg:x.cg,t:x.loc||(x.online?"Online":x.src),w:"Listed by "+x.src,cost:"",tier:"unknown",
    f:0,free:"",u:x.u,s:"c",note:"",cad:"dated",fmt:x.online?"online":"in person",mode:"learn",commit:"register",phys:"low",d:[[x.d,x.d2||null,null,null]],lat:x.lat,lon:x.lon,st:x.st,co:x.co,m:x.m,src:x.src});
  for(const x of (ef&&ef.items)||[])E.push({id:E.length,xid:x.id,crawled:true,n:x.n,c:"earth",k:/show|fair|swap|sale|expo|conference|symposium|festival/i.test(x.n)?"festival":"event",t:x.loc||(x.online?"Online":x.src),w:"Listed by "+x.src,cost:"",tier:"unknown",
    f:0,free:"",u:x.u,s:"c",note:"",cad:"dated",fmt:x.online?"online":"in person",mode:"attend",commit:"drop in or RSVP",phys:"low",d:[[x.d,x.d2||null,null,null]],lat:x.lat,lon:x.lon,st:x.st,co:x.co,src:x.src});
  for(const x of (mf&&mf.items)||[])E.push({id:E.length,xid:x.id,crawled:true,n:x.n,c:"shops",k:"market",t:x.loc||x.src,w:"Listed by "+x.src,cost:"",tier:"unknown",
    f:0,free:"",u:x.u,s:"c",note:"",cad:"dated",fmt:"in person",mode:"attend",commit:"drop in or RSVP",phys:"low",d:[[x.d,x.d2||null,null,null]],lat:x.lat,lon:x.lon,st:x.st,co:x.co,src:x.src});
  const CAR=((cs&&cs.areas)||[]).map(([r,a])=>{try{return[new RegExp(r,"i"),a]}catch(e){return null}}).filter(Boolean);
  const CERTW=/certif|certificate|licen[cs]e|\bexam\b|instructor course|trainer course|educator workshop|first aid|\bcpr\b|responder/i;
  for(const e of E)if(e.crawled&&!e.cg&&CERTW.test(e.n)){const h=CAR.find(([r])=>r.test(e.n));e.cg=h?h[1]:"Other courses and credentials"}
  E.forEach(tagSkills);OCC=E.flatMap(expand).sort((a,b)=>a.d.localeCompare(b.d)||(a.tm||"99").localeCompare(b.tm||"99"));
  const now=new Date();let y=now.getFullYear(),m=now.getMonth();if(y*12+m<2026*12+10){y=2026;m=10}if(y*12+m>2027*12+11){y=2027;m=11}st.month=[y,m];
  if($("upd"))$("upd").textContent="Last updated "+fmtD(FEEDBUILT>(d.built||"")?FEEDBUILT:d.built)+".";
  route();renderAll(true);
  new ResizeObserver(()=>{const f=$("fig");if(!f)return;const w=f.clientWidth;if(w&&!$("v-map").hidden&&(!svg||Math.abs(w-lastW)>40)){svg=null;initMap();}}).observe($("fig"));
}).catch(err=>{$("count").textContent="Data failed to load. Reload the page.";console.error(err)});
}
