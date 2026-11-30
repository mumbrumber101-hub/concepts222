"use strict";
const el = id => document.getElementById(id);
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const url = value => /^https?:\/\//i.test(value || "") ? esc(value) : "#";
const refs = o => [o, ...(o.parallels || [])];
const families = {A:"Mythological motifs",B:"Animals",C:"Tabu",D:"Magic",E:"The dead",F:"Marvels",G:"Ogres",H:"Tests",J:"The wise and the foolish",K:"Deceptions",L:"Reversal of fortune",M:"Ordaining the future",N:"Chance and fate",P:"Society",Q:"Rewards and punishments",R:"Captives and fugitives",S:"Unnatural cruelty",T:"Sex",U:"The nature of life",V:"Religion",W:"Traits of character",X:"Humor",Z:"Miscellaneous groups of motifs"};
const collator = new Intl.Collator("en",{numeric:true,sensitivity:"base"});
const hashFor = (kind, id) => "#" + kind + "/" + encodeURIComponent(id);
const compareSet = new Set();
const defaultMode = "motif";
let stories = [], occurrences = [], work, byId, variantIds = new Map(), variantTitles = new Map(), motifs = new Map(), words = new Map(), mode = defaultMode, activeStory, activeMotif;

function readRoute() {
  const match = location.hash.match(/^#(story|motif|occurrence)\/(.+)$/);
  if (!match) return null;
  try {return {kind:match[1],id:decodeURIComponent(match[2])};} catch {return null;}
}
function resultEntries() {
  const query = el("search").value.toLowerCase().trim().replace(/\s+/g," ");
  const variantStory = variantTitles.get(query);
  if (variantStory) return occurrences.filter(o => o.story === variantStory);
  const terms = query.split(/\s+/).filter(Boolean);
  return occurrences.filter(o => terms.every(term => words.get(o.slug).includes(term)));
}
function sideLink(kind,id,label,count,selected) {
  return '<a class="side-link" aria-current="'+selected+'" href="'+hashFor(kind,id)+'"><span>'+esc(label)+'</span><span class="count" aria-label="'+count+(count===1?' occurrence':' occurrences')+'">'+count+'</span></a>';
}
function compactRef(r) {
  return '<a href="'+hashFor("motif",r.code)+'">'+esc(r.code)+' · '+esc(r.motif)+'</a>';
}
// Older catalog editions may still include page ranges.
const numberRange = String.raw`[0-9]+(?:\s*[-–—]\s*[0-9]+)?`;
const numberList = String.raw`${numberRange}(?:(?:\s*,\s*(?:and\s+)?|\s+and\s+)${numberRange})*`;
const labeledLocator = String.raw`\b(?:(?:on|at|see)\s+)?(?:pp?\.|pages?\b)\s*${numberList}\b`;
const parentheticalLocator = new RegExp(String.raw`\s*\(\s*${labeledLocator}\s*\)`, "gi");
const inlineLocator = new RegExp(String.raw`(?:\s*[,;:]\s*|\s*)${labeledLocator}`, "gi");
const shortSpan = String.raw`[1-9][0-9]{0,2}\s*[-–—]\s*[0-9]{1,3}`;
const editionLocator = new RegExp(String.raw`(?:(\))\s*[,;:]\s*(?![12][0-9]{3}\b)${numberList}|[,;:]\s*${shortSpan})(?=\s*(?:[.;]|$))`, "gi");
function readerEdition(value) {
  return (value || "").replace(parentheticalLocator, "").replace(inlineLocator, "").replace(editionLocator, "$1").trim();
}
function publication(story) {
  if (!story.edition) return "";
  const label = esc(story.edition);
  const source = story.source ? '<a href="'+url(story.source)+'">'+label+'</a>' : label;
  return '<p class="citation">'+source+'</p>';
}
function commentary(story) {
  return story.commentary ? '<a href="'+url(story.commentary)+'">Story commentary</a>' : "";
}
function relatedRef(ref) {
  return '<div class="related">'+compactRef(ref)+' <span class="source">· '+esc(ref.degree)+'</span></div>';
}
function card(o,highlight) {
  const s=work.get(o.story);
  const allRefs=refs(o);
  const mainRef=(mode==="motif" && allRefs.find(r=>r.code===activeMotif)) || o;
  const extras=allRefs.filter(r=>r!==mainRef).map(relatedRef).join("");
  const storyLink=mode==="motif"?'<a href="'+hashFor("story",s.id)+'">'+esc(s.title)+'</a>':'';
  const citation=mode==="motif"?publication(s):'';
  const essayLink=mode==="motif"?commentary(s):'';
  return '<article class="entry'+(highlight?' chosen':'')+'" id="o-'+esc(o.slug)+'"><div class="entry-meta">'+storyLink+compactRef(mainRef)+'<span>'+esc(mainRef.degree)+'</span></div><h3>'+esc(o.title)+'</h3>'+extras+citation+'<div class="actions"><a href="'+hashFor("occurrence",o.slug)+'">Permalink</a>'+essayLink+'<label><input type="checkbox" data-compare="'+esc(o.slug)+'"'+(compareSet.has(o.slug)?' checked':'')+'>Compare</label></div></article>';
}
function render(highlight="") {
  const visible=resultEntries();
  el("storyTab").setAttribute("aria-pressed",mode==="story"); el("motifTab").setAttribute("aria-pressed",mode==="motif");
  let header="", rows=[], links="", groups=[];
  if (mode==="story") {
    groups=stories.map(s=>({id:s.id,title:s.title,rows:visible.filter(o=>o.story===s.id)})).filter(g=>g.rows.length);
    const g=groups.find(g=>g.id===activeStory)||groups[0];
    for(const group of groups) links+=sideLink("story",group.id,group.title,group.rows.length,group===g);
    if(g){activeStory=g.id;rows=g.rows;const s=work.get(g.id);
      const essay=commentary(s);
      const variantText = (s.variants || []).map(v=>esc(v.title)).join(", ");
      const variantLabel = variantText && !s.edition.includes(variantText) ? '<p class="source">Working title: '+variantText+'</p>' : '';
      header='<h2>'+esc(s.title)+'</h2>'+variantLabel+publication(s)+(essay?'<div class="storylinks">'+essay+'</div>':'');}
    el("side-title").textContent="Stories ("+groups.length+")";
  } else {
    groups=[...motifs.values()].map(m=>({id:m.code,title:m.motif,rows:visible.filter(o=>refs(o).some(p=>p.code===m.code))})).filter(g=>g.rows.length);
    const g=groups.find(g=>g.id===activeMotif)||groups[0];let previous="";
    for(const group of groups){const cls=group.id[0];if(cls!==previous){links+='<div class="family">'+esc(cls)+' · '+esc(families[cls])+'</div>';previous=cls;}links+=sideLink("motif",group.id,group.id+" · "+group.title,group.rows.length,group===g);}
    if(g){activeMotif=g.id;rows=g.rows;const m=motifs.get(g.id);
      header='<h2>'+esc(g.id)+' · '+esc(m.motif)+'</h2><div class="source">'+esc(families[g.id[0]])+' · Baughman</div>';}
    el("side-title").textContent="Motifs ("+groups.length+")";
  }
  el("list").innerHTML=links;
  el("view").innerHTML=rows.length?header+rows.map(o=>card(o,o.slug===highlight)).join(""):'<h2>No matching entries</h2><p>Try a story title, an entry title, a motif heading or a motif number.</p><button id="clear-search" type="button">Clear search</button>';
  el("status").textContent=visible.length+(visible.length===1?" matching occurrence. ":" matching occurrences. ")+rows.length+" shown.";
}
let retainFilter = false;
function follow(scroll=false) {
  const route=readRoute();
  if(!route){mode=defaultMode;render();return;}
  if (!retainFilter) el("search").value="";
  retainFilter=false;
  const o=route.kind==="occurrence" ? byId.get(route.id) : null;
  if(o){mode="story";activeStory=o.story;}
  else if(route.kind==="story"&&(work.has(route.id)||variantIds.has(route.id))){mode="story";activeStory=variantIds.get(route.id)||route.id;}
  else if(route.kind==="motif"&&motifs.has(route.id)){mode="motif";activeMotif=route.id;}
  else {render();return;}
  render(o?.slug);
  if(o){requestAnimationFrame(()=>document.getElementById("o-"+o.slug)?.scrollIntoView({block:"start"}));}
  else if(scroll&&matchMedia("(max-width:720px)").matches){el("view").scrollIntoView({block:"start"});}
}
function selectMode(next) {
  mode=next;render();
  const id=mode==="story"?activeStory:activeMotif;
  if(id) history.replaceState(null,"",hashFor(mode,id));
}
function showComparison(){
  const rows=[...compareSet].map(x=>byId.get(x));
  el("comparison").innerHTML=rows.map(o=>{
    const s=work.get(o.story);
    return '<section><small><a href="'+hashFor("story",s.id)+'">'+esc(s.title)+'</a></small><h3><a href="'+hashFor("occurrence",o.slug)+'">'+esc(o.title)+'</a></h3>'+refs(o).map(relatedRef).join("")+publication(s)+commentary(s)+'</section>';
  }).join("");
  el("dialog").showModal();
}
async function init(){
  const response=await fetch("./catalog.json");
  if(!response.ok) throw Error("Catalogue unavailable");
  const data=await response.json();
  for (const s of data.stories) s.edition=readerEdition(s.edition);
  stories=data.stories.slice().sort((a,b)=>collator.compare(a.title.replace(/^The /i,""),b.title.replace(/^The /i,"")));
  work=new Map(stories.map(s=>[s.id,s]));
  for (const story of stories) {
    for (const variant of story.variants || []) {
      variantIds.set(variant.id,story.id);
      variantTitles.set(variant.title.toLowerCase(),story.id);
    }
  }
  occurrences=data.occurrences.slice().sort((a,b)=>stories.indexOf(work.get(a.story))-stories.indexOf(work.get(b.story))||a.sequence-b.sequence);
  byId=new Map(occurrences.map(o=>[o.slug,o]));
  for(const o of occurrences){
    const s=work.get(o.story);
    const extra=refs(o).flatMap(r=>[r.code,r.motif,r.degree,families[r.code[0]]]);
    words.set(o.slug,[s.title,...(s.variants || []).map(v=>v.title),s.edition,s.year,o.title,...extra].join(" ").toLowerCase());
    for(const r of refs(o)){if(!motifs.has(r.code))motifs.set(r.code,r);}
  }
  motifs=new Map([...motifs].sort((a,b)=>collator.compare(a[0],b[0])));
  el("storyTab").onclick=()=>selectMode("story");el("motifTab").onclick=()=>selectMode("motif");
  el("search").addEventListener("input",()=>render());
  el("view").addEventListener("change",e=>{
    const key=e.target.dataset.compare;if(!byId.has(key))return;
    if(e.target.checked)compareSet.add(key);else compareSet.delete(key);
    el("compare").disabled=compareSet.size<2;el("compare").textContent="Compare ("+compareSet.size+")";
  });
  document.addEventListener("click",event=>{
    if(event.target.id==="clear-search"){el("search").value="";render();el("search").focus();}
    const link=event.target.closest('a[href^="#"]');
    if(link) {
      retainFilter=link.classList.contains("side-link");
      if(el("dialog").open && el("dialog").contains(link)) el("dialog").close();
    }
    if(link&&link.hash===location.hash){event.preventDefault();follow(true);}
  });
  el("compare").onclick=showComparison;el("close").onclick=()=>el("dialog").close();
  window.addEventListener("hashchange",()=>follow(true));follow();
}
init().catch(()=>{el("view").innerHTML='<h2>The entries could not be loaded</h2><p><a href="">Reload the index</a> or <a href="catalog.json">open the catalogue data</a>.</p>';});
