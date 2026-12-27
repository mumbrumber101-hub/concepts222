"""Check a built release without network access or access to the editorial files."""
import argparse
from collections import Counter, defaultdict
from itertools import combinations
import json
from pathlib import Path
import sys

from publish_index import (ROOT, assignment_notes, static_family, static_readings,
                           validate_scene_numbers, BEGIN, END)
from export_catalog import checked_public

GRADES = {'Broad heading': 1, 'Analogue': 2, 'Close parallel': 3}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def unique(items, key):
    index = {item[key]: item for item in items}
    require(len(index) == len(items), f'duplicate {key}')
    return index


def references(o):
    return [o, *o.get('parallels', [])]


def selections(folder):
    source = (folder/'selections.js').read_text(encoding='utf-8')
    return json.loads(source.split('window.MotifSelections = ', 1)[1].strip().removesuffix(';'))


def check(folder, previous):
    data = read(folder/'catalog.json')
    coverage = read(folder/'coverage.json')
    checked_public(data)
    checked_public(coverage)
    reviews = coverage['reviews']
    titles = unique(data['stories'], 'id')
    items = unique(data['occurrences'], 'slug')
    require(set(titles) == set(reviews), 'title and reading inventories differ')
    scene_map = read(folder/'occurrence-scenes.json')
    require(scene_map.keys() == items.keys(), 'incomplete or stale scene map')
    strengths = defaultdict(dict)
    close = defaultdict(set)
    stats = Counter()
    for sid, story in titles.items():
        record = story['review']
        require(record['scenes'] == len(reviews[sid]['scenes']), f'{sid}: scene count')
        if record.get('partial'):
            require(record.get('scopeNote'), f'{sid}: missing limits of partial reading')
    for slug, o in items.items():
        sid = o['story']
        mapping = scene_map[slug]
        primary = mapping['primary'] if isinstance(mapping, dict) else mapping
        parallels = mapping['parallels'] if isinstance(mapping, dict) else {}
        refs = unique(references(o), 'code')
        require(set(parallels) == refs.keys() - {o['code']}, f'{slug}: check related scenes')
        notes = assignment_notes(o)
        require(notes.keys() <= refs.keys(), f'{slug}: unassigned explanation')
        for code, ref in refs.items():
            grade = GRADES[ref['degree']]
            strengths[sid][code] = max(grade, strengths[sid].get(code, 0))
            if grade == 3:
                close[code].add(sid)
            if grade == 2:
                require(notes.get(code), f'{slug}: unexplained analogue {code}')
            scenes = ref.get('sceneNumbers') or [ref.get('sceneNumber')]
            validate_scene_numbers(slug, code, scenes, reviews[sid]['scenes'])
            target = primary if ref is o else parallels[code]
            require(scenes == (target if isinstance(target, list) else [target]),
                    f'{slug}: changed scene link for {code}')
            stats.update({'assignments': 1, 'explained': int(bool(notes.get(code))),
                          'links': len(scenes), ref['degree']: 1})
    chosen = set()
    for code, a, b in selections(folder):
        pair = frozenset(items[x]['story'] for x in (a, b))
        require(len(pair) == 2 and pair not in chosen and close[code] == pair,
                f'{code}: review selection')
        left, right = pair
        require(strengths[left].keys() & strengths[right].keys() == {code},
                f'{code}: no longer a single shared code')
        for slug in (a, b):
            entry = items[slug]
            require(assignment_notes(entry).get(code) and
                    any(ref['code'] == code and ref['degree'] == 'Close parallel'
                        for ref in references(entry)), f'{slug}: check selected incident')
        chosen.add(pair)
    for left, right in combinations(strengths.values(), 2):
        common = left.keys() & right.keys()
        if len(common) >= 2:
            stats['ordinaryPairs'] += 1
            stats['broadOnly'] += all(left[c] == right[c] == 1 for c in common)
    if previous:
        old = read(previous/'catalog.json')
        require(set(unique(old['stories'], 'id')) <= titles.keys(), 'lost story permalink')
        require(set(unique(old['occurrences'], 'slug')) <= items.keys(), 'lost incident permalink')
        old_codes = {r['code'] for o in old['occurrences'] for r in references(o)}
        require(old_codes <= set().union(*strengths.values()), 'lost code permalink')
        for sid, review in read(previous/'coverage.json')['reviews'].items():
            require(len(review['scenes']) <= len(reviews[sid]['scenes']), f'{sid}: lost scene')
    index = (folder/'index.html').read_text(encoding='utf-8')
    directory, readings = static_readings(data)
    require(BEGIN+'\n'+directory+'\n'+END in index, 'stale title directory')
    for path, expected in [('readings.html', readings),
                           ('rewards.html', static_family(data, 'Q', 'Rewards and punishments')),
                           ('society.html', static_family(data, 'P', 'Society'))]:
        require((folder/path).read_text(encoding='utf-8') == expected, f'stale {path}')
    stats.update({'works': len(titles), 'entries': len(items), 'selectedPairs': len(chosen),
                  'codes': len(set().union(*strengths.values())),
                  'scenes': sum(len(r['scenes']) for r in reviews.values())})
    return dict(stats)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--folder', type=Path, default=ROOT)
    parser.add_argument('--previous', type=Path, help='Previous public motifs directory')
    args = parser.parse_args()
    try:
        print(json.dumps(check(args.folder, args.previous), indent=2))
    except (KeyError, ValueError, IndexError, OSError) as error:
        sys.exit(f'Check failed: {error}')
