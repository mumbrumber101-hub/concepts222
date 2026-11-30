"""Export reviewed Wix CMS motif occurrences as public catalog JSON.

From this directory, run:
    python3 export_catalog.py < wix-items.json > catalog.candidate.json

Use --with-locators for a private verification copy with source pagination.

Supply the full collection query response or a list of its dataItems combined
from every page. Check the candidate before replacing the published catalog.
Reviewed rows need a story slug and sequence number in addition to the
required editorial fields. Include the first publication year when known.
The occurrence slug supplies the public permalink even if Wix generates the item ID.
"""

import argparse
import json
import re
import sys
from urllib.parse import urlsplit


SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
MOTIF = re.compile(r"[A-HJ-NP-XZ][0-9]+(?:\.[0-9]+)*\*?(?:\([a-z]+\))*")
PAGE = re.compile(r"([1-9][0-9]*)(?:[-–]([0-9]+))?")
NUMBER_RANGE = r"[0-9]+(?:\s*[-–—]\s*[0-9]+)?"
NUMBER_LIST = rf"{NUMBER_RANGE}(?:(?:\s*,\s*(?:and\s+)?|\s+and\s+){NUMBER_RANGE})*"
LABELED_LOCATOR = rf"\b(?:(?:on|at|see)\s+)?(?:pp?\.|pages?\b)\s*{NUMBER_LIST}\b"
PARENTHETICAL_LOCATOR = re.compile(rf"\s*\(\s*{LABELED_LOCATOR}\s*\)", re.I)
INLINE_LOCATOR = re.compile(rf"(?:\s*[,;:]\s*|\s*){LABELED_LOCATOR}", re.I)
# A bare page list can follow an imprint/date. Unlabeled spans after a title or
# issue may also be pagination. Four-digit year spans are bibliographic data.
SHORT_SPAN = r"[1-9][0-9]{0,2}\s*[-–—]\s*[0-9]{1,3}"
EDITION_LOCATOR = re.compile(
    rf"(?:(?<=\))\s*[,;:]\s*(?![12][0-9]{{3}}\b){NUMBER_LIST}|[,;:]\s*{SHORT_SPAN})(?=\s*(?:[.;]|$))", re.I)


def required(data, key, pattern=None):
    value = data.get(key)
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"missing or empty {key}")
    value = value.strip()
    if pattern and not pattern.fullmatch(value):
        raise ValueError(f"invalid {key}: {value!r}")
    return value


def integer(data, key):
    value = data.get(key)
    if type(value) is not int or value < 1:
        raise ValueError(f"{key} must be a positive integer")
    return value


def page_number(value, label="Baughman"):
    pages = str(value).strip()
    for reference in pages.split(","):
        match = PAGE.fullmatch(reference.strip())
        if not match:
            raise ValueError(f"invalid {label} page reference: {value!r}")
        first, last = match.groups()
        if last:
            # Shortened ends retain digits from the start: 301–02 ends at 302.
            if last.startswith("0") and len(last) >= len(first):
                raise ValueError(f"invalid {label} page reference: {value!r}")
            end = first[:max(0, len(first) - len(last))] + last
            if int(end) < int(first):
                raise ValueError(f"reversed {label} page reference: {value!r}")
    return int(pages) if pages.isdecimal() else pages


def related_motifs(value):
    if not isinstance(value, str):
        raise ValueError("relatedMotifs must contain one comparison per line")
    result = []
    for line in value.splitlines():
        if not line.strip():
            continue
        parts = [part.strip() for part in line.split("|", 3)]
        if len(parts) != 4 or not parts[2].startswith("Baughman p. "):
            raise ValueError(f"invalid related motif: {line!r}")
        code, label, pages, comparison = parts
        degree, stop, note = comparison.partition(". ")
        if not MOTIF.fullmatch(code) or not all((label, degree, stop, note)):
            raise ValueError(f"invalid related motif: {line!r}")
        result.append(dict(code=code, motif=label, bp=page_number(pages.removeprefix("Baughman p. ")),
                           degree=degree, note=note))
    return result


def public_story(data):
    story = dict(id=required(data, "storyId", SLUG), title=required(data, "title"))
    if data.get("publicationYear") is not None:
        story["year"] = integer(data, "publicationYear")
    story["edition"] = required(data, "sourceEdition")
    for source, target in (("commentaryUrl", "commentary"), ("sourceUrl", "source")):
        if data.get(source):
            url = required(data, source)
            parts = urlsplit(url)
            if parts.scheme not in ("http", "https") or not parts.hostname or parts.username is not None:
                raise ValueError(f"invalid public URL in {source}")
            story[target] = url
    return story


def public_occurrence(data, story_id):
    entry = dict(slug=required(data, "slug", SLUG), story=story_id, title=required(data, "scene"),
                 incident=required(data, "incident"), code=required(data, "motifId", MOTIF),
                 motif=required(data, "motifLabel"), bp=page_number(data.get("baughmanPages")),
                 pages=required(data, "storyPages"), degree=required(data, "degree"),
                 note=data.get("note") or "", sequence=integer(data, "sequence"))
    if not isinstance(entry["note"], str):
        raise ValueError("note must be text")
    page_number(entry["pages"], "story")
    parallels = related_motifs(data.get("relatedMotifs") or "")
    if parallels:
        entry["parallels"] = parallels
    return entry


def public_catalog(catalog):
    """Remove private locators from a verification catalog without reordering it."""
    def project(value):
        if isinstance(value, list):
            return [project(item) for item in value]
        if not isinstance(value, dict):
            return value
        result = {}
        for key, item in value.items():
            if key in ("bp", "pages"):
                continue
            if key in ("edition", "note"):
                item = INLINE_LOCATOR.sub("", PARENTHETICAL_LOCATOR.sub("", item)).strip()
                if key == "edition":
                    item = EDITION_LOCATOR.sub("", item)
                else:
                    item = item.replace("Baughman gives the death-dealing glance on this page.",
                                        "Baughman also records the death-dealing glance.")
            result[key] = project(item)
        return result

    return {key: project(catalog[key]) for key in ("stories", "occurrences")}


def export(payload, *, with_locators=False):
    if isinstance(payload, dict):
        paging = payload.get("pagingMetadata") or {}
        if paging.get("hasNext") or (paging.get("offset") or 0) > 0:
            raise ValueError("incomplete query response; combine dataItems from all pages")
        payload = payload.get("dataItems")
    if not isinstance(payload, list):
        raise ValueError("expected a list of Wix items or an object containing dataItems")

    stories, occurrences = {}, {}
    for index, item in enumerate(payload, 1):
        if not isinstance(item, dict) or not isinstance(item.get("data"), dict):
            raise ValueError(f"item {index} has no Wix data object")
        data = item["data"]
        if data.get("editorialStatus") != "Reviewed":
            continue
        try:
            story = public_story(data)
            if stories.setdefault(story["id"], story) != story:
                raise ValueError(f"inconsistent story metadata for {story['id']}")
            entry = public_occurrence(data, story["id"])
            if entry["slug"] in occurrences:
                raise ValueError(f"duplicate occurrence slug {entry['slug']}")
            occurrences[entry["slug"]] = entry
        except ValueError as error:
            raise ValueError(f"item {item.get('id', index)}: {error}") from error

    def title_key(story):
        return (re.sub(r"^(?:a|an|the) ", "", story["title"].casefold()), story["id"])

    ordered = sorted(stories.values(), key=title_key)
    rank = {s["id"]: i for i, s in enumerate(ordered)}
    entries = sorted(occurrences.values(), key=lambda o: (rank[o["story"]], o["sequence"], o["slug"]))
    catalog = dict(stories=ordered, occurrences=entries)
    return catalog if with_locators else public_catalog(catalog)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Export reviewed Wix motif entries.")
    parser.add_argument("--with-locators", action="store_true",
                        help="include private source pagination for verification")
    args = parser.parse_args()
    try:
        catalog = export(json.load(sys.stdin), with_locators=args.with_locators)
    except ValueError as exc:
        sys.exit(f"Cannot export catalog: {exc}")
    print(json.dumps(catalog, ensure_ascii=False, indent=2))
