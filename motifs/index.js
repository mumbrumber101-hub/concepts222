"use strict";

const {escape, textPart, titleHTML, publicationHTML, editionHTML, publicationYearLabel} = window.MotifBibliography;
const main = document.getElementById("main");
const collator = new Intl.Collator("en", {numeric:true, sensitivity:"base"});
const families = {
  A:"Mythological motifs", B:"Animals", C:"Tabu", D:"Magic", E:"The dead", F:"Marvels",
  G:"Ogres", H:"Tests", J:"The wise and the foolish", K:"Deceptions", L:"Reversal of fortune",
  M:"Ordaining the future", N:"Chance and fate", P:"Society", Q:"Rewards and punishments",
  R:"Captives and fugitives", S:"Unnatural cruelty", T:"Sex", U:"The nature of life",
  V:"Religion", W:"Traits of character", X:"Humor", Z:"Miscellaneous groups of motifs"
};
const featureCode = "E422.1.11.3";
const directorySize = 32;
const byId = new Map(), byAlias = new Map(), bySlug = new Map(), byStory = new Map(), byCode = new Map();
const titleIndex = new Map(), codeIndex = new Map(), searchWords = new Map();
let stories = [], motifs = [], lastHash = null;

function normalize(value) {
  return String(value ?? "").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase()
    .replace(/['’‘]/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim().replace(/\s+/g," ");
}
function normalizedCode(value) {
  return String(value).trim().replace(/[.,;!?]+$/,"").replace(/\s+/g,"").toLowerCase();
}
function external(value) {
  try {
    const parsed = new URL(value);
    return ["https:","http:"].includes(parsed.protocol) ? escape(parsed.href) : "";
  } catch { return ""; }
}
function route(kind, id) { return "#"+kind+(id?"/"+encodeURIComponent(id):""); }
function elements(o) { return [o,...(o.parallels||[])]; }
function number(n) { return n.toLocaleString("en-US"); }
function plural(n,one,many=one+"s") { return number(n)+" "+(n===1?one:many); }
function sortTitle(s) { return (s.sortTitle || s.title).replace(/^(?:A|An|The)\s+/i,""); }
function initial(s) { return /^[a-z]/i.test(sortTitle(s)) ? sortTitle(s)[0].toUpperCase() : "#"; }
function realNumber(n,fallback) { return Number.isSafeInteger(n)&&n>0 ? n : fallback; }
function format(state) {
  const p=new URLSearchParams();
  if(state.q)p.set("q",state.q);
  if(state.letter&&state.letter!=="All")p.set("letter",state.letter);
  if(state.limit>directorySize)p.set("show",state.limit);
  const q=p.toString();
  return "#"+state.kind+(q?"?"+q:"");
}
function readRoute(){
  const hash=location.hash.slice(1);
  const sep=hash.indexOf("?"), path=sep<0?hash:hash.slice(0,sep), params=new URLSearchParams(sep<0?"":hash.slice(sep+1));
  const [kind,encoded]=path.split("/");
  if(!kind||kind==="titles"||kind==="motifs")return {kind:kind||"titles",q:params.get("q")||"",letter:params.get("letter")||"All",limit:realNumber(Number(params.get("show")),directorySize)};
  try{return {kind,id:decodeURIComponent(encoded||"")}}catch{return {kind:"missing"}}
}
function indexData(data) {
  const assign=(key,s,alt)=>{if(key&&!titleIndex.has(key))titleIndex.set(key,{story:s,variant:alt});};
  for(const s of data.stories){
    byId.set(s.id,s); byStory.set(s.id,[]); assign(normalize(s.title),s,null);
    for(const v of s.variants||[]){byAlias.set(v.id,s.id);assign(normalize(v.title),s,v);}
  }
  for(const o of data.occurrences){
    byStory.get(o.story)?.push(o);bySlug.set(o.slug,o);
    for(const r of elements(o)){
      if(!byCode.has(r.code))byCode.set(r.code,{code:r.code,name:r.motif,items:new Map(),stories:new Set()});
      const m=byCode.get(r.code);
      if(!m.items.has(o.slug))m.items.set(o.slug,{o,r});
      m.stories.add(o.story);
      codeIndex.set(normalizedCode(r.code),m);
    }
    searchWords.set(o.slug,normalize(o.title+" "+elements(o).map(r=>[r.code,r.motif,r.degree,families[r.code[0]]].join(" ")).join(" ")));
  }
  for(const arr of byStory.values())arr.sort((a,b)=>a.sequence-b.sequence);
  stories=[...byId.values()].sort((a,b)=>(initial(a)==="#")-(initial(b)==="#")||collator.compare(sortTitle(a),sortTitle(b)));
  motifs=[...byCode.values()].sort((a,b)=>collator.compare(a.code,b.code));
}
function referenceLink(r) {
  return '<a href="'+route("motif",r.code)+'"><span class="code">'+escape(r.code)+'</span> &nbsp;'+escape(r.motif)+'</a>';
}
window.MotifReader={escape,titleHTML,publicationHTML,editionHTML,publicationYearLabel,refLink:referenceLink};
function linkToRecord(s) { return "coverage.html#review-"+encodeURIComponent(s.id); }
function checkLabel(s){return s.review?.partial?' <span class="thin">·</span> <strong class="partial">Partial reading</strong>':"";}
function storyCard(s,variant=null) {
  const count=byStory.get(s.id).length,year=publicationYearLabel(s);
  const scope=s.review?.partial && s.review.scopeNote?'<p class="othername">'+escape(s.review.scopeNote)+'</p>':"";
  const alternate=variant?'<p class="othername">Earlier title “'+textPart(variant.title)+'”</p>':"";
  return '<a class="tile" href="'+route("story",variant?.id||s.id)+'"><div><h3>'+titleHTML(s)+'</h3>'+alternate+
    '<div class="metadata">'+(year?year+'<span class="thin">·</span>':'')+plural(count,"occurrence")+checkLabel(s)+
    '</div>'+scope+'</div><span class="arrow" aria-hidden="true">→</span></a>';
}
function motifCard(m) {
  return '<a class="motifline" href="'+route("motif",m.code)+'"><span class="code">'+escape(m.code)+'</span><h3>'+escape(m.name)+
    '</h3><span class="metadata">'+plural(m.stories.size,"story","stories")+' · '+plural(m.items.size,"occurrence")+'</span></a>';
}
function directoryIntro(isTitle) {
  if(!isTitle)return '<header class="listinghead"><p class="kicker">R. A. Lafferty · Short fiction</p><h1>Index of motifs</h1>'+
    '<p class="lead">Follow a Baughman code across stories and compare the scenes filed under it.</p></header>';
  const m=byCode.get(featureCode);
  const feature=m?'<a class="feature" href="'+route("motif",m.code)+'"><span class="kicker">A motif across stories</span><h2>'+
    escape(m.name)+'</h2><div class="featurecode">'+escape(m.code)+'</div><div class="featurefoot"><span>Compare '+
    plural(m.stories.size,"story","stories")+'</span><span aria-hidden="true">→</span></div></a>':"";
  return '<header class="hero"><div><p class="kicker">R. A. Lafferty · Short fiction</p><h1>The <i>Motif</i> Index</h1>'+
    '<p class="lead">A catalogue of scenes in Lafferty’s fiction and their parallels in Ernest W. Baughman’s folktale index.</p></div>'+feature+'</header>';
}
function directory(state){
  const isTitle=state.kind==="titles",keys=isTitle?[..."ABCDEFGHIJKLMNOPQRSTUVWXYZ","#"]:Object.keys(families);
  if(state.letter!=="All"&&!keys.includes(state.letter))state.letter="All";
  const keysUsed=new Set(isTitle?[...stories.map(initial),...[...byId.values()].flatMap(s=>(s.variants||[]).map(initial))]:motifs.map(m=>m.code[0]));
  const buttons=["All",...keys].map(ch=>'<button type="button" data-letter="'+ch+'" aria-pressed="'+(ch===state.letter)+
    '" aria-label="'+escape(ch==="All"?"All "+(isTitle?"titles":"codes"):isTitle?ch:ch+" · "+families[ch])+'" '+
    (ch==="All"||keysUsed.has(ch)?"":"disabled")+'>'+ch+'</button>').join("");
  const label=isTitle?"Search titles, scenes or motif codes":"Search motif names, codes or titles";
  main.innerHTML=directoryIntro(isTitle)+'<section class="directory"><div class="toolshead"><div><h2>'+(isTitle?"Story titles":"Motif codes")+
    '</h2><p class="numbers">'+(isTitle?plural(stories.length,"title")+' · '+plural(bySlug.size,"occurrence"):plural(motifs.length,"code")+
    ' · '+plural(motifs.reduce((n,m)=>n+m.items.size,0),"motif assignment"))+'</p></div><form class="searchform" role="search"><div class="searchwrap">'+
    '<span class="glass" aria-hidden="true"></span><label for="search" class="sr">'+label+'</label>'+
    '<input type="search" id="search" placeholder="'+label+'" value="'+escape(state.q)+'" autocomplete="off" spellcheck="false">'+
    '<button class="lookup" type="submit" aria-label="Open exact match or show search results">Go</button></div></form></div>'+
    '<div class="letters" role="group" aria-label="'+(isTitle?'Initial letter':'Motif family')+'">'+buttons+
    '</div><p class="statusline" id="results" role="status"></p><div id="cards"></div></section>';
  const input=document.getElementById("search"),cards=document.getElementById("cards");
  let target=null;
  function updateAddress() {
    const hash=format(state);history.replaceState(history.state,"",hash);lastHash=hash;
  }
  function selectLetter(ch) {
    state.letter=ch;state.limit=directorySize;state.q="";input.value="";updateAddress();draw();
  }
  for(const b of main.querySelectorAll("[data-letter]"))b.onclick=()=>selectLetter(b.dataset.letter);
  input.oninput=()=>{state.q=input.value;state.limit=directorySize;if(state.q)state.letter="All";updateAddress();draw();};
  main.querySelector("form").onsubmit=e=>{e.preventDefault();if(target)navigate(target);else{const first=cards.querySelector("a");if(first)first.focus();}};
  function draw() {
    for(const b of main.querySelectorAll("[data-letter]"))b.setAttribute("aria-pressed",String(state.letter===b.dataset.letter));
    const q=normalize(state.q),words=q.split(" ").filter(Boolean);
    const titleHit=q?titleIndex.get(q):null, motifHit=state.q.trim()?codeIndex.get(normalizedCode(state.q)):null;
    const hit=titleHit||motifHit;
    target=titleHit?route("story",titleHit.variant?.id||titleHit.story.id):motifHit?route("motif",motifHit.code):null;
    const matches=txt=>words.every(w=>txt.includes(w));
    const titleMatches=stories.filter(s=>(state.letter==="All"||initial(s)===state.letter) &&
      matches(normalize([s.title,...(s.variants||[]).map(v=>v.title)].join(" "))) && titleHit?.story.id!==s.id);
    const motifMatches=motifs.filter(m=>(state.letter==="All"||m.code[0]===state.letter) &&
      (matches(normalize([m.code,m.name,families[m.code[0]]].join(" ")))||q&&normalizedCode(m.code).startsWith(normalizedCode(state.q))) && motifHit?.code!==m.code);
    const group=isTitle?titleMatches:motifMatches, slice=group.slice(0,state.limit);
    const fragments=[];
    if(hit)fragments.push('<section class="exact"><h3>Exact '+(titleHit?"title":"code")+' match</h3>'+
      (titleHit?storyCard(titleHit.story,titleHit.variant):motifCard(motifHit))+'</section>');
    if(hit&&group.length)fragments.push('<p class="reflect scope">Other '+(isTitle?"title":"motif")+' matches</p>');
    if(isTitle){
      let current;
      for(const s of slice){
        const ch=initial(s);
        if(ch!==current){
          if(current)fragments.push("</div></section>");
          fragments.push('<section class="shelf" aria-label="'+ch+'"><h3 class="initial" aria-hidden="true">'+ch+'</h3><div class="tiles">');current=ch;
        }
        fragments.push(storyCard(s));
      }
      if(current)fragments.push("</div></section>");
      if(!q)for(const s of stories)for(const v of s.variants||[]){
        const ch=initial(v);
        if(state.letter===ch||state.letter==="All"&&slice.some(item=>initial(item)===ch))fragments.push('<p class="relatedtitle">Earlier title <a href="'+route("story",v.id)+'">“'+textPart(v.title)+'” → '+titleHTML(s)+'</a></p>');
      }
    } else if(slice.length)fragments.push('<div class="motifcards">'+slice.map(motifCard).join("")+'</div>');
    if(slice.length<group.length)fragments.push('<button class="showmore '+(isTitle?'load':'')+'" id="more">Show '+
      Math.min(directorySize,group.length-slice.length)+' more '+(isTitle?"titles":"motifs")+'</button>');
    let extra=0;
    if(q){
      if(isTitle&&motifMatches.length){const related=motifMatches.slice(0,6);extra+=related.length;
        fragments.push('<section class="extra-results"><h3>Matching motif codes</h3><ul>'+related.map(m=>'<li><a href="'+route("motif",m.code)+'"><span class="code">'+
          escape(m.code)+'</span> · '+escape(m.name)+'</a></li>').join("")+'</ul></section>');}
      else if(!isTitle&&titleMatches.length){extra+=Math.min(6,titleMatches.length);fragments.push('<section class="extra-results"><h3>Matching titles</h3><ul>'+
        titleMatches.slice(0,6).map(s=>'<li><a href="'+route("story",s.id)+'">'+titleHTML(s)+'</a></li>').join("")+'</ul></section>');}
      const occurrences=[...bySlug.values()].filter(o=>matches(searchWords.get(o.slug)));
      if(occurrences.length){extra+=occurrences.length;
        fragments.push('<section class="extra-results"><h3>Matching occurrences · '+number(occurrences.length)+'</h3><ul>'+
          occurrences.slice(0,state.limit).map(o=>'<li><a href="'+route("occurrence",o.slug)+'">'+escape(o.title)+'</a><small>'+titleHTML(byId.get(o.story))+'</small></li>').join("")+
          '</ul>'+(occurrences.length>state.limit?'<button class="showmore" id="moreOccurrences">Show more occurrences</button>':'')+'</section>');}
    }
    if(!hit&&!group.length&&!extra)fragments.push('<p class="empty">No matching entries. <button type="button" id="resetSearch">Clear search</button></p>');
    cards.innerHTML=fragments.join("");
    document.getElementById("results").textContent=q?(hit?"Exact match for “"+state.q+"”.":group.length||extra?"Search results for “"+state.q+"”.":"No matching titles, motifs or occurrences.") :
      state.letter!=="All"?(isTitle?state.letter:state.letter+" · "+families[state.letter])+' · '+plural(group.length,isTitle?"title":"code"):"";
    for(const id of ["more","moreOccurrences"]){const button=document.getElementById(id);if(button)button.onclick=()=>{
      const prior=state.limit;state.limit+=directorySize;updateAddress();draw();
      const selector=id==="moreOccurrences"?".extra-results li a[href^='#occurrence/']":isTitle?".shelf .tile":".motifcards .motifline";
      cards.querySelectorAll(selector)[prior]?.focus();
    };}
    const reset=document.getElementById("resetSearch");if(reset)reset.onclick=()=>{selectLetter("All");input.focus();};
  }
  draw();
}
function controls(o) {
  const sceneNumbers=[...new Set([...(Array.isArray(o.sceneNumbers)?o.sceneNumbers:[]),o.sceneNumber])]
    .filter(n=>Number.isInteger(n)&&n>0).sort((a,b)=>a-b);
  const reading=sceneNumbers.length ? sceneNumbers.map(n=>'<a href="coverage.html#scene-'+encodeURIComponent(o.story)+'-'+n+'">Reading scene '+n+'</a>').join(" ") :
    '<a href="'+linkToRecord(byId.get(o.story))+'">Reading record</a>';
  return '<div class="actions"><a href="'+route("occurrence",o.slug)+'">Permalink</a>'+reading+window.MotifTools.controls(o.slug)+'</div>';
}
function listedRef(r,i,all) {
  const kind=all.length>1?'<span class="kind">'+(i?"Related motif":"Primary motif")+'</span>':"";
  return '<div class="ref">'+kind+referenceLink(r)+'<span class="degree">'+escape(r.degree)+'</span></div>';
}
function backLink(kind) {
  const previous=history.state?.directories?.[kind];
  const text=kind==="titles"?"Story titles":"Motif codes";
  return '<a class="back" data-return="'+kind+'" href="'+escape(previous?.hash||"#"+kind)+'">← '+text+'</a>';
}
function storyView(s,slug,variant) {
  const occurrences=byStory.get(s.id),review=s.review||{},year=publicationYearLabel(s);
  const source=external(s.source),commentary=external(s.commentary);
  const first=publicationHTML(s),edition=editionHTML(s);
  const sources=(first?'<p class="citation"><span class="mini source-label">Publication</span>'+first+'</p>':"")+
    (edition?'<p class="citation">'+(first?'<span class="mini source-label">Edition note</span>':'')+edition+'</p>':"")+
    (source?'<a class="textlink" href="'+source+'">Source for this edition ↗</a>':"")+
    (commentary?'<a class="textlink" href="'+commentary+'">Story commentary ↗</a>':"");
  const alt=(s.variants||[]).map(v=>"“"+textPart(v.title)+"”").join(", ");
  const tagged=slug?occurrences.find(o=>o.slug===slug):null;
  let limit=Math.max(4,tagged?occurrences.indexOf(tagged)+1:0,realNumber(history.state?.expanded,4));
  main.innerHTML='<header class="detailhead">'+backLink("titles")+'<p class="kicker">'+
    escape(s.workType&&s.workType!=="story"&&s.workType!=="shortStory"?String(s.workType).replace(/([a-z])([A-Z])/g,"$1 $2").replace(/[_-]/g," "):"Short fiction")+
    '</p><h1>'+titleHTML(s)+'</h1><p class="detailmeta">'+(year?year+'<span class="thin">/</span>':'')+
    plural(occurrences.length,"motif occurrence")+(Number.isInteger(review.scenes)?'<span class="thin">/</span>'+
    '<a href="'+linkToRecord(s)+'">'+plural(review.scenes,"scene")+' reviewed</a>':'')+
    (review.partial?' · <strong class="partial">Partial reading</strong>':'')+'</p>'+
    (alt?'<p class="aliasnote">Earlier title '+alt+'.</p>':'')+
    (review.partial&&review.scopeNote?'<p class="partialnote">'+escape(review.scopeNote)+'</p>':'')+
    '</header><div class="detailgrid"><section><h2 class="secttitle">Motif occurrences</h2><div id="occurrences"></div></section>'+
    '<aside><div class="sidebox"><h2>Sources and reading</h2>'+sources+'<a class="textlink record-link" href="'+
    linkToRecord(s)+'">Reading record →</a></div></aside></div>';
  const container=document.getElementById("occurrences");
  function display(){
    container.innerHTML=occurrences.slice(0,limit).map(o=>{
      const gloss=o.publicGloss||o.gloss||"";
      return '<article class="occ'+(o.slug===slug?' match':'')+'" id="o-'+escape(o.slug)+'"><h3 class="occhead" tabindex="-1">'+
        escape(o.title)+'</h3><div class="refs">'+elements(o).map(listedRef).join("")+'</div>'+
        (gloss?'<p class="gloss">'+escape(gloss)+'</p>':'')+controls(o)+'</article>';
    }).join("")+(limit<occurrences.length?'<button class="showmore" id="expand">Show '+plural(occurrences.length-limit,"more occurrence")+'</button>':"");
    const expand=document.getElementById("expand");
    if(expand)expand.onclick=()=>{
      const next=occurrences[limit];limit=occurrences.length;
      history.replaceState({...history.state,expanded:limit},"");display();
      document.getElementById("o-"+next.slug).querySelector("h3").focus();
    };
  }
  display();
}
function motifView(m){
  const found=stories.filter(s=>m.stories.has(s.id));
  let limit=realNumber(history.state?.expanded,10);
  main.innerHTML='<header class="detailhead">'+backLink("motifs")+'<p class="kicker">Baughman motif · '+escape(families[m.code[0]]||"")+
    '</p><h1>'+escape(m.name)+'</h1><p class="detailmeta"><span class="code">'+escape(m.code)+'</span><span class="thin">/</span>'+
    plural(found.length,"story","stories")+'<span class="thin">/</span>'+plural(m.items.size,"occurrence")+
    '</p></header><section class="directory"><h2 class="secttitle">Across the stories</h2><div id="matches"></div></section>';
  const container=document.getElementById("matches");
  function display(){
    const cards=found.slice(0,limit).map(s=>{
      const pairs=byStory.get(s.id).flatMap(o=>m.items.has(o.slug)?[m.items.get(o.slug)]:[]);
      return '<article class="compare"><div class="metadata">'+(publicationYearLabel(s)||"Short fiction")+checkLabel(s)+'</div><h3><a href="'+route("story",s.id)+'">'+titleHTML(s)+'</a></h3>'+
        pairs.map(({o,r})=>'<div class="compareinc"><a href="'+route("occurrence",o.slug)+'">'+escape(o.title)+'</a><span class="degree">'+
          escape(r.degree)+(o.code!==r.code?' · Related motif':'')+'</span><div class="actions">'+window.MotifTools.controls(o.slug)+'</div></div>').join("")+'</article>';
    });
    container.innerHTML='<div class="compareGroups">'+cards.join("")+'</div>'+(limit<found.length?'<button id="moreStories" class="showmore">Show more stories</button>':"");
    const more=document.getElementById("moreStories");
    if(more)more.onclick=()=>{const old=limit;limit+=10;history.replaceState({...history.state,expanded:limit},"");display();container.querySelectorAll(".compare h3 a")[old]?.focus();};
  }
  display();
}
function storePosition(focus=document.activeElement) {
  const selector=focus?.id?"#"+CSS.escape(focus.id):focus?.matches("a[href]")?'a[href="'+CSS.escape(focus.getAttribute("href"))+'"]':null;
  const state={...history.state,position:{y:window.scrollY,selector}};
  history.replaceState(state,"");return state.position;
}
function navigate(hash,returnKind) {
  const from=readRoute(),position=storePosition(),directories={...history.state?.directories};
  if(["titles","motifs"].includes(from.kind))directories[from.kind]={hash:location.hash||"#titles",...position};
  const back=returnKind?directories[returnKind]:null;
  if(hash===location.hash){renderPage({restore:back});return;}
  history.pushState({directories,...(back?{position:back}:{})},"",hash);
  renderPage({restore:back});
}
function renderPage({restore,initialPage=false}={}) {
  const r=readRoute();lastHash=location.hash;
  document.getElementById("titleNav").setAttribute("aria-current",["titles","story","occurrence"].includes(r.kind)?"page":"false");
  document.getElementById("motifNav").setAttribute("aria-current",["motifs","motif"].includes(r.kind)?"page":"false");
  const o=r.kind==="occurrence"?bySlug.get(r.id):null;
  const story=r.kind==="story"?byId.get(byAlias.get(r.id)||r.id):null;
  if(r.kind==="titles"||r.kind==="motifs")directory(r);
  else if(story)storyView(story,null,byAlias.has(r.id));
  else if(o)storyView(byId.get(o.story),o.slug,false);
  else if(r.kind==="motif"&&codeIndex.has(normalizedCode(r.id)))motifView(codeIndex.get(normalizedCode(r.id)));
  else main.innerHTML='<section class="detailhead"><h1>Entry unavailable</h1><p><a class="textlink" href="#titles">Browse story titles</a> or <a class="textlink" href="#motifs">browse motif codes</a>.</p></section>';
  const heading=main.querySelector("h1");heading.tabIndex=-1;
  document.title=heading.textContent+" · Arrive at Easterwine";
  if(document.getElementById("dialog").open)return;
  requestAnimationFrame(()=>{
    if(restore){
      let focus=null;
      try{focus=restore.selector?document.querySelector(restore.selector):null;}catch{}
      (focus||heading).focus({preventScroll:true});window.scrollTo(0,restore.y||0);
    }else if(o){
      const scene=document.getElementById("o-"+o.slug);
      scene.querySelector("h3").focus({preventScroll:true});scene.scrollIntoView({block:"start"});
    }else{
      if(!initialPage||r.kind!=="titles")heading.focus({preventScroll:true});
      window.scrollTo(0,0);
    }
  });
}
async function init(){
  const response=await fetch("catalog.json",{cache:"no-cache"});
  if(!response.ok)throw Error("Could not load catalogue.");
  const data=await response.json();
  indexData(data);
  window.MotifTools.init({stories:data.stories,occurrences:data.occurrences,button:document.getElementById("compare"),dialog:document.getElementById("dialog")});
  history.scrollRestoration="manual";
  document.addEventListener("click",event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
    const link=event.target.closest("a");
    if(!link)return;
    const href=link.getAttribute("href")||"";
    if(href==="#main"){event.preventDefault();main.focus();return;}
    if(!/^#(?:titles|motifs|story\/|motif\/|occurrence\/)/.test(href))return;
    if(document.getElementById("dialog").contains(link))return;
    event.preventDefault();navigate(href,link.dataset.return);
  });
  window.addEventListener("popstate",()=>{if(lastHash!==location.hash)renderPage({restore:history.state?.position});});
  window.addEventListener("hashchange",()=>{if(lastHash!==location.hash)renderPage({restore:history.state?.position});});
  window.addEventListener("pagehide",()=>storePosition());
  renderPage({initialPage:true,restore:history.state?.position});
}
init().catch(()=>{
  const p=document.getElementById("loading");
  if(p)p.innerHTML='The interactive catalogue could not be loaded. <a href="https://www.arriveateasterwine.com/works">Browse the Works list</a> or <a href="catalog.json">open the catalogue data</a>.';
});
