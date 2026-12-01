"use strict";

window.MotifBibliography = (() => {
function escape(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function textPart(value) {
  return escape(value).replace(/&#39;(?=[\p{L}\p{N}])|(?<=[\p{L}\p{N}])&#39;$/gu,"’");
}
function titleHTML(story) {
  const parts = story.titleParts?.length ? story.titleParts :
    story.id === "interglossia-to-the-devil-is-dead" ? [{text:"Interglossia to "},{text:"The Devil Is Dead",italic:true}] : [{text:story.title}];
  const title = parts.map(p => p.italic ? "<i>"+textPart(p.text)+"</i>" : textPart(p.text)).join("");
  return ["book","novel","collection","anthology","novella-book","chapbook"].includes(String(story.workType||"").toLowerCase()) ?
    "<cite>"+title+"</cite>" : "“"+title+"”";
}
const namedPublications = [
  "Does Anyone Else Have Something Further to Add? Stories About Secret Places and Mean Men",
  "And Walk Now Gently Through the Fire and Other Science Fiction Stories",
  "The Berkley Showcase: New Writings in Science Fiction and Fantasy",
  "The Year’s Best Fantasy and Horror: Fourth Annual Collection",
  "New Dimensions 1: Fourteen Original Science Fiction Stories",
  "New Constellations: An Anthology of Tomorrow’s Mythologies",
  "New Dimensions II: Eleven Original Science Fiction Stories",
  "The Year’s Best Science Fiction: Second Annual Collection",
  "Frights: New Stories of Suspense and Supernatural Terror",
  "Four Futures: Four Original Novellas of Science Fiction",
  "Long Night of Waiting by Andre Norton and Other Stories",
  "Feast of Laughter: An Appreciation of R. A. Lafferty",
  "At the Sleepy Sailor: A Tribute to R. A. Lafferty",
  "Does Anyone Else Have Something Further to Add?",
  "Mischief Malicious (And Murder Most Strange)",
  "In the Wake of Man: A Science Fiction Triad",
  "The Magazine of Fantasy and Science Fiction",
  "Погребенное в периодике. Из архива писателя",
  "Future Power: A Science Fiction Anthology",
  "The Magazine of Fantasy & Science Fiction",
  "The Man Who Made Models and Other Stories",
  "Isaac Asimov’s Science Fiction Magazine",
  "Shock: The Magazine of Terrifying Tales",
  "Heart of Stone, Dear and Other Stories",
  "Frontiers 1: Tomorrow’s Alternatives",
  "Snake in His Bosom and Other Stories",
  "Alfred Hitchcock’s Mystery Magazine",
  "The Anthology of Speculative Poetry",
  "The Mammoth Book of Extreme Fantasy",
  "The Year’s Best Fantasy Stories: 9",
  "У кого-нибудь есть что добавить?",
  "Amazing Science Fiction Stories",
  "Ellery Queen’s Mystery Magazine",
  "Amazing Stories: The Anthology",
  "Dagen van gras, dagen van stro",
  "Golden Gate and Other Stories",
  "If: Worlds of Science Fiction",
  "Worlds of If Science Fiction",
  "Betcha Can’t Read Just One",
  "Pilger durch Raum und Zeit",
  "Slippery and Other Stories",
  "Frontiers 2: The New Mind",
  "How Many Miles to Babylon",
  "Nine Hundred Grandmothers",
  "Keyhole Mystery Magazine",
  "The Back Door of History",
  "A Spadeful of Spacetime",
  "Science Fiction Stories",
  "Funnyfingers & Cabrito",
  "Future Science Fiction",
  "The Early Lafferty II",
  "Boomer Flats Gazette",
  "Episodes of the Argo",
  "New Mexico Quarterly",
  "The Elliptical Grave",
  "The Third Foundation",
  "Through Elegant Eyes",
  "Witchcraft & Sorcery",
  "Alchemy and Academe",
  "Chrysalis, Volume 2",
  "Destination Unknown",
  "The Haunt of Horror",
  "The Literary Review",
  "Magazine of Horror",
  "Mischief Malicious",
  "The Early Lafferty",
  "The Ruins of Earth",
  "Worlds of Tomorrow",
  "Мелководье времени",
  "Artesian Magazine",
  "Dangerous Visions",
  "Dystopian Visions",
  "Feast of Laughter",
  "Future Corruption",
  "Lafferty in Orbit",
  "Magic in Ithkar 2",
  "New Dimensions IV",
  "Rooms of Paradise",
  "Tales of Midnight",
  "The Devil Is Dead",
  "Утро великого дня",
  "Ухо спящей собаки",
  "East of Laughter",
  "New Dimensions 3",
  "Promontory Goats",
  "Terry’s Universe",
  "Космические саги",
  "Amazing Stories",
  "Galaxy Magazine",
  "New Terrors Two",
  "Perpetual Light",
  "Ringing Changes",
  "Strange Doings",
  "Strange Plasma",
  "The Berserkers",
  "Золотые ворота",
  "New Terrors 2",
  "Saving Worlds",
  "Serpent’s Egg",
  "Fantasy Book",
  "Four Stories",
  "Infinity One",
  "Phantasmicom",
  "Speculations",
  "The New Mind",
  "Who Done It?",
  "Worlds of If",
  "Beyond Time",
  "Chrysalis 3",
  "Chrysalis 4",
  "Chrysalis 6",
  "Chrysalis 8",
  "Future City",
  "IS Magazine",
  "Son of GPIC",
  "Superhorror",
  "Universe 10",
  "Universe 12",
  "Weird Tales",
  "Demon Kind",
  "Iron Tears",
  "Universe 1",
  "Universe 2",
  "Universe 4",
  "Universe 7",
  "Universe 8",
  "Fantastic",
  "Stellar 1",
  "Basilisk",
  "Debonair",
  "Orbit 10",
  "Orbit 13",
  "Orbit 14",
  "Orbit 15",
  "Orbit 16",
  "Orbit 17",
  "Orbit 18",
  "Orbit 19",
  "Orbit 20",
  "Orbit 21",
  "Showcase",
  "The Husk",
  "Whispers",
  "Alchemy",
  "Collage",
  "Odyssey",
  "Orbit 2",
  "Orbit 4",
  "Orbit 5",
  "Orbit 6",
  "Orbit 7",
  "Orbit 8",
  "Orbit 9",
  "Playboy",
  "Quark/1",
  "Quark/3",
  "Shadows",
  "Crank!",
  "Galaxy",
  "Algol",
  "Dotty",
  "Epoch",
  "Omega",
  "If",
  "Is"
];
const escapedNames = namedPublications.map(name => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
const publicationNames = new RegExp(
  "(?<![\\p{L}\\p{N}_])(?:"+escapedNames.join("|")+")(?=\\s*(?:[,.;:(]|\\d|$))", "gu"
);
function formattedCitation(value,parts) {
  if (!value) return "";
  if (parts?.length) return parts.map(p => p.italic ? "<cite>"+escape(p.text)+"</cite>" : escape(p.text)).join("");
  let html = "", previous = 0;
  for (const match of value.matchAll(publicationNames)) {
    html += escape(value.slice(previous,match.index))+"<cite>"+escape(match[0])+"</cite>";
    previous = match.index+match[0].length;
  }
  return html+escape(value.slice(previous));
}
function publicationHTML(story) { return formattedCitation(story.firstPublication,story.firstPublicationParts); }
function editionHTML(story) {
  if(story.edition?.trim()===story.firstPublication?.trim())return "";
  return formattedCitation(story.edition,story.editionParts);
}
function publicationYearLabel(s) {
  if(!s.year || !(s.firstPublication||s.edition||"").trim())return "";
  const first=s.firstPublication||s.edition;
  const translated=/\b(?:translation|translated by)\b|\bfirst published in (?:German|Russian|Dutch|French|Czech)\b/i.test(first);
  return String(s.year)+(translated?" translation":"");
}
return {escape, textPart, titleHTML, publicationHTML, editionHTML, publicationYearLabel};
})();
