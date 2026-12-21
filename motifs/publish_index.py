"""Build the public index from one consistent snapshot of Wix and the editorial register."""

import argparse
from collections import defaultdict
from html import escape
import json
from pathlib import Path
import re
import sys
from tempfile import TemporaryDirectory
from urllib.parse import quote, urlsplit

import export_catalog as ex

ROOT = Path(__file__).resolve().parent
BASE = 'https://mumbrumber101-hub.github.io/concepts222/motifs/'
BEGIN, END = '<!-- STATIC_DIRECTORY -->', '<!-- END_STATIC_DIRECTORY -->'


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def encode(value):
    return json.dumps(value, ensure_ascii=False, indent=2) + '\n'


def public_url(value, key):
    parts = urlsplit(value)
    if parts.scheme != 'https' or not parts.hostname or parts.username is not None:
        raise ValueError(f'invalid public {key} URL: {value}')
    return value


def published_forms(data):
    forms = data.get('publicationVariants')
    if forms is None:
        return []
    if not isinstance(forms, list):
        raise ValueError('publicationVariants must be an array')
    output = []
    seen = set()
    for form in forms:
        if not isinstance(form, dict) or form.get('type') not in {'publication', 'translation'}:
            raise ValueError('expected a documented publication or translation title')
        title = ex.required(form, 'title')
        key = (title.casefold(),form['type'])
        if key in seen:
            raise ValueError(f'duplicate publication form: {title}')
        seen.add(key)
        item = dict(title=title, type=form['type'], source=public_url(ex.required(form,'source'),'title source'))
        if form.get('citation'):
            item['citation'] = ex.public_note(form,'citation')
        output.append(item)
    return output


def title_records(rows):
    if not isinstance(rows, list) or not rows:
        raise ValueError('expected a complete Wix title item list')
    titles, variants, statuses = {}, {}, {}
    for row in rows:
        sid = ex.required(row, 'id', ex.SLUG)
        data = row['data']
        if sid in titles or sid in variants:
            raise ValueError(f'duplicate title ID: {sid}')
        story = dict(id=sid, title=ex.required(data, 'title'), workType=ex.required(data, 'workType'),
                     edition=(data.get('edition') or '').strip())
        filing_title = 'The Ninety-Ninth Cubicle' if sid == 'the-99th-cubicle' else story['title']
        story['sortTitle'] = re.sub(r'^(?:a|an|the)\s+', '', filing_title, flags=re.I)
        if data.get('publicationYear') is not None:
            story['year'] = ex.integer(data, 'publicationYear')
        if data.get('firstPublication'):
            story['firstPublication'] = data['firstPublication'].strip()
        for cms, key in [('sourceUrl', 'source'), ('commentaryUrl', 'commentary')]:
            if data.get(cms):
                story[key] = public_url(data[cms], cms)
        if data.get('titleParts'):
            parts = []
            for part in data['titleParts']:
                if not isinstance(part.get('text'), str) or not part['text'] or type(part.get('italic', False)) is not bool:
                    raise ValueError(f'invalid title markup for {sid}')
                parts.append(ex.pick(part, ('text', 'italic')))
            if ''.join(p['text'] for p in parts) != story['title']:
                raise ValueError(f'title markup does not reproduce {sid}')
            story['titleParts'] = parts
        forms = published_forms(data)
        if forms:
            story['publicationVariants'] = forms
        for alias in data.get('aliases') or []:
            aid = ex.required(alias, 'id', ex.SLUG)
            if aid == sid or aid in variants or aid in titles:
                raise ValueError(f'duplicate working title: {aid}')
            a = {'id': aid, 'title': ex.required(alias, 'title')}
            story.setdefault('variants', []).append(a)
            variants[aid] = dict(a, story=sid)
        titles[sid] = story
        statuses[sid] = (data.get('readingStatus'), data.get('scopeNote') or '')
    return ex.checked_public(titles), list(variants.values()), statuses


def inventory_for_titles(items, titles, variants):
    by_id = {i['id']: dict(i) for i in items}
    for story in titles.values():
        row = by_id.setdefault(story['id'], {'id':story['id']})
        row.update(title=story['title'], url=story.get('commentary', ''))
    current_variants = {v['id'] for v in variants}
    for sid in list(by_id):
        if by_id[sid].get('sameAs') and sid not in current_variants:
            del by_id[sid]
    for v in variants:
        by_id[v['id']] = dict(id=v['id'], title=v['title'],
                               url=titles[v['story']].get('commentary', ''), sameAs=v['story'])
    return list(by_id.values())


def add_summaries(catalog, coverage, statuses):
    for story in catalog['stories']:
        sid = story['id']
        r = coverage['reviews'].get(sid)
        status, scope = statuses[sid]
        expected = 'partial' if r and r.get('partial') else 'complete' if r is not None else 'awaiting'
        if status != expected:
            raise ValueError(f'{sid}: CMS reading status {status!r}, register {expected!r}')
        if expected != 'partial' and scope:
            raise ValueError(f'{sid}: scope note requires a partial reading')
        if r is None:
            story['review'] = {'scenes':0, 'awaiting':True}
            continue
        summary = {'scenes':len(r['scenes'])}
        if expected == 'partial':
            summary['partial'] = True
            if not scope:
                raise ValueError(f'{sid}: missing scope of partial reading')
            r['scopeNote'] = summary['scopeNote'] = scope
        story['review'] = summary


def validate_scene_numbers(slug, code, numbers, scenes):
    if not numbers or any(type(n) is not int or not 1 <= n <= len(scenes) for n in numbers):
        raise ValueError(f'{slug}: invalid scene for {code}')
    if numbers != sorted(set(numbers)):
        raise ValueError(f'{slug}: expected distinct scenes in narrative order')
    for n in numbers:
        if {'code': code, 'decision': 'accepted'} not in scenes[n-1]['codeDecisions']:
            raise ValueError(f'{slug}: {code} is not accepted in target scene {n}')


def attach_scene_links(catalog, coverage, mapping):
    seen = set()
    for o in catalog['occurrences']:
        slug = o['slug']
        o.pop('sceneNumber', None)
        o.pop('sceneNumbers', None)
        parallels = {ref['code']: ref for ref in o.get('parallels', [])}
        for ref in parallels.values():
            ref.pop('sceneNumbers', None)
        if slug not in mapping:
            continue
        target = mapping[slug]
        related_targets = {}
        if isinstance(target, dict):
            if set(target) != {'primary', 'parallels'} or not isinstance(target['parallels'], dict):
                raise ValueError(f'{slug}: invalid assignment scene map')
            related_targets = target['parallels']
            target = target['primary']
        multiple = isinstance(target, list)
        numbers = target if multiple else [target]
        if multiple and len(numbers) < 2:
            raise ValueError(f'{slug}: use a single number for one primary scene')
        scenes = coverage['reviews'][o['story']]['scenes']
        validate_scene_numbers(slug, o['code'], numbers, scenes)
        o['sceneNumbers' if multiple else 'sceneNumber'] = target
        for code, related_numbers in related_targets.items():
            if code not in parallels or not isinstance(related_numbers, list):
                raise ValueError(f'{slug}: invalid scene map for related motif {code}')
            validate_scene_numbers(slug, code, related_numbers, scenes)
            parallels[code]['sceneNumbers'] = related_numbers
        seen.add(slug)
    stale = mapping.keys() - seen
    if stale:
        raise ValueError(f'scene links have {len(stale)} unknown occurrences')


def publication_matcher():
    source = (ROOT/'bibliography.js').read_text(encoding='utf-8')
    names, _ = json.JSONDecoder().raw_decode(source.split('const namedPublications = ', 1)[1])
    return re.compile(r'(?<!\w)(?:' + '|'.join(map(re.escape,names)) + r')(?=\s*(?:[,.;:(]|\d|$))')


def format_publication(value, matcher):
    parts, start = [], 0
    for match in matcher.finditer(value):
        parts.extend([escape(value[start:match.start()]), '<cite>'+escape(match.group())+'</cite>'])
        start = match.end()
    return ''.join(parts) + escape(value[start:])


def marked_text(value):
    return escape(re.sub(r"'(?=\w)|(?<=\w)'$", '’', value))


def formatted_title(s):
    parts = s.get('titleParts', [{'text':s['title']}])
    title = ''.join(('<i>'+marked_text(p['text'])+'</i>') if p.get('italic') else marked_text(p['text']) for p in parts)
    if s['workType'].lower() in {'chapbook','book','novel','collection','anthology','novella-book'}:
        return '<cite>'+title+'</cite>'
    return '“'+title+'”'


def assignment_notes(occurrence):
    notes = {g['code']: g['text'] for g in occurrence.get('assignmentGlosses', [])}
    if occurrence.get('publicGloss'):
        notes.setdefault(occurrence['code'], occurrence['publicGloss'])
    return notes


def static_readings(catalog):
    by_story = defaultdict(list)
    for row in catalog['occurrences']:
        by_story[row['story']].append(row)
    directory, sections = [], []
    matcher = publication_matcher()
    for s in catalog['stories']:
        sid = s['id']
        label = formatted_title(s)
        scope = s['review'].get('scopeNote')
        partial = ' · Partial reading. '+escape(scope) if scope else ''
        directory.append(f'<li><a href="readings.html#{sid}">{label}</a>{partial}</li>')
        parts = [f'<section id="{sid}"><h2>{label}</h2>']
        citation_text = ' '.join(dict.fromkeys(x for x in (s.get('firstPublication'),s.get('edition')) if x))
        if citation_text:
            citation = format_publication(citation_text, matcher)
            if s.get('source'):
                citation = f'<a href="{escape(s["source"],quote=True)}">{citation}</a>'
            parts.append(f'<p>{citation}</p>')
        for form in s.get('publicationVariants', []):
            kind = 'Published as' if form['type']=='publication' else 'Translated as'
            source = escape(form.get('citation') or 'Source')
            parts.append(f'<p>{kind} “{marked_text(form["title"])}” · <a href="{escape(form["source"],quote=True)}">{source}</a></p>')
        if scope:
            parts.append('<p><strong>Partial reading.</strong> '+escape(scope)+'</p>')
        links = [f'<a href="./#story/{sid}">Interactive reading</a>']
        if s.get('commentary'):
            links.append(f'<a href="{escape(s["commentary"],quote=True)}">Story commentary</a>')
        parts.append('<p>'+' · '.join(links)+'</p><ol>')
        for o in by_story[sid]:
            notes = assignment_notes(o)
            lines = []
            for ref in (o,*o.get('parallels',[])):
                line = f'{escape(ref["code"])} · {escape(ref["motif"])} ({escape(ref["degree"])})'
                if ref['code'] in notes:
                    line += '<br>'+escape(notes[ref['code']])
                numbers = ref.get('sceneNumbers', []) or ([ref['sceneNumber']] if 'sceneNumber' in ref else [])
                if numbers:
                    line += '<br>'+' · '.join(
                        f'<a href="coverage.html#scene-{sid}-{n}">Reading scene {n}</a>'
                        for n in numbers)
                lines.append(line)
            if o.get('supportingEdition'):
                w = o['supportingEdition']
                edition = '<strong>Edition for this scene</strong> · '+format_publication(w['citation'],matcher)
                if w.get('note'):
                    edition += ' '+format_publication(w['note'],matcher)
                lines.append(edition)
            parts.append(f'<li id="entry-{o["slug"]}"><strong>{escape(o["title"])}</strong><br>'+'<br>'.join(lines)+'</li>')
        parts.append('</ol><p><a href="./#titles">Title directory</a></p></section>')
        sections.append('\n'.join(parts))
    page = '''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><title>Story readings | Folklore Motif Index</title><style>body{max-width:46rem;margin:2rem auto;padding:0 1.2rem;font:1.1rem/1.5 Georgia,serif;color:#243129;background:#fcfaf4}h2{font-weight:normal}section{border-top:1px solid #b3b8aa;margin:2rem 0}a{color:#284a3f}li{margin:.55rem 0}</style></head><body><header><a href="./">The Motif Index</a></header><main><h1>Story readings</h1>'''
    return '<ul class="static-directory">\n'+'\n'.join(directory)+'\n</ul>', page+'\n'.join(sections)+'</main></body></html>\n'


def static_family(catalog, letter, name):
    """Update the two historical family URLs, including bookmarks into their readings."""
    stories = {s['id']: s for s in catalog['stories']}
    groups = defaultdict(lambda: defaultdict(list))
    labels = {}
    for occurrence in catalog['occurrences']:
        for ref in (occurrence, *occurrence.get('parallels', [])):
            code = ref['code']
            if code.startswith(letter):
                labels.setdefault(code, ref['motif'])
                groups[code][occurrence['story']].append((occurrence, ref))

    def counted(count, noun):
        return f'{count:,} {noun}' + ('' if count == 1 else 's')

    works = {sid for by_story in groups.values() for sid in by_story}
    reading_count = sum(len(pairs) for by_story in groups.values() for pairs in by_story.values())
    summary = ' · '.join([counted(len(groups), 'code'), counted(reading_count, 'reading'), counted(len(works), 'work')])
    page = [f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,follow">
<title>{escape(name)} · Arrive at Easterwine</title>
<link rel="stylesheet" href="reader.css?v=7"><script defer src="legacy-reading.js?v=2"></script>
</head><body><main class="bound"><header class="detailhead">
<h1>{escape(name)}</h1><p class="detailmeta">{summary}</p>
<nav class="motif-returns" aria-label="Index navigation">
<a class="textlink" id="directory" href="./#motifs?letter={quote(letter, safe='')}">Motif directory</a>
<a class="textlink" id="stories" href="./#titles">Story titles</a>
<a class="textlink" href="readings.html">All story readings</a>
</nav></header>''']
    anchored_stories = set()
    # Split digits so Q500 precedes Q502.1, and both precede Q520.
    for code in sorted(groups, key=lambda c: [int(n) if n.isdigit() else n for n in re.split(r'(\d+)', c)]):
        code_html = escape(code)
        by_story = groups[code]
        readings = counted(sum(len(pairs) for pairs in by_story.values()), 'reading')
        work_count = counted(len(by_story), 'work')
        page.append(f'<details class="family-readings"><summary class="code-heading" id="motif-{code_html}">'
                    f'<h2><span class="code">{code_html}</span> <span class="code-name">{escape(labels[code])}</span></h2></summary>'
                    f'<p class="reading-meta"><span class="metadata">{readings} · {work_count}</span> '
                    f'<a class="code-permalink" href="./#motif/{quote(code, safe="")}">Open code page</a></p>'
                    '<div class="compareGroups">')
        for sid, pairs in by_story.items():
            story_fragment = quote(sid, safe='')
            anchor = '' if sid in anchored_stories else f' id="story-{escape(sid)}"'
            anchored_stories.add(sid)
            story = stories[sid]
            page.append(f'<article class="compare"><h3><a{anchor} href="readings.html#{story_fragment}">'
                        f'{formatted_title(story)}</a></h3>')
            if story['review'].get('scopeNote'):
                page.append('<p class="metadata">Partial reading. '+escape(story['review']['scopeNote'])+'</p>')
            for occurrence, ref in pairs:
                slug = occurrence['slug']
                grade = escape(ref['degree']) + (' · Related motif' if ref is not occurrence else '')
                page.append(f'<div class="compareinc"><a id="reading-{escape(slug)}-{code_html}" '
                            f'href="readings.html#entry-{quote(slug, safe="")}">'
                            f'{escape(occurrence["title"])}</a><span class="degree">{grade}</span>')
                note = assignment_notes(occurrence).get(code)
                if note:
                    page.append(f'<p class="gloss">{escape(note)}</p>')
                numbers = ref.get('sceneNumbers', []) or ([ref['sceneNumber']] if 'sceneNumber' in ref else [])
                if numbers:
                    links = [f'<a href="coverage.html#scene-{story_fragment}-{n}">Reading scene {n}</a>' for n in numbers]
                    page.append('<div class="actions">'+' '.join(links)+'</div>')
                page.append('</div>')
            page.append('</article>')
        page.append('</div></details>')
    page.append('</main></body></html>')
    return '\n'.join(page) + '\n'


def build(titles_path, occurrences_path, register_path, output):
    if bool(occurrences_path) != bool(register_path):
        raise ValueError('supply both private inputs for a whole-corpus publication')
    titles, variants, states = title_records(read(titles_path))
    if occurrences_path:
        register = read(register_path)
        register['titleVariants'] = variants
        register['inventory'] = inventory_for_titles(register['inventory'], titles, variants)
        coverage = ex.public_coverage(register)
        catalog = ex.export(read(occurrences_path), title_metadata=titles)
    else:
        current = read(output/'catalog.json')
        coverage = read(output/'coverage.json')
        if set(titles) - {i['id'] for i in coverage['inventory']}:
            raise ValueError('new titles require a full build with the reading register')
        if {s['id'] for s in current['stories']} - titles.keys():
            raise ValueError('title snapshot omits published works')
        catalog = {'stories': list(titles.values()), 'occurrences':current['occurrences']}
        coverage['inventory'] = inventory_for_titles(coverage['inventory'], titles, variants)
    catalog['stories'].sort(key=lambda s:(s['sortTitle'].casefold(), s['id']))
    ranks = {s['id']:i for i,s in enumerate(catalog['stories'])}
    catalog['occurrences'].sort(key=lambda o:(ranks[o['story']],o['sequence'],o['slug']))
    add_summaries(catalog,coverage,states)
    attach_scene_links(catalog,coverage,read(ROOT/'occurrence-scenes.json'))
    ex.checked_public(catalog)
    ex.checked_public(coverage)
    directory, text = static_readings(catalog)
    template = (ROOT/'index.html').read_text(encoding='utf-8')
    if template.count(BEGIN)!=1 or template.count(END)!=1:
        raise ValueError('title directory markers missing')
    before = template.split(BEGIN)[0]
    after = template.split(END)[1]
    compact_coverage = json.dumps(coverage, ensure_ascii=False, separators=(',', ':')) + '\n'
    payloads = {'catalog.json':encode(catalog),'coverage.json':compact_coverage,
                'title-variants.json':encode(variants),'readings.html':text,
                'rewards.html':static_family(catalog, 'Q', 'Rewards and punishments'),
                'society.html':static_family(catalog, 'P', 'Society'),
                'index.html':before+BEGIN+'\n'+directory+'\n'+END+after}
    output.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(dir=output) as stage:
        for name, content in payloads.items():
            (Path(stage)/name).write_text(content,encoding='utf-8')
        for name in payloads:
            (Path(stage)/name).replace(output/name)
    return catalog,coverage


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--titles',required=True,type=Path)
    cli.add_argument('--occurrences',type=Path)
    cli.add_argument('--register',type=Path)
    cli.add_argument('--output',type=Path,default=ROOT)
    args=cli.parse_args()
    try:build(args.titles,args.occurrences,args.register,args.output)
    except (ValueError,KeyError,OSError) as err:sys.exit(f'Cannot build motif index: {err}')
