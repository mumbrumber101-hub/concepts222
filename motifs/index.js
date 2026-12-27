"use strict";

const {escape, titleHTML, publicationHTML, editionHTML, publicationYearLabel} = window.MotifBibliography;
const main = document.getElementById("main");
const indexHeading = main.querySelector(".listinghead").innerHTML;
const collator = new Intl.Collator("en", {numeric:true, sensitivity:"base"});
const families = {
  A:"Mythological motifs", B:"Animals", C:"Tabu", D:"Magic", E:"The dead", F:"Marvels",
  G:"Ogres", H:"Tests", J:"The wise and the foolish", K:"Deceptions", L:"Reversal of fortune",
  M:"Ordaining the future", N:"Chance and fate", P:"Society", Q:"Rewards and punishments",
  R:"Captives and fugitives", S:"Unnatural cruelty", T:"Sex", U:"The nature of life",
  V:"Religion", W:"Traits of character", X:"Humor", Z:"Miscellaneous groups of motifs"
};
function familyLabel(letter) {
  return letter === "K" ? "Deception" : families[letter];
}
const familyQueries=new Map();
for(const [letter,name] of Object.entries(families)){
  for(const label of [letter,name,familyLabel(letter)])familyQueries.set(normalize(label),letter);
}
const featureCode = "E422.1.11.3";
const featurePair = ["old-halloweens-on-the-guna-slopes-06", "the-rooky-dukes-writing-hand"];
const phoneDirectory = window.matchMedia("(max-width:700px)");
const directorySize = 32;
const relatedPageSize = 6;
const byId = new Map(), byAlias = new Map(), bySlug = new Map(), byStory = new Map(), byCode = new Map();
const titleIndex = new Map(), namesByStory = new Map(), codeIndex = new Map(), searchWords = new Map();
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
  if(state.recurring)p.set("recurring","1");
  if(state.limit>directorySize)p.set("show",state.limit);
  const q=p.toString();
  return "#"+state.kind+(q?"?"+q:"");
}
function readRoute(){
  const hash=location.hash.slice(1);
  const sep=hash.indexOf("?"), path=sep<0?hash:hash.slice(0,sep), params=new URLSearchParams(sep<0?"":hash.slice(sep+1));
  const [kind,encoded]=path.split("/");
  if(!kind||kind==="titles"||kind==="motifs")return {
    kind:kind||"motifs",q:params.get("q")||"",letter:params.get("letter")||"All",
    recurring:kind!=="titles" && params.get("recurring")==="1",limit:realNumber(Number(params.get("show")),directorySize)
  };
  try{return {kind,id:decodeURIComponent(encoded||""),byYear:params.get("sort")==="year"}}catch{return {kind:"missing"}}
}
function indexData(data) {
  for(const s of data.stories){
    byId.set(s.id,s);
    byStory.set(s.id,[]);
    const forms = [
      {title:s.title},
      ...(s.variants||[]).map(v => ({...v,type:"working"})),
      ...(s.publicationVariants||[])
    ].map(form => ({...form,key:normalize(form.title)}));
    namesByStory.set(s.id,forms);
    for(const form of forms){
      if(form.type==="working")byAlias.set(form.id,s.id);
      if(!form.key)continue;
      if(!titleIndex.has(form.key))titleIndex.set(form.key,new Map());
      const works=titleIndex.get(form.key);
      if(!works.has(s.id))works.set(s.id,{story:s,forms:[]});
      works.get(s.id).forms.push(form);
    }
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
    const references = elements(o).map(r => [r.code, r.motif, r.degree, families[r.code[0]]].join(" "));
    const glosses = (o.assignmentGlosses || []).map(g => g.text);
    searchWords.set(o.slug, normalize([o.title, ...references, o.publicGloss, ...glosses].join(" ")));
  }
  for(const arr of byStory.values())arr.sort((a,b)=>a.sequence-b.sequence);
  stories=[...byId.values()].sort((a,b)=>(initial(a)==="#")-(initial(b)==="#")||collator.compare(sortTitle(a),sortTitle(b)));
  motifs=[...byCode.values()].sort((a,b)=>collator.compare(a.code,b.code));
}
function referenceLink(r) {
  return '<a href="'+route("motif",r.code)+'"><span class="code">'+escape(r.code)+'</span> &nbsp;'+escape(r.motif)+'</a>';
}
window.MotifReader={escape,titleHTML,publicationHTML,editionHTML,publicationYearLabel,refLink:referenceLink, relatedSceneLinks, readingLinks};
function linkToRecord(s) { return "coverage.html#review-"+encodeURIComponent(s.id); }
function checkLabel(s){return s.review?.partial?' <span class="thin">·</span> <strong class="partial">Partial reading</strong>':"";}
function formRoute(s,form) {
  return route("story",form?.type==="working"?form.id:s.id);
}
function formLabel(form) {
  if(form.type==="working")return "Working title";
  return form.type==="translation"?"Translated as":"Published as";
}
function alternateTitle(s,form) {
  return titleHTML({title:form.title,workType:s.workType});
}
function storyCard(s,form=null) {
  const count=byStory.get(s.id).length,year=publicationYearLabel(s);
  const scope=s.review?.partial && s.review.scopeNote?'<p class="othername">'+escape(s.review.scopeNote)+'</p>':"";
  const alternate=form?.type?'<p class="othername">'+formLabel(form)+' '+alternateTitle(s,form)+'</p>':"";
  return '<a class="tile" href="'+formRoute(s,form)+'"><div><h3>'+titleHTML(s)+'</h3>'+alternate+
    '<div class="metadata">'+(year?year+'<span class="thin">·</span>':'')+plural(count,"occurrence")+checkLabel(s)+
    '</div>'+scope+'</div><span class="arrow" aria-hidden="true">→</span></a>';
}
function motifAddress(m,byYear) {
  return route("motif",m.code)+(byYear?"?sort=year":"");
}
function orderControl(m,byYear) {
  if(m.stories.size<2)return "";
  return '<label class="reading-order">Sort by <select data-order="'+escape(m.code)+'" aria-label="Sort by title or publication year for '+escape(m.code)+'">'+
    '<option value="title">Title</option><option value="year"'+(byYear?' selected':'')+'>Publication year</option></select></label>';
}
function motifDisclosure(m) {
  const code=escape(m.code);
  const byYear=history.state?.yearCodes?.includes(m.code);
  return '<details class="family-readings" data-code="'+code+'"><summary class="code-heading" id="family-code-'+code+'">'+
    '<h2><span class="code">'+code+'</span> <span class="code-name">'+escape(m.name)+'</span></h2></summary>'+
    '<div class="reading-meta"><span class="metadata">'+motifCounts(m)+'</span> '+
    '<a class="code-permalink" href="'+motifAddress(m,byYear)+'" aria-label="Open code page for '+code+'">Open code page</a>'+
    orderControl(m,byYear)+'</div></details>';
}
function loadMotifReadings(disclosure) {
  if(disclosure.open && !disclosure.querySelector(".compareGroups")){
    const byYear=disclosure.querySelector("select[data-order]")?.value==="year";
    disclosure.insertAdjacentHTML("beforeend",motifStoryRows(byCode.get(disclosure.dataset.code),byYear));
  }
}
function openMotifs(container) {
  return Array.from(container.querySelectorAll("details.family-readings[open]"),row=>row.dataset.code);
}
function motifCounts(m) {
  return plural(m.items.size,"reading")+' · '+plural(m.stories.size,"work");
}
function directoryIntro(isTitle) {
  if(!isTitle)return '<header class="listinghead">'+indexHeading+'</header>';
  const m=byCode.get(featureCode);
  const feature=m&&featurePair.every(id=>m.items.has(id))?'<div class="exhibit"><a class="feature feature-link" data-feature-comparison href="?compare='+
    featurePair.join(",")+'"><span class="kicker">A motif across stories</span><h2>'+
    escape(m.name)+'</h2><div class="featurefoot"><span>Compare 2 stories</span><span aria-hidden="true">→</span></div></a>'+
    '<a class="feature-listing" href="'+route("motif",m.code)+'">View motif '+escape(m.code)+'</a></div>':"";
  return '<header class="hero">'+indexHeading+feature+'</header>';
}
function positionTitleFeature(feature) {
  if (!feature) return;
  const focusedLink=feature.contains(document.activeElement) ? document.activeElement : null;
  if (phoneDirectory.matches) {
    const cards=document.getElementById("cards");
    const tiles=cards.querySelectorAll(".shelf .tile");
    const browsing=!document.getElementById("search").value.trim();
    const anchor=browsing && tiles.length ? tiles[Math.min(3,tiles.length)-1] : cards;
    if (anchor.nextElementSibling !== feature) anchor.after(feature);
  } else {
    const hero=main.querySelector(".hero");
    if (feature.parentElement !== hero) hero.append(feature);
  }
  if (focusedLink && focusedLink !== document.activeElement) focusedLink.focus({preventScroll:true});
}
function directory(state,restoredCodes=[]){
  const isTitle=state.kind==="titles",keys=isTitle?[..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"]:Object.keys(families);
  const keysUsed=new Set(isTitle?[...stories.map(initial),...[...byId.values()].flatMap(s=>(s.variants||[]).map(initial))]:motifs.map(m=>m.code[0]));
  if(isTitle && keysUsed.has("#"))keys.push("#");
  // Old numeric-shelf bookmarks pointed to “The 99th Cubicle” alone.
  if(isTitle && state.letter==="#" && !keysUsed.has("#"))state.letter="N";
  if(state.letter!=="All"&&!keys.includes(state.letter))state.letter="All";
  const buttons=["All",...keys].map(ch=>{
    const label=isTitle||ch==="All"?ch:'<span class="code">'+ch+'</span> '+escape(familyLabel(ch));
    const allLabel=ch==="All"?' aria-label="All '+(isTitle?"titles":"codes")+'"':"";
    return '<button type="button" data-letter="'+ch+'" aria-pressed="'+(ch===state.letter)+'"'+allLabel+
      (ch==="All"||keysUsed.has(ch)?"":" disabled")+'>'+label+'</button>';
  }).join("");
  const label=isTitle?"Search titles, scenes or motif codes":"Search motif names, codes or titles";
  main.innerHTML=directoryIntro(isTitle)+'<section class="directory"><div class="toolshead"><div class="directory-options">'+
    (isTitle?'<h2>Story titles</h2>':'<h2 class="sr">Motif entries</h2><p class="numbers" aria-live="polite"></p>'+
      '<label class="recurring-option" title="Motifs found in at least two works"><input type="checkbox" id="recurring"'+
      (state.recurring?' checked':'')+'> Recurring motifs only<span class="sr"> (in two or more works)</span></label>')+
    '</div><form class="searchform" role="search"><div class="searchwrap">'+
    '<span class="glass" aria-hidden="true"></span><label for="search" class="sr">'+label+'</label>'+
    '<input type="search" id="search" placeholder="'+(isTitle?'Title, scene, or motif code':'Motif, code, or title')+'" value="'+escape(state.q)+'" autocomplete="off" spellcheck="false">'+
    '<button class="lookup" type="submit" aria-label="Open exact match or show search results">Go</button></div></form></div>'+
    '<button type="button" class="letter-toggle" aria-controls="directory-letters" aria-expanded="'+Boolean(history.state?.lettersOpen)+'"></button>'+
    '<div class="letters'+(isTitle?'':' motif-families')+'" id="directory-letters" role="group" aria-label="'+(isTitle?'Initial letter':'Motif family')+'">'+buttons+
    '</div><p class="statusline" id="results" role="status"></p><div id="cards"></div></section>';
  const input=document.getElementById("search"),cards=document.getElementById("cards");
  cards.addEventListener("toggle",event=>{
    if(event.target.matches("details.family-readings"))loadMotifReadings(event.target);
  },true);
  const feature=main.querySelector(".exhibit");
  const letterToggle=main.querySelector(".letter-toggle");
  let activeLetter=state.letter;
  function updateToggleLabel(){
    if(isTitle){
      letterToggle.textContent="Browse A–Z"+(state.letter==="All"?"":" · "+state.letter);
      return;
    }
    const showFamily=activeLetter!=="All" && letterToggle.getAttribute("aria-expanded")==="false";
    letterToggle.textContent=showFamily?activeLetter+" · "+familyLabel(activeLetter):"Browse motif families";
  }
  function expandLetters(open){
    letterToggle.setAttribute("aria-expanded",String(open));
    updateToggleLabel();
    history.replaceState({...history.state,lettersOpen:open},"");
  }
  letterToggle.onclick=()=>expandLetters(letterToggle.getAttribute("aria-expanded")!=="true");
  let target=null;
  function updateAddress() {
    const hash=format(state);history.replaceState(history.state,"",hash);lastHash=hash;
  }
  function selectLetter(ch) {
    state.letter=ch;state.limit=directorySize;state.q="";input.value="";updateAddress();draw();
  }
  const recurring=document.getElementById("recurring");
  if(recurring)recurring.onchange=()=>{
    state.recurring=recurring.checked;state.limit=directorySize;
    updateAddress();draw(openMotifs(cards));
  };
  for(const b of main.querySelectorAll("[data-letter]"))b.onclick=()=>{
    selectLetter(b.dataset.letter);
    if(letterToggle.offsetWidth){expandLetters(false);letterToggle.focus({preventScroll:true});}
  };
  input.oninput=()=>{state.q=input.value;state.limit=directorySize;if(state.q)state.letter="All";updateAddress();draw();};
  main.querySelector("form").onsubmit=e=>{
    e.preventDefault();
    if(target)navigate(cards.querySelector(".exact .code-permalink")?.getAttribute("href")||target);
    else cards.querySelector("summary, a, button")?.focus();
  };
  function draw(expandedCodes=[]) {
    const query=normalize(state.q);
    const matchedFamily=!isTitle&&!titleIndex.has(query) && familyQueries.get(normalize(state.q.replace(/&/g," and ")));
    activeLetter=matchedFamily||state.letter;
    const q=matchedFamily?"":query,words=q.split(" ").filter(Boolean);
    const available=state.recurring?motifs.filter(m=>m.stories.size>=2):motifs;
    updateToggleLabel();
    if(!isTitle){
      const all=activeLetter==="All";
      const entries=all?available:available.filter(m=>m.code[0]===activeLetter);
      document.title=(all?main.querySelector("h1").textContent:familyLabel(activeLetter))+" · Arrive at Easterwine";
      if(!q)main.querySelector(".numbers").textContent=all ? plural(entries.length,"code") : familySummary(entries);
    }
    for(const b of main.querySelectorAll("[data-letter]"))b.setAttribute("aria-pressed",String(activeLetter===b.dataset.letter));
    const exactWorks=titleIndex.get(q);
    const spelling=state.q.trim().toLowerCase();
    const titleHits=exactWorks&&!state.recurring?[...exactWorks.values()].map(({story,forms})=>({
      story, form:forms.find(v=>v.title.toLowerCase()===spelling)||forms[0]
    })):[];
    const codeKey=normalizedCode(state.q);
    const codeQuery=/^[a-z]\d[.\d]*\*?(?:\([a-z]*\)?)?$/.test(codeKey);
    const exactCode=codeIndex.get(codeKey);
    const motifHit=state.recurring && exactCode?.stories.size<2?null:exactCode;
    const hitCount=titleHits.length+(motifHit?1:0);
    target=matchedFamily?format({kind:"motifs",letter:matchedFamily,recurring:state.recurring}):
      hitCount!==1?null:motifHit?route("motif",motifHit.code):formRoute(titleHits[0].story,titleHits[0].form);
    const matches=txt=>words.every(w=>txt.includes(w));
    const matchedForms=new Map();
    const titleMatches=stories.filter(s=>{
      if(codeQuery || exactWorks?.has(s.id) || (state.letter!=="All" && initial(s)!==state.letter))return false;
      const form=namesByStory.get(s.id).find(v=>matches(v.key));
      if(form)matchedForms.set(s.id,form);
      return Boolean(form);
    });
    // In the filtered view a title search returns that work's recurring codes.
    const workIds=state.recurring && q ? new Set(exactWorks?exactWorks.keys():titleMatches.map(s=>s.id)) : null;
    // Dotted codes are identifiers. Matching their parts as separate words
    // also finds unrelated codes containing the same digits in another order.
    const codeMatches=code=>normalizedCode(code).startsWith(codeKey);
    const motifMatches=available.filter(m=>{
      if((activeLetter!=="All" && m.code[0]!==activeLetter)||motifHit?.code===m.code)return false;
      if(codeQuery)return codeMatches(m.code);
      const inWork=workIds?.size && [...m.stories].some(id=>workIds.has(id));
      if(state.recurring && exactWorks)return inWork;
      return inWork || matches(normalize([m.code,m.name,families[m.code[0]]].join(" ")));
    });
    const occurrences=q&&!state.recurring ? [...bySlug.values()].filter(o=>codeQuery ?
      elements(o).some(ref=>codeMatches(ref.code)) : matches(searchWords.get(o.slug))) : [];
    const storyCount=titleHits.length+(state.recurring?0:titleMatches.length);
    const codeCount=motifMatches.length+Number(Boolean(motifHit));
    const countText=titleHits.length?plural(titleHits.length,"matching story","matching stories"):
      codeCount?plural(codeCount,"code"):storyCount?plural(storyCount,"matching story","matching stories"):
      occurrences.length?plural(occurrences.length,"matching occurrence"):state.recurring?"0 recurring codes":"No matches";
    if(!isTitle && q)main.querySelector(".numbers").textContent=countText;
    const group=isTitle?titleMatches:motifMatches;
    const slice=activeLetter==="All"?group.slice(0,state.limit):group;
    const fragments=[];
    if(hitCount){
      const heading=hitCount>1?"Choose an exact match":motifHit?"Exact code match":"Exact title match";
      fragments.push('<section class="exact"><h3>'+heading+'</h3>'+
        titleHits.map(({story,form})=>storyCard(story,form)).join("")+(motifHit?motifDisclosure(motifHit):"")+'</section>');
    }
    if(hitCount&&group.length)fragments.push('<p class="reflect scope">Other '+(isTitle?"title":"motif")+' matches</p>');
    if(isTitle){
      let current;
      for(const s of slice){
        const ch=initial(s);
        if(ch!==current){
          if(current)fragments.push("</div></section>");
          fragments.push('<section class="shelf" aria-label="'+ch+'"><h3 class="initial" aria-hidden="true">'+ch+'</h3><div class="tiles">');current=ch;
        }
        fragments.push(storyCard(s,matchedForms.get(s.id)));
      }
      if(current)fragments.push("</div></section>");
      if(!q)for(const s of stories)for(const v of s.variants||[]){
        const ch=initial(v);
        if(state.letter===ch||state.letter==="All"&&slice.some(item=>initial(item)===ch))fragments.push('<p class="relatedtitle">Working title <a href="'+route("story",v.id)+'">'+alternateTitle(s,v)+' → '+titleHTML(s)+'</a></p>');
      }
    } else if(slice.length){
      fragments.push('<div class="motif-list">'+slice.map(motifDisclosure).join("")+'</div>');
    }
    if(slice.length<group.length)fragments.push('<button class="showmore '+(isTitle?'load':'')+'" id="more">Show '+
      Math.min(directorySize,group.length-slice.length)+' more '+(isTitle?"titles":"motifs")+'</button>');
    if(q&&!state.recurring){
      const seeAll=(count,kind,label)=>count>6?'<p><a href="'+escape(format({kind,q:state.q}))+'">See all '+number(count)+' matching '+label+'</a></p>':"";
      if(isTitle&&motifMatches.length){
        fragments.push('<section class="extra-results"><h3>Matching motif codes</h3><ul>'+motifMatches.slice(0,6).map(m=>'<li><a href="'+route("motif",m.code)+'"><span class="code">'+
          escape(m.code)+'</span> · '+escape(m.name)+'</a></li>').join("")+'</ul>'+seeAll(codeCount,"motifs","codes")+'</section>');}
      else if(!isTitle&&titleMatches.length){fragments.push('<section class="extra-results"><h3>Matching titles</h3><ul>'+
        titleMatches.slice(0,6).map(s=>{
          const form=matchedForms.get(s.id);
          const detail=form.type?'<small>'+formLabel(form)+' '+alternateTitle(s,form)+'</small>':"";
          return '<li><a href="'+formRoute(s,form)+'">'+titleHTML(s)+'</a>'+detail+'</li>';
        }).join("")+'</ul>'+seeAll(storyCount,"titles","stories")+'</section>');}
      if(occurrences.length){
        fragments.push('<section class="extra-results"><h3>Matching occurrences · '+number(occurrences.length)+'</h3><ul>'+
          occurrences.slice(0,state.limit).map(o=>'<li><a href="'+route("occurrence",o.slug)+'">'+escape(o.title)+'</a><small>'+titleHTML(byId.get(o.story))+'</small></li>').join("")+
          '</ul>'+(occurrences.length>state.limit?'<button class="showmore" id="moreOccurrences">Show more occurrences</button>':'')+'</section>');}
    }
    const empty=!storyCount&&!codeCount&&!occurrences.length;
    if(empty){
      if(state.recurring)fragments.push('<p class="empty">'+(exactCode?escape(exactCode.code)+' occurs in only one work.':'No recurring motifs found.')+
        ' <button type="button" id="removeFilter">Include all motifs</button></p>');
      else fragments.push('<p class="empty">No matching entries. <button type="button" id="resetSearch">Clear search</button></p>');
    }
    cards.innerHTML=fragments.join("");
    for(const code of expandedCodes){
      const heading=document.getElementById("family-code-"+code);
      if(heading){
        heading.parentElement.open=true;
        loadMotifReadings(heading.parentElement);
      }
    }
    positionTitleFeature(feature);
    const results=document.getElementById("results");
    results.classList.toggle("sr",empty||!isTitle&&!q);
    results.textContent=q?(hitCount>1?hitCount+" exact matches for “"+state.q+"”.":hitCount?"Exact match for “"+state.q+"”.":empty?"No matching entries.":"Search results for “"+state.q+"”.") :
      activeLetter!=="All"?(isTitle?activeLetter:familyLabel(activeLetter))+' · '+plural(group.length,isTitle?"title":"code"):"";
    for(const id of ["more","moreOccurrences"]){const button=document.getElementById(id);if(button)button.onclick=()=>{
      const prior=state.limit;state.limit+=directorySize;updateAddress();draw(openMotifs(cards));
      const selector=id==="moreOccurrences"?".extra-results li a[href^='#occurrence/']":isTitle?".shelf .tile":".motif-list summary";
      cards.querySelectorAll(selector)[prior]?.focus();
    };}
    const reset=document.getElementById("resetSearch");if(reset)reset.onclick=()=>{selectLetter("All");input.focus();};
    const remove=document.getElementById("removeFilter");if(remove)remove.onclick=()=>{recurring.click();input.focus();};
  }
  draw(restoredCodes);
}
function sceneLinks(story, numbers) {
  return numbers.filter(n => Number.isSafeInteger(n) && n > 0).map(n =>
    '<a href="coverage.html#scene-'+encodeURIComponent(story)+'-'+n+'">Reading scene '+n+'</a>'
  ).join(" ");
}
function relatedSceneLinks(occurrence, ref) {
  if (ref === occurrence || !ref.sceneNumbers?.length) return "";
  return '<div class="actions">'+sceneLinks(occurrence.story, ref.sceneNumbers)+'</div>';
}
function readingLinks(o,ref) {
  const numbers=[...(ref.sceneNumbers||[])];
  if(ref===o && o.sceneNumber)numbers.push(o.sceneNumber);
  return sceneLinks(o.story,[...new Set(numbers)].sort((a,b)=>a-b)) ||
    '<a href="'+linkToRecord(byId.get(o.story))+'">Reading record</a>';
}
function controls(o) {
  return '<div class="actions"><a href="'+route("occurrence",o.slug)+'">Permalink</a>'+readingLinks(o,o)+window.MotifTools.controls(o.slug)+'</div>';
}
function glossHTML(occurrence,ref) {
  const gloss=window.MotifTools.glossFor(occurrence,ref);
  return gloss?'<p class="gloss">'+escape(gloss)+'</p>':"";
}
function listedRef(occurrence,ref,i,total) {
  const kind=total>1?'<span class="kind">'+(i?"Related motif":"Primary motif")+'</span>':"";
  return '<div class="ref">'+kind+referenceLink(ref)+'<span class="degree">'+escape(ref.degree)+'</span>'+
    glossHTML(occurrence,ref)+relatedSceneLinks(occurrence,ref)+'</div>';
}
function backLink(kind) {
  const previous=history.state?.directories?.[kind];
  const text=kind==="titles"?"Story titles":"Motif codes";
  return '<a class="back" data-return="'+kind+'" href="'+escape(previous?.hash||"#"+kind)+'">← '+text+'</a>';
}
function relatedStories(s) {
  const strength = {"Close parallel":3, "Analogue":2, "Broad heading":1};
  const shared = new Map();
  // A repeated incident never increases the count. Use the best-supported
  // occurrence on each side and the weaker of the two grades for ranking.
  for(const m of motifs){
    if(!m.stories.has(s.id) || m.stories.size<2)continue;
    const best=new Map();
    for(const {o,r} of m.items.values()){
      const old=best.get(o.story);
      if(!old||strength[r.degree]>old.grade)best.set(o.story,{grade:strength[r.degree]});
    }
    const here=best.get(s.id);
    for(const [id,there] of best){
      if(id===s.id)continue;
      if(!shared.has(id))shared.set(id,[]);
      shared.get(id).push({m,rank:Math.min(here.grade,there.grade),bothBroad:here.grade===1&&there.grade===1});
    }
  }
  const selections=new Map();
  for(const [code,one,two] of window.MotifSelections||[]){
    const a=bySlug.get(one),b=bySlug.get(two);
    if(!a||!b||![a.story,b.story].includes(s.id))continue;
    const first=a.story===s.id?a:b, second=first===a?b:a;
    const pair=shared.get(second.story);
    if(pair?.length===1&&pair[0].m.code===code&&pair[0].rank===3)
      selections.set(second.story,[first.slug,second.slug]);
  }
  const matches=[];
  for(const other of stories){
    const common=shared.get(other.id),pick=selections.get(other.id);
    if(!common || (common.length<2&&!pick))continue;
    common.sort((a,b)=>b.rank-a.rank);
    matches.push({other,common,pick,onlyBroad:common.every(x=>x.bothBroad),
      close:common.filter(x=>x.rank===3).length,analogous:common.filter(x=>x.rank===2).length});
  }
  // Keep filing order for ties.
  matches.sort((a,b)=>b.close-a.close||b.analogous-a.analogous||
    Number(a.onlyBroad)-Number(b.onlyBroad)||b.common.length-a.common.length);
  if(!matches.length)return "";
  const limit=realNumber(history.state?.relatedLimit,relatedPageSize);
  const rows=matches.map(({other,common,pick,onlyBroad,close},i)=>{
    const codes=common.map(({m})=>'<a id="shared-'+other.id+'-'+escape(m.code)+'" href="'+route("motif",m.code)+'">'+
      '<span class="code">'+escape(m.code)+'</span> <span>'+escape(m.name)+'</span></a>').join("");
    const label=pick?"Selected close parallel":onlyBroad?plural(common.length,"shared broad heading")+" only":
      plural(common.length,"shared code")+(close?" · "+plural(close,"close parallel"):"");
    const compare=pick?'<a class="pair-link" id="pair-'+other.id+'" data-feature-comparison href="?compare='+pick.join(",")+
      '" aria-label="Compare scenes with '+escape(other.title)+'">Compare scenes</a>':"";
    return '<li'+(i>=limit?' hidden':'')+'><div><h3><a id="related-'+other.id+'" href="'+route("story",other.id)+'">'+
      titleHTML(other)+'</a></h3><p class="metadata">'+label+checkLabel(other)+'</p>'+compare+'</div>'+
      '<div class="shared-codes">'+codes+'</div></li>';
  }).join("");
  return '<section id="related-stories" aria-labelledby="related-heading"><h2 id="related-heading" class="secttitle">Related stories</h2>'+
    '<ul>'+rows+'</ul>'+(matches.length>limit?'<button class="showmore" type="button">Show more related stories</button>':'')+'</section>';
}
function storyView(s,slug) {
  const occurrences=byStory.get(s.id),review=s.review||{},year=publicationYearLabel(s);
  const source=external(s.source),commentary=external(s.commentary);
  const first=publicationHTML(s),edition=editionHTML(s);
  const sources=(first?'<p class="citation"><span class="mini source-label">Publication</span>'+first+'</p>':"")+
    (edition?'<p class="citation">'+(first?'<span class="mini source-label">Edition note</span>':'')+edition+'</p>':"")+
    (source?'<a class="textlink" href="'+source+'">Source for this edition ↗</a>':"")+
    (commentary?'<a class="textlink" href="'+commentary+'">Story commentary ↗</a>':"");
  const alternateNames=namesByStory.get(s.id).filter(v=>v.type).map(form=>{
    const source=external(form.source);
    const citation=source?' <a class="form-source" href="'+source+'">Source for this title</a>':"";
    return '<p>'+formLabel(form)+' '+alternateTitle(s,form)+citation+'</p>';
  }).join("");
  const tagged=slug?occurrences.find(o=>o.slug===slug):null;
  let limit=Math.max(4,tagged?occurrences.indexOf(tagged)+1:0,realNumber(history.state?.expanded,4));
  main.innerHTML='<header class="detailhead">'+backLink(history.state?.lastDirectory||"titles")+'<p class="kicker">'+
    escape(s.workType&&s.workType!=="story"&&s.workType!=="shortStory"?String(s.workType).replace(/([a-z])([A-Z])/g,"$1 $2").replace(/[_-]/g," "):"Short fiction")+
    '</p><h1>'+titleHTML(s)+'</h1><p class="detailmeta">'+(year?year+'<span class="thin">/</span>':'')+
    plural(occurrences.length,"motif occurrence")+(Number.isInteger(review.scenes)?'<span class="thin">/</span>'+
    '<a href="'+linkToRecord(s)+'">'+plural(review.scenes,"scene")+' reviewed</a>':'')+
    (review.partial?' · <strong class="partial">Partial reading</strong>':'')+'</p>'+
    (alternateNames?'<div class="aliasnote">'+alternateNames+'</div>':'')+
    (review.partial&&review.scopeNote?'<p class="partialnote">'+escape(review.scopeNote)+'</p>':'')+
    '</header><div class="detailgrid"><section><h2 class="secttitle">Motif occurrences</h2><div id="occurrences"></div></section>'+
    '<aside><div class="sidebox"><h2>Sources and reading</h2>'+sources+'<a class="textlink record-link" href="'+
    linkToRecord(s)+'">Reading record →</a></div></aside></div>'+relatedStories(s);
  const related=document.getElementById("related-stories");
  const more=related?.querySelector("button");
  if(more)more.onclick=()=>{
    const hidden=[...related.querySelectorAll("li[hidden]")];
    for(const item of hidden.slice(0,relatedPageSize))item.hidden=false;
    history.replaceState({...history.state,relatedLimit:related.querySelectorAll("li:not([hidden])").length},"");
    if(hidden.length<=relatedPageSize)more.remove();
    hidden[0].querySelector("a").focus();
  };
  const container=document.getElementById("occurrences");
  function display(){
    container.innerHTML=occurrences.slice(0,limit).map(o=>{
      const edition=window.MotifTools.supportingEditionHTML(o);
      const refs=elements(o);
      return '<article class="occ'+(o.slug===slug?' match':'')+'" id="o-'+escape(o.slug)+'"><h3 class="occhead" tabindex="-1">'+
        escape(o.title)+'</h3><div class="refs">'+refs.map((ref,i)=>listedRef(o,ref,i,refs.length)).join("")+'</div>'+
        (edition?'<p class="scene-edition"><span class="mini source-label">Edition for this scene</span>'+edition+'</p>':"")+
        controls(o)+'</article>';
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
function familySummary(codes) {
  const works = new Set(codes.flatMap(m => [...m.stories]));
  const readings = codes.reduce((count, m) => count + m.items.size, 0);
  return [plural(codes.length,"code"), plural(readings,"reading"), plural(works.size,"work")].join(" · ");
}
function publicationOrder(s) {
  return publicationYearLabel(s)?Number(s.year):Number.MAX_SAFE_INTEGER;
}
function motifStoryRows(m,byYear=false) {
  const works=stories.filter(s=>m.stories.has(s.id));
  if(byYear)works.sort((a,b)=>publicationOrder(a)-publicationOrder(b));
  const cards = works.map(s => {
    const pairs = byStory.get(s.id).filter(o => m.items.has(o.slug)).map(o => m.items.get(o.slug));
    const rows = pairs.map(({o,r}) =>
      '<div class="compareinc" data-code="'+escape(r.code)+'"><a href="'+route("occurrence",o.slug)+'">'+escape(o.title)+'</a><span class="degree">'+
      escape(r.degree)+(o.code!==r.code?' · Related motif':'')+'</span>'+glossHTML(o,r)+
      '<div class="actions">'+readingLinks(o,r)+window.MotifTools.controls(o.slug)+'</div></div>').join("");
    return '<article class="compare"><div class="metadata">'+(publicationYearLabel(s)||(byYear?"Year unknown":"Short fiction"))+checkLabel(s)+'</div>'+
      '<h3><a href="'+route("story",s.id)+'">'+titleHTML(s)+'</a></h3>'+rows+'</article>';
  });
  return '<div class="compareGroups">'+cards.join("")+'</div>';
}
function changeOrder(control) {
  const m=byCode.get(control.dataset.order),byYear=control.value==="year";
  const disclosure=control.closest(".family-readings");
  const address=motifAddress(m,byYear);
  if(disclosure){
    const yearCodes=new Set(history.state?.yearCodes);
    if(byYear)yearCodes.add(m.code);else yearCodes.delete(m.code);
    history.replaceState({...history.state,yearCodes:[...yearCodes]},"");
    disclosure.querySelector(".code-permalink").setAttribute("href",address);
  }else{
    history.replaceState(history.state,"",address);
    lastHash=address;
  }
  // A keyboard selection can arrive before the disclosure's queued toggle.
  const rows=(disclosure||main).querySelector(".compareGroups");
  if(rows)rows.outerHTML=motifStoryRows(m,byYear);
  else if(disclosure)loadMotifReadings(disclosure);
}
function motifView(m,byYear){
  const letter=m.code[0], familyHash=format({kind:"motifs",letter});
  const previous=history.state?.directories?.motifs?.hash;
  const backToResults=history.state?.lastDirectory==="titles"?backLink("titles"):
    previous && previous!==familyHash ? backLink("motifs") : "";
  const restoreFamily=previous===familyHash?' data-return="motifs"':"";
  main.innerHTML='<header class="detailhead"><div class="motif-returns">'+backToResults+
    '<a class="back" href="'+escape(familyHash)+'"'+restoreFamily+'>All '+escape(letter)+' readings</a></div>'+
    '<p class="kicker">Baughman motif · <span class="code">'+escape(m.code)+'</span></p><h1>'+escape(m.name)+'</h1>'+
    '<p class="detailmeta">'+motifCounts(m)+'</p></header>'+
    '<section class="directory"><div class="reading-meta"><h2 class="secttitle">Across the stories</h2>'+
    orderControl(m,byYear)+'</div>'+motifStoryRows(m,byYear)+'</section>';
}
function storePosition(focus=document.activeElement) {
  const selector=focus?.id?"#"+CSS.escape(focus.id):focus?.matches("a[href]")?'a[href="'+CSS.escape(focus.getAttribute("href"))+'"]':null;
  // The same story or scene can appear in several expanded readings.
  const index=selector?Array.from(document.querySelectorAll(selector)).indexOf(focus):0;
  const state={...history.state,position:{y:window.scrollY,selector,index,openCodes:openMotifs(main)}};
  history.replaceState(state,"");return state.position;
}
function navigate(hash,returnKind,link) {
  const from=readRoute(),position=storePosition(link),directories={...history.state?.directories};
  const fromDirectory=["titles","motifs"].includes(from.kind);
  const lastDirectory=fromDirectory?from.kind:history.state?.lastDirectory;
  if(fromDirectory)directories[from.kind]={hash:location.hash||route(from.kind),lettersOpen:Boolean(history.state?.lettersOpen),yearCodes:history.state?.yearCodes,...position};
  const back=returnKind?directories[returnKind]:null;
  if(hash===location.hash){renderPage({restore:back});return;}
  history.pushState({directories,lastDirectory,...(back?{position:back,lettersOpen:back.lettersOpen,yearCodes:back.yearCodes}:{})},"",hash);
  renderPage({restore:back});
}
function renderPage({restore,initialPage=false}={}) {
  const r=readRoute();lastHash=location.hash;
  document.getElementById("titleNav").setAttribute("aria-current",["titles","story","occurrence"].includes(r.kind)?"page":"false");
  document.getElementById("motifNav").setAttribute("aria-current",["motifs","motif"].includes(r.kind)?"page":"false");
  const o=r.kind==="occurrence"?bySlug.get(r.id):null;
  const story=r.kind==="story"?byId.get(byAlias.get(r.id)||r.id):null;
  if(r.kind==="titles"||r.kind==="motifs")directory(r,restore?.openCodes);
  else if(story)storyView(story,null);
  else if(o)storyView(byId.get(o.story),o.slug);
  else if(r.kind==="motif"&&codeIndex.has(normalizedCode(r.id)))motifView(codeIndex.get(normalizedCode(r.id)),r.byYear);
  else main.innerHTML='<section class="detailhead"><h1>Entry unavailable</h1><p><a class="textlink" href="#motifs">Browse motif codes</a> or <a class="textlink" href="#titles">browse story titles</a>.</p></section>';
  const heading=main.querySelector("h1");heading.tabIndex=-1;
  if(r.kind!=="motifs")document.title=heading.textContent+" · Arrive at Easterwine";
  if(document.getElementById("dialog").open)return;
  requestAnimationFrame(()=>{
    if(!heading.isConnected || document.getElementById("dialog").open)return;
    if(restore){
      let focus=null;
      try{focus=restore.selector?document.querySelectorAll(restore.selector)[restore.index||0]:null;}catch{}
      (focus||heading).focus({preventScroll:true});window.scrollTo(0,restore.y||0);
    }else if(o){
      const scene=document.getElementById("o-"+o.slug);
      scene.querySelector("h3").focus({preventScroll:true});scene.scrollIntoView({block:"start"});
    }else{
      if(!initialPage||r.kind!=="motifs")heading.focus({preventScroll:true});
      window.scrollTo(0,0);
    }
  });
}
async function init(){
  const response=await fetch("catalog.json?v=3",{cache:"no-cache"});
  if(!response.ok)throw Error("Could not load catalogue.");
  const data=await response.json();
  indexData(data);
  window.MotifTools.init({stories:data.stories,occurrences:data.occurrences,button:document.getElementById("compare"),dialog:document.getElementById("dialog")});
  history.scrollRestoration="manual";
  main.addEventListener("change",event=>{
    if(event.target.matches("select[data-order]"))changeOrder(event.target);
  });
  document.addEventListener("click",event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
    const link=event.target.closest("a");
    if(!link)return;
    const href=link.getAttribute("href")||"";
    if(href==="#main"){event.preventDefault();main.focus();return;}
    if(!/^#(?:titles|motifs|story\/|motif\/|occurrence\/)/.test(href)){
      if(href.startsWith("coverage.html"))storePosition(link);
      return;
    }
    if(document.getElementById("dialog").contains(link))return;
    event.preventDefault();navigate(href,link.dataset.return,link);
  });
  window.addEventListener("popstate",()=>{if(lastHash!==location.hash)renderPage({restore:history.state?.position});});
  window.addEventListener("hashchange",()=>{if(lastHash!==location.hash)renderPage({restore:history.state?.position});});
  window.addEventListener("pagehide",()=>storePosition());
  phoneDirectory.addEventListener("change",()=>positionTitleFeature(main.querySelector(".exhibit")));
  renderPage({initialPage:true,restore:history.state?.position});
}
init().catch(()=>{
  const p=document.getElementById("loading");
  if(p)p.innerHTML='The interactive catalogue could not be loaded. <a href="https://www.arriveateasterwine.com/works">Browse the Works list</a> or <a href="catalog.json">open the catalogue data</a>.';
});
