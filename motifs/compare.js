/* Occurrence citations, selection, and shared comparisons in the motif reader. */
(() => {
  "use strict";
  let entries, works, trigger, dialog, notice;
  let selected = new Set();
  let selectionBeforeFeature = null, featureOpener = null;
  const storageKey = "motif-comparison:" + location.pathname;
  const escape = value => String(value ?? "").replace(/[&<>"']/g,
    c => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"}[c]));
  const titleHTML = story => window.MotifReader.titleHTML(story);
  function publicationLines(story) {
    const first = story.firstPublication?.trim() || "", edition = story.edition?.trim() || "";
    const fields = [];
    if (first) fields.push(window.MotifReader.publicationHTML(story));
    if (edition && edition !== first) fields.push(window.MotifReader.editionHTML(story));
    return fields;
  }

  function glossFor(occurrence, ref) {
    const gloss = occurrence.assignmentGlosses?.find(item => item.code === ref.code);
    return gloss?.text || (ref.code === occurrence.code ? occurrence.publicGloss || "" : "");
  }

  function supportingEditionHTML(occurrence) {
    const edition = occurrence.supportingEdition;
    if (!edition?.citation) return "";
    const render = value => window.MotifReader.editionHTML({edition:value});
    return [render(edition.citation), render(edition.note)].filter(Boolean).join(" ");
  }

  function indexURL(published = false) {
    const canonical = document.querySelector('link[rel="canonical"]')?.href;
    const url = new URL(published && canonical ? canonical : location.href);
    url.hash = "";
    url.search = "";
    return url;
  }

  function entryURL(kind, id, published = false) {
    const url = indexURL(published);
    url.hash = kind + "/" + encodeURIComponent(id);
    return url.href;
  }

  function shareURL() {
    const url = indexURL(true);
    url.searchParams.set("compare", [...selected].join(","));
    return url.href;
  }

  function controls(slug) {
    const occurrence = entries?.get(slug);
    if (!occurrence) return "";
    const key = escape(slug), name = escape(occurrence.title);
    return '<label class="mt-select"><input type="checkbox" data-compare="' + key +
      '" aria-label="Compare ' + name + '"' + (selected.has(slug) ? ' checked' : '') + '> Compare</label> ' +
      copyButton("citation", key, "Copy citation", 'Copy citation for ' + name) + " " +
      copyButton("link", key, "Copy link", 'Copy link to ' + name);
  }

  function copyButton(action, key, text, label) {
    return '<button type="button" class="mt-copy" data-mt-copy="' + action +
      '" data-entry="' + key + '" aria-label="' + label + '">' + text + '</button>';
  }

  function plainText(html) {
    const template = document.createElement("template");
    template.innerHTML = html;
    return template.content.textContent;
  }

  // Chicago places terminal periods inside the closing quotation mark.
  function finishTitle(html) {
    const text = plainText(html);
    if (/[.!?…][”’]*$/.test(text)) return html;
    if (/[”’]$/.test(text)) return html.replace(/([”’]+(?:<\/[^>]+>)*)$/, ".$1");
    return html + ".";
  }

  function citation(occurrence) {
    const story = works.get(occurrence.story);
    const url = entryURL("occurrence", occurrence.slug, true);
    const title = finishTitle("“" + escape(occurrence.title) + "”");
    const witness = supportingEditionHTML(occurrence);
    const publication = witness ? "Text cited from " + witness : publicationLines(story).join(" ");
    const source = "R. A. Lafferty, " + finishTitle(titleHTML(story)) + " " + publication;
    const references = [occurrence, ...(occurrence.parallels || [])].map((ref, i) =>
      (i ? "Related" : "Primary") + " · " + escape(ref.code) + " · " +
      escape(ref.motif) + " · " + escape(ref.degree));
    const authority = 'Motif codes from Ernest W. Baughman, <cite>Type and Motif-Index of the Folktales of England and North America</cite> (Mouton, 1966). ' +
      'The scene heading, motif labels, and degrees of correspondence are those of the Arrive at Easterwine index.';
    const lines = [title + " <cite>Folklore Motifs in R. A. Lafferty</cite>. Arrive at Easterwine. " +
      '<a href="' + escape(url) + '">' + escape(url) + "</a>", source.trim(), ...references, authority];
    return {html: lines.map(line => "<p>" + line + "</p>").join(""),
      text: lines.map(plainText).join("\n")};
  }

  function refRow(occurrence, ref, count) {
    const gloss = glossFor(occurrence,ref);
    const type = ref === occurrence ? "Primary" : "Related";
    const shared = count < 2 ? "" : selected.size === 2 ? "Shared" : "Shared by " + count;
    return '<li><div class="mt-description">' +
      (shared ? '<span class="mt-common">' + shared + '</span> · ' : '') +
      '<span class="mt-label">' + type + '</span> · <span class="mt-degree">' + escape(ref.degree) + '</span></div>' +
      '<a href="' + escape(entryURL("motif", ref.code)) + '"><span class="code">' + escape(ref.code) +
      '</span> · ' + escape(ref.motif) + '</a>' +
      (gloss ? '<p class="mt-gloss">' + escape(gloss) + '</p>' : '') +
      '<div class="actions">' + window.MotifReader.readingLinks(occurrence, ref) + '</div></li>';
  }

  function comparisonCard({o, refs}, aligned, counts) {
    const s = works.get(o.story), key = escape(o.slug), name = escape(o.title);
    const witness = supportingEditionHTML(o);
    const edition = publicationLines(s).join(" ");
    const sourceLink = s.source && /^https?:\/\//i.test(s.source)
      ? '<a href="' + escape(s.source) + '">' + edition + '</a>' : edition;
    const list = (codes, css) => codes.length ? '<ul class="mt-refs ' + css + '">' +
      codes.map(code => refRow(o, refs.get(code), counts.get(code))).join("") + '</ul>' : "";
    const other = [...refs.keys()].filter(code => !aligned.includes(code))
      .sort((a,b) => counts.get(b) - counts.get(a));
    const rest = list(other, "mt-other");
    const fold = aligned.length && other.length && window.matchMedia("(max-width:620px)").matches;
    return '<article class="mt-item" style="--aligned:' + aligned.length + '"><p class="mt-story"><a href="' +
      escape(entryURL("story", s.id)) + '">' + titleHTML(s) + '</a>' +
      (s.review?.partial ? ' <strong class="partial">Partial reading</strong>' : '') + '</p><h3><a href="' +
      escape(entryURL("occurrence", o.slug)) + '">' + name + '</a></h3>' +
      list(aligned, "mt-aligned") + '<div class="mt-rest">' +
      (fold ? '<details><summary>' + other.length + (other.length === 1 ? ' other motif' : ' other motifs') +
        '</summary>' + rest + '</details>' : rest) +
      (witness ? '<p class="mt-edition"><strong>Edition for this scene</strong> ' + witness + '</p>' :
        edition ? '<p class="mt-edition">' + sourceLink + '</p>' : '') +
      '<div class="mt-item-actions">' + copyButton("citation",key,"Copy citation","Copy citation for " + name) +
      " " + copyButton("link",key,"Copy link","Copy link to " + name) + '</div></div></article>';
  }

  function comparisonGrid() {
    // A code can be primary in one reading and related in another. Keep the
    // original assignments intact for citations and for the story pages.
    const counts = new Map();
    const cards = [...selected].map(slug => {
      const o = entries.get(slug);
      const refs = new Map([o, ...(o.parallels || [])].map(ref => [ref.code, ref]));
      for (const code of refs.keys()) counts.set(code, (counts.get(code) || 0) + 1);
      return {o, refs};
    });
    // Preserve selection order, aligning each adjacent pair independently.
    let html = "";
    for (let i = 0; i < cards.length; i += 2) {
      const pair = cards.slice(i, i + 2);
      const aligned = [...pair[0].refs.keys()].filter(code => pair[1]?.refs.has(code))
        .sort((a,b) => counts.get(b) - counts.get(a));
      html += pair.map(card => comparisonCard(card, aligned, counts)).join("");
    }
    return html;
  }

  function drawDialog(message = "") {
    dialog.setAttribute("aria-labelledby", "mt-heading");
    dialog.innerHTML = '<div class="mt-dialog-head"><h2 id="mt-heading">Compare occurrences</h2>' +
      '<button type="button" data-mt-close autofocus>Close</button></div>' +
      '<div class="mt-share">' + copyButton("comparison","","Copy comparison link","Copy comparison link") +
      " " + copyButton("citations","","Copy citations","Copy all selected citations") + '</div>' +
      '<p class="mt-feedback" data-mt-dialog-status role="status"></p><div class="mt-grid">' +
      comparisonGrid() + '</div>';
    dialog.querySelector('[data-mt-dialog-status]').textContent = message;
    dialog.scrollTop = 0;
    if (!dialog.open) dialog.showModal();
  }

  function announce(message) {
    const target = dialog.open ? dialog.querySelector("[data-mt-dialog-status]") : notice;
    if (target) target.textContent = message;
  }

  function remember() {
    try { sessionStorage.setItem(storageKey, JSON.stringify([...selected])); } catch {}
  }

  function update() {
    trigger.textContent = selected.size ? "Compare (" + selected.size + ")" : "Compare";
    trigger.disabled = selected.size < 2;
    document.querySelectorAll("input[data-compare]").forEach(box => {
      box.checked = selected.has(box.dataset.compare);
    });
  }

  function readLocation() {
    const url = new URL(location.href);
    if (!url.searchParams.has("compare")) {
      const restoreFocus = dialog.open || selectionBeforeFeature !== null;
      const wasFeatured = selectionBeforeFeature !== null;
      if (dialog.open) dialog.close();
      if (wasFeatured) {
        selected = selectionBeforeFeature;
        selectionBeforeFeature = null;
      }
      update();
      if (restoreFocus) focusOpener(wasFeatured);
      return;
    }
    const ids = url.searchParams.getAll("compare").flatMap(value => value.split(","));
    const featured = history.state?.motifComparisonOpened === "featured";
    if (featured && selectionBeforeFeature === null) selectionBeforeFeature = new Set(selected);
    if (!featured) selectionBeforeFeature = null;
    selected = new Set(ids.filter(id => entries.has(id)));
    const bad = ids.some(id => !entries.has(id));
    if (!featured) remember();
    update();
    if (selected.size < 2) {
      url.searchParams.delete("compare");
      history.replaceState(history.state, "", url);
      if (dialog.open) dialog.close();
      announce("This comparison needs at least two available entries. " +
        (selected.size ? "One entry is selected." : "Choose entries using Compare."));
      return;
    }
    url.searchParams.set("compare", [...selected].join(","));
    if (url.href !== location.href) history.replaceState(history.state, "", url);
    drawDialog(bad ? "Some entries in this link are unavailable. The available entries are shown." : "");
  }

  function openComparison(ids, featured = false) {
    if (ids.size < 2 || dialog.open) return;
    const url = new URL(location.href);
    url.searchParams.set("compare", [...ids].join(","));
    history.pushState({...history.state, motifComparisonOpened:featured ? "featured" : true}, "", url);
    readLocation();
  }

  function focusOpener(featured) {
    const opener = featured ? (featureOpener?.isConnected ? featureOpener : document.querySelector("a[data-feature-comparison]")) : trigger;
    opener?.focus({preventScroll:true});
  }

  function dismiss() {
    if (!dialog.open) return;
    if (history.state?.motifComparisonOpened) {
      history.back();
    } else {
      const url = new URL(location.href);
      url.searchParams.delete("compare");
      history.replaceState(history.state, "", url);
      readLocation();
    }
  }

  async function copy(value, host) {
    if (navigator.clipboard) {
      if (value.html && window.ClipboardItem && navigator.clipboard.write) {
        try {
          await navigator.clipboard.write([new ClipboardItem({
            "text/plain": new Blob([value.text], {type:"text/plain"}),
            "text/html": new Blob([value.html], {type:"text/html"})
          })]);
          return true;
        } catch {}
      }
      try { await navigator.clipboard.writeText(value.text); return true; } catch {}
    }
    const field = document.createElement("textarea");
    field.className = "mt-manual-copy";
    field.readOnly = true;
    field.value = value.text;
    field.setAttribute("aria-label", "Text to copy");
    host.after(field);
    field.select();
    let copied = false;
    try { copied = document.execCommand("copy"); } catch {}
    if (copied) {
      field.remove();
      host.focus({preventScroll:true});
    }
    return copied;
  }

  async function copyAction(button) {
    const kind = button.dataset.mtCopy, o = entries.get(button.dataset.entry);
    let value, label;
    if (kind === "comparison") {
      value = {text:shareURL()};
      label = "Comparison link";
    } else if (kind === "citations") {
      const all = [...selected].map(id => citation(entries.get(id)));
      value = {html:all.map(v => v.html).join("<hr>"),text:all.map(v => v.text).join("\n\n")};
      label = "Citations";
    } else if (kind === "citation" && o) {
      value = citation(o);
      label = "Citation";
    } else if (kind === "link" && o) {
      value = {text:entryURL("occurrence", o.slug, true)};
      label = "Occurrence link";
    } else return;
    document.querySelectorAll(".mt-manual-copy").forEach(field => field.remove());
    const success = await copy(value, button);
    announce(success ? label + " copied." : "Select the text shown and copy it.");
  }

  function init({stories, occurrences, button, dialog:element}) {
    works = new Map(stories.map(s => [s.id,s]));
    entries = new Map(occurrences.map(o => [o.slug,o]));
    trigger = button;
    dialog = element;
    dialog.classList.add("mt-dialog");
    notice = document.createElement("p");
    notice.className = "mt-reader-status";
    notice.setAttribute("role","status");
    trigger.closest(".bar, .tools")?.after(notice);
    if (!notice.isConnected) trigger.after(notice);
    try {
      const stored = JSON.parse(sessionStorage.getItem(storageKey));
      if (Array.isArray(stored)) selected = new Set(stored.filter(id => entries.has(id)));
    } catch {}
    document.addEventListener("change", event => {
      const box = event.target.closest("input[data-compare]");
      if (!box || !entries.has(box.dataset.compare)) return;
      if (box.checked) selected.add(box.dataset.compare);
      else selected.delete(box.dataset.compare);
      remember();
      update();
      announce(selected.size === 1 ? "1 entry selected. Choose another to compare." :
        selected.size ? selected.size + " entries selected." : "");
    });
    document.addEventListener("click", event => {
      const feature = event.target.closest("a[data-feature-comparison]");
      if (feature && !event.defaultPrevented && event.button === 0 && !event.ctrlKey &&
          !event.metaKey && !event.altKey && !event.shiftKey) {
        const ids = new Set((new URL(feature.href).searchParams.get("compare") || "").split(","));
        if (ids.size >= 2 && [...ids].every(id => entries.has(id))) {
          event.preventDefault();
          featureOpener = feature;
          openComparison(ids,true);
        }
        return;
      }
      const button = event.target.closest("button[data-mt-copy]");
      if (button) copyAction(button);
      else if (event.target.closest("[data-mt-close]")) dismiss();
    });
    dialog.addEventListener("cancel", event => { event.preventDefault(); dismiss(); });
    trigger.addEventListener("click", () => openComparison(selected));
    window.addEventListener("popstate", readLocation);
    readLocation();
  }

  window.MotifTools = {init, controls, glossFor, supportingEditionHTML};
})();
