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
from pathlib import Path
from urllib.parse import urlsplit


TITLE_VARIANTS = json.loads(Path(__file__).with_name("title-variants.json").read_text(encoding="utf-8"))


SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
GENERIC_HEADING = re.compile(r"(?:occurrence|scene|incident|entry)(?:[\s#]*\d+)?", re.I)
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


def public_note(obj, key):
    value = required(obj, key)
    if len(value) > 700:
        raise ValueError(f"{key} is longer than a short reader-facing note")
    return value


def occurrence_notes(data, entry, parallels):
    witness = data.get("supportingEdition")
    if witness is not None:
        if not isinstance(witness, dict):
            raise ValueError("supportingEdition must contain a publication citation")
        edition = {"citation": public_note(witness, "citation")}
        if witness.get("note"):
            edition["note"] = public_note(witness, "note")
        entry["supportingEdition"] = edition
    glosses = data.get("assignmentGlosses")
    if glosses is None:
        return
    if not isinstance(glosses, list):
        raise ValueError("assignmentGlosses must be an array")
    assigned = {entry["code"], *(ref["code"] for ref in parallels)}
    notes = {}
    for item in glosses:
        if not isinstance(item, dict):
            raise ValueError("expected a code and a reader-facing explanation")
        code = required(item, "code", MOTIF)
        if code not in assigned or code in notes:
            raise ValueError(f"unassigned or repeated gloss code: {code}")
        notes[code] = public_note(item, "text")
    if notes:
        entry["assignmentGlosses"] = [{"code": code, "text": text} for code, text in notes.items()]


def public_occurrence(data, story_id):
    entry = dict(slug=required(data, "slug", SLUG), story=story_id, title=required(data, "scene"),
                 incident=required(data, "incident"), code=required(data, "motifId", MOTIF),
                 motif=required(data, "motifLabel"), bp=page_number(data.get("baughmanPages")),
                 pages=required(data, "storyPages"), degree=required(data, "degree"),
                 note=data.get("note") or "", sequence=integer(data, "sequence"))
    if not isinstance(entry["note"], str):
        raise ValueError("note must be text")
    if data.get("publicGloss"):
        entry["publicGloss"] = public_note(data, "publicGloss")
    if "publicOccurrenceHeading" in data:
        entry["publicOccurrenceHeading"] = data["publicOccurrenceHeading"]
    page_number(entry["pages"], "story")
    parallels = related_motifs(data.get("relatedMotifs") or "")
    if parallels:
        entry["parallels"] = parallels
    occurrence_notes(data, entry, parallels)
    return entry


def public_edition(value):
    """Keep the publication citation and omit information about the reading copy."""
    value = INLINE_LOCATOR.sub("", PARENTHETICAL_LOCATOR.sub("", value))
    value = EDITION_LOCATOR.sub("", value).strip()
    if re.search(r"private|research transcription|The Books of Sand|typescript|unpublished|reading copy|manuscript", value, re.I):
        published = re.search(r"\bFirst published\b", value, re.I)
        if not published:
            return ""
        value = value[published.start():]
    return re.split(r"\s+(?:Read in|Text checked in|Checked (?:in|against)|Read from)\b", value, maxsplit=1, flags=re.I)[0].strip()


def edition_link(url):
    """Return a verified public edition link without page locators or access tokens."""
    parts = urlsplit(url or "")
    if (parts.scheme, parts.netloc, parts.path) == ("https", "fanac.org", "/fanzines/is/is_5_collins_tom_1972_saps_100_us.pdf"):
        return "https://fanac.org" + parts.path
    if parts.scheme == "https" and parts.hostname == "archive.org":
        match = re.match(r"^/details/([A-Za-z0-9_.%-]+)(?:/|$)", parts.path)
        if match:
            return "https://archive.org/details/" + match[1]
    return None


def pick(record, keys):
    return {key: record[key] for key in keys if key in record}


def checked_public(record):
    """Stop a release if publication text contains an evidence locator or private link."""
    banned = re.compile(r"(?:\b(?:private reading copy|research transcription|reading witness|library_file_id)\b"
                        r"|/page/(?:n?\d+)|[#?&]page=\d+|(?:sandbox|file|oai-library):"
                        r"|https?://(?:drive\.google\.com|chatgpt\.com/library)|" + LABELED_LOCATOR + ")", re.I)
    def check(value):
        if isinstance(value, dict):
            for item in value.values():
                check(item)
        elif isinstance(value, list):
            for item in value:
                check(item)
        elif isinstance(value, str) and banned.search(value):
            raise ValueError("private source or page locator found in the public export")
    check(record)
    return record


def public_catalog(catalog, *, title_metadata=None):
    """Export the public story and motif fields. Keep evidence fields private."""
    stories = []
    unpublished = set()
    for original in catalog["stories"]:
        if title_metadata is not None:
            story = dict(title_metadata[original["id"]])
            if not story["edition"] and not story.get("firstPublication"):
                unpublished.add(story["id"])
            stories.append(story)
            continue
        story = pick(original, ("id", "title", "year", "commentary"))
        story["edition"] = public_edition(original.get("edition", ""))
        if not story["edition"]:
            unpublished.add(story["id"])
        source = edition_link(original.get("source"))
        if source and story["edition"]:
            story["source"] = source
        stories.append(story)

    # The public index contains identifying fields and classifications only.
    # An incident narrative or comparison note belongs in the editorial record.
    reference_keys = ("code", "motif", "degree")
    entries = []
    for row in catalog["occurrences"]:
        entry = pick(row, ("slug", "story", "title", "sequence", "publicGloss", "assignmentGlosses", "supportingEdition", *reference_keys))
        if row.get("parallels"):
            entry["parallels"] = [pick(ref, reference_keys) for ref in row["parallels"]]
        if (row["story"] in unpublished or "publicOccurrenceHeading" in row
                or GENERIC_HEADING.fullmatch(row["title"])):
            heading = row.get("publicOccurrenceHeading")
            if (not isinstance(heading, str) or not heading.strip()
                    or len(heading) > 64 or len(heading.split()) > 10
                    or not re.fullmatch(r"[\w ’‘“”'(),./:?!–-]+", heading)
                    or GENERIC_HEADING.fullmatch(heading.strip())):
                raise ValueError(f"{row['slug']} needs a short publicOccurrenceHeading describing the event")
            entry["title"] = heading.strip()
        entries.append(entry)
    if title_metadata is None:
        for variant in TITLE_VARIANTS:
            for story in stories:
                if story["id"] == variant["story"]:
                    story.setdefault("variants", []).append(pick(variant, ("id", "title")))
    return checked_public({"stories": stories, "occurrences": entries})


def public_coverage(register, classifications=None):
    """Project the reading register and any audited, per-code classifications."""
    import hashlib

    def fingerprint(fields):
        data = json.dumps(fields, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        return hashlib.sha256(data).hexdigest()

    if classifications is None:
        audit_path = Path(__file__).with_name("scene-classifications.json")
        classifications = json.loads(audit_path.read_text(encoding="utf-8")) if audit_path.exists() else {}
    if not isinstance(classifications, dict):
        raise ValueError("expected motif classifications grouped by story")

    result = pick(register, ("inventorySource", "inventoryAsOf"))
    result["inventory"] = [pick(item, ("id", "title", "url")) for item in register["inventory"]]
    by_id = {item["id"]: item for item in result["inventory"]}
    for variant in register.get("titleVariants", TITLE_VARIANTS):
        item = by_id.get(variant["id"])
        if item is not None:
            target = by_id[variant["story"]]
            if item["id"] in register["reviews"] or item["title"] != variant["title"]:
                raise ValueError("working title conflicts with the reading register")
            item.update(sameAs=target["id"], url=target.get("url", ""))
    collection = register["collection"]
    result["collection"] = {"title": collection["title"], "edition": public_edition(collection["edition"]),
                            "queue": [pick(item, ("id", "title")) for item in collection["queue"]]}
    result["reviews"] = {}
    code_in_text = re.compile(r"(?<![\w.])" + MOTIF.pattern + r"(?![\w(])")
    for slug, original in register["reviews"].items():
        edition = public_edition(original.get("edition", ""))
        audit = classifications.get(slug)
        if slug in classifications and (not isinstance(audit, list) or len(audit) != len(original["scenes"])):
            raise ValueError(f"{slug}: classifications do not match the scene count")
        scenes = []
        for number, row in enumerate(original["scenes"], 1):
            # Only a separately edited heading can become a public scene label.
            # Legacy records and works without a public edition use scene order.
            event = f"Scene {number}"
            caption = row.get("publicLabel") if edition else None
            if caption:
                if not isinstance(caption, str) or len(caption) > 64 or len(caption.split()) > 10:
                    raise ValueError("public scene label must be a short heading")
                if not re.fullmatch(r"[\w ’‘“”'(),/:–-]+", caption) or not caption.strip():
                    raise ValueError("invalid public scene label")
                event = caption.strip()
            if row["decision"] not in {"accepted", "open", "rejected"}:
                raise ValueError("invalid scene decision")
            codes = list(dict.fromkeys(code_in_text.findall(row["reason"])))
            if not all(MOTIF.fullmatch(code) for code in codes):
                raise ValueError("invalid public motif code")
            decisions = row.get("codeDecisions")
            location = f"{slug}, scene {number}"
            if audit is not None:
                entry = audit[number - 1]
                if not isinstance(entry, dict) or entry.get("sceneKey") != fingerprint([event, row["decision"], codes]):
                    raise ValueError(f"{location}: classifications do not match the current public scene")
                if "editorialKey" in entry and entry["editorialKey"] != fingerprint([row["event"], row["decision"], row["reason"]]):
                    raise ValueError(f"{location}: editorial scene changed since classifications were checked")
                if not isinstance(entry.get("codes"), list) or (decisions is not None and decisions != entry["codes"]):
                    raise ValueError(f"{location}: conflicting or missing classifications")
                decisions = entry["codes"]
            if decisions is None:
                decisions = [{"code": code, "decision": "considered"} for code in codes]
            if (not isinstance(decisions, list)
                    or any(not isinstance(item, dict) or set(item) != {"code", "decision"}
                           or item["decision"] not in ("accepted", "considered", "setAside")
                           for item in decisions)
                    or [item["code"] for item in decisions] != codes):
                raise ValueError(f"{location}: invalid or out-of-order per-code classifications")
            scenes.append({"event": event, "decision": row["decision"], "codes": codes, "codeDecisions": decisions})
        result["reviews"][slug] = {"scenes": scenes}
        if original.get("publicScopeNote"):
            if not original.get("partial") or len(original["publicScopeNote"]) > 300:
                raise ValueError("scope note requires a partial reading and a short public explanation")
            result["reviews"][slug]["scopeNote"] = original["publicScopeNote"]
        # A register rebuilt from the nine-column scene CSV carries its scope in the reading note.
        if original.get("partial", original.get("secondRead", "").startswith("Partial reading. ")) is True:
            result["reviews"][slug]["partial"] = True
    return checked_public(result)


def export(payload, *, with_locators=False, title_metadata=None):
    if with_locators and title_metadata is not None:
        raise ValueError("use the original occurrence metadata for a private locator export")
    if isinstance(payload, dict):
        paging = payload.get("pagingMetadata") or {}
        if paging.get("hasNext") or (paging.get("offset") or 0) > 0:
            raise ValueError("incomplete query response; combine dataItems from all pages")
        payload = payload.get("dataItems")
    if not isinstance(payload, list):
        raise ValueError("expected a list of Wix items or an object containing dataItems")

    stories = dict(title_metadata or {})
    occurrences = {}
    for index, item in enumerate(payload, 1):
        if not isinstance(item, dict) or not isinstance(item.get("data"), dict):
            raise ValueError(f"item {index} has no Wix data object")
        data = item["data"]
        if data.get("editorialStatus") != "Reviewed":
            continue
        try:
            if title_metadata is None:
                story = public_story(data)
                if stories.setdefault(story["id"], story) != story:
                    raise ValueError(f"inconsistent story metadata for {story['id']}")
                sid = story["id"]
            else:
                sid = required(data, "storyId", SLUG)
                if sid not in title_metadata:
                    raise ValueError(f"missing title record for {sid}")
            entry = public_occurrence(data, sid)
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
    return catalog if with_locators else public_catalog(catalog, title_metadata=title_metadata)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Export reviewed Wix motif entries.")
    parser.add_argument("--with-locators", action="store_true",
                        help="include private source pagination for verification")
    parser.add_argument("--coverage", action="store_true", help="export the public reading register")
    args = parser.parse_args()
    if args.coverage and args.with_locators:
        parser.error("--coverage accepts only the public register format")
    try:
        payload = json.load(sys.stdin)
        catalog = public_coverage(payload) if args.coverage else export(payload, with_locators=args.with_locators)
    except ValueError as exc:
        sys.exit(f"Cannot export catalog: {exc}")
    print(json.dumps(catalog, ensure_ascii=False, indent=2))
