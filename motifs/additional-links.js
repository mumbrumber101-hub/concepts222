// Supplemental readings indexed by their public story, occurrence and motif identifiers.
(() => {
  "use strict";

  const supplement = "additional-readings.html";
  const readings = [
    ["ginny-wrapped-in-the-sun", "ginny-sends-agar-and-dall-to-buy-provisions", "H1557"],
    ["ifrit", "ifrit-02", "H1550"],
    ["the-hand-with-one-hundred-fingers", "the-hand-with-one-hundred-fingers-02", "J2470"],
    ["land-of-the-great-horses", "how-the-thar-became-a-desert", "A980"],
    ["dig-a-crooked-hole", "peters-father-drains-the-tenants-psychic-reserves", "D2064"],
    ["and-read-the-flesh-between-the-lines", "mary-mondo-laughs-at-austros-drawings-and-after-the-blast", "E402.1.1.7*"],
    ["and-walk-now-gently-through-the-fire", "tom-culpa-answers-gregorys-unspoken-thought", "D1810"],
    ["and-walk-now-gently-through-the-fire", "gregory-laughs-away-azazels-visions", "G303.16"],
    ["cliffs-that-laughed", "willy-jones-takes-margaret-from-the-dutch-ship", "R10"],
    ["mcgonigals-worm", "mcgonigals-worm-cecilias-retort", "W167"],
    ["dream-world", "the-green-rain-outlasts-the-dream", "X1654"],
    ["the-rod-and-the-ring", "the-rod-and-the-ring-03", "D1610"],
    ["the-hellaceous-rocket-of-harry-odonovan", "black-lightning-in-the-study", "M211.10*(a)"],
    ["buckets-full-of-brains", "testing-the-swiss-movements-corks-the-bottle", "K717"],
    ["hog-belly-honey", "the-nullifier-at-the-trade-fair", "X1010"],
    ["boomer-flats", "only-part-of-the-cimarron-hotel-can-be-seen", "F770"],
    ["about-a-secret-crocodile", "betty-feeds-her-sandwich-to-the-computer", "F990"],
    ["whats-the-name-of-that-town", "the-distorter-smiles-at-smirnov", "F990"],
    ["great-day-in-the-morning", "great-day-in-the-morning-08", "F990"],
    ["the-forty-seventh-island", "hugo-names-the-settlers-who-passed-his-test", "H1550"],
    ["polity-and-custom-of-the-camiroi", "the-first-camiroi-hesitate", "H1550"],
    ["how-many-miles-to-babylon", "a-new-country-rises-around-the-mooring-rock", "A980"],
    ["narrow-valley", "big-saddles-fire", "A980"],
    ["nor-limestone-islands", "how-stutzamutza-gained-its-green-terraces", "A980"],
  ];
  const stories = new Set(readings.map(([story]) => story));
  const motifs = new Map(readings.map(([, , code]) => [code.toLowerCase(), code]));
  const occurrences = new Map(readings.map(([, slug, code]) => [slug, slug + "-" + code]));

  function destination(hash) {
    const path = hash.slice(1).split("?")[0];
    const [kind, encoded, extra] = path.split("/");
    if (extra !== undefined || !encoded) return supplement;

    let id;
    try {
      id = decodeURIComponent(encoded);
    } catch {
      return supplement;
    }

    let anchor;
    if (kind === "story" && stories.has(id)) anchor = "story-" + id;
    if (kind === "occurrence" && occurrences.has(id)) anchor = "reading-" + occurrences.get(id);
    if (kind === "motif" && motifs.has(id.toLowerCase())) anchor = "motif-" + motifs.get(id.toLowerCase());
    return anchor ? supplement + "#" + encodeURIComponent(anchor) : supplement;
  }

  function initialize() {
    const nav = document.querySelector("nav.nav");
    if (!nav) return;
    let link = document.getElementById("additionalNav") || nav.querySelector('a[href="additional-readings.html"]');
    if (!link) {
      link = document.createElement("a");
      link.id = "additionalNav";
      link.textContent = "Additional motif readings";
      nav.append(link);
    }

    function update() {
      const href = destination(window.location.hash);
      if (link.getAttribute("href") !== href) link.setAttribute("href", href);
    }

    update();
    window.addEventListener("hashchange", update);
    window.addEventListener("popstate", update);

    // The reader also uses pushState and replaces main's contents during its own navigation.
    const main = document.getElementById("main");
    if (main) new MutationObserver(update).observe(main, {childList: true});
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize, {once: true});
  else initialize();
})();
