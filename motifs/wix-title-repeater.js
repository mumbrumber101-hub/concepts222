// Page code for the native Wix page "Lafferty Motif Titles (List)".
// Keep the read-only dataset connected to the repeater. Set their element IDs
// to motifTitlesDataset and motifTitleRepeater. Inside the repeater, set the
// existing heading and description IDs to motifTitle and motifDetails. Remove
// only those two elements' Text connections; this code supplies their text.
// Keep the existing Commentary button connected to the commentaryUrl field.
import { fetch } from 'wix-fetch';

const reader = 'https://mumbrumber101-hub.github.io/concepts222/motifs/';
const standalone = new Set(['book', 'novel', 'collection', 'anthology', 'novella-book', 'chapbook']);

function escapeText(value) {
    const characters = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(value ?? '').replace(/[&<>"']/g, character => characters[character]);
}

function safeLink(url, label) {
    try {
        const parsed = new URL(url);
        if (parsed.protocol === 'https:') {
            return '<a href="' + escapeText(parsed.href) + '" target="_self">' + label + '</a>';
        }
    } catch {
        // A missing or malformed public source should still leave a readable citation.
    }
    return label;
}

function titleMarkup(row) {
    const parts = Array.isArray(row.titleParts) &&
        row.titleParts.every(part => part && typeof part.text === 'string') &&
        row.titleParts.map(part => part.text).join('') === row.title
        ? row.titleParts : [{ text: row.title }];
    const title = parts.map(part => {
        const text = escapeText(part.text.replace(/'(?=[\p{L}\p{N}])|(?<=[\p{L}\p{N}])'$/gu, '’'));
        return part.italic === true ? '<em>' + text + '</em>' : text;
    }).join('');
    return standalone.has(String(row.workType || '').toLowerCase())
        ? '<em>' + title + '</em>' : '“' + title + '”';
}

async function publicCounts() {
    const response = await fetch(reader + 'catalog.json');
    if (!response.ok) throw new Error('Public catalogue unavailable');
    const catalogue = await response.json();
    const counts = new Map(catalogue.stories.map(story => [story.id, 0]));
    for (const occurrence of catalogue.occurrences) {
        if (!counts.has(occurrence.story)) throw new Error('Invalid public story reference');
        counts.set(occurrence.story, counts.get(occurrence.story) + 1);
    }
    return counts;
}

function render($item, row, counts) {
    const id = encodeURIComponent(row._id);
    const titleLink = reader + '#story/' + id;
    $item('#motifTitle').html = '<h2>' + safeLink(titleLink, titleMarkup(row)) + '</h2>';

    const summary = [row.workType, row.publicationYear].filter(Boolean).map(escapeText);
    const count = counts?.get(row._id);
    if (count !== undefined) summary.push(count + (count === 1 ? ' indexed occurrence' : ' indexed occurrences'));
    if (row.readingStatus === 'partial') summary.push('Partial reading');
    if (row.readingStatus === 'awaiting') summary.push('Awaiting reading');
    const paragraphs = ['<p>' + summary.join(' · ') + '</p>'];
    if (row.readingStatus === 'partial' && row.scopeNote) paragraphs.push('<p>' + escapeText(row.scopeNote) + '</p>');
    const citations = [...new Set([row.firstPublication, row.edition].filter(Boolean))];
    if (citations.length) {
        paragraphs.push('<p>' + safeLink(row.sourceUrl, escapeText(citations.join(' '))) + '</p>');
    } else if (row.sourceUrl) {
        paragraphs.push('<p>' + safeLink(row.sourceUrl, 'Public source') + '</p>');
    }
    paragraphs.push('<p>' + safeLink(reader + 'coverage.html#review-' + id, 'Scene-by-scene reading') + '</p>');
    $item('#motifDetails').html = paragraphs.join('');
}

$w.onReady(() => {
    const repeater = $w('#motifTitleRepeater');
    const dataset = $w('#motifTitlesDataset');
    let counts;
    // Metadata and reading links still render if the public counts cannot load.
    const countRequest = publicCounts().catch(() => undefined);
    repeater.onItemReady(($item, row) => render($item, row, counts));
    dataset.onReady(async () => {
        counts = await countRequest;
        repeater.forEachItem(($item, row) => render($item, row, counts));
    });
});
