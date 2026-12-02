export async function loadRewards() {
  const response = await fetch('rewards.html', {cache: 'no-cache'});
  if (!response.ok) throw new Error('Rewards and punishments unavailable');
  const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
  const rows = [...doc.querySelectorAll('article[data-story][data-slug][data-code]')].map(el => ({
    story: el.dataset.story,
    slug: el.dataset.slug,
    code: el.dataset.code,
    scenes: el.dataset.scenes.split(',').map(Number),
    title: el.querySelector('h3').textContent,
    motif: el.closest('section').querySelector('[data-label]').textContent,
    degree: el.querySelector('[data-grade]').textContent,
    text: el.querySelector('[data-gloss]').textContent,
    anchor: el.id
  }));
  if (rows.length !== 57) throw new Error('Incomplete reward readings');
  const stories = new Set(rows.map(r => r.story));
  const headings = new Map(rows.map(r => [r.code.toLowerCase(), r.code]));
  const slugs = new Map(rows.map(r => [r.slug, r.anchor]));

  function integrate(catalog) {
    const works = new Set(catalog.stories.map(s => s.id));
    const indexed = new Map(catalog.occurrences.map(o => [o.slug, o]));
    for (const r of rows) {
      const existing = indexed.get(r.slug);
      if (!works.has(r.story) || (existing && existing.story !== r.story)) throw new Error('Unknown reward reference');
    }
    for (const row of rows) {
      const ref = {code: row.code, motif: row.motif, degree: row.degree};
      const gloss = {code: row.code, text: row.text};
      let occurrence = indexed.get(row.slug);
      if (occurrence) {
        if (![occurrence, ...(occurrence.parallels || [])].some(r => r.code === row.code)) {
          (occurrence.parallels ||= []).push(ref);
        }
        if (!(occurrence.assignmentGlosses || []).some(g => g.code === row.code)) {
          (occurrence.assignmentGlosses ||= []).push(gloss);
        }
      } else {
        const sameWork = catalog.occurrences.filter(o => o.story === row.story);
        const later = sameWork.filter(o => (o.sceneNumbers?.[0] || o.sceneNumber || 0) > row.scenes[0])
          .sort((a,b) => a.sequence - b.sequence)[0];
        const sequence = later ? later.sequence : Math.max(0,...sameWork.map(o=>o.sequence)) + 1;
        sameWork.forEach(o => { if (o.sequence >= sequence) o.sequence++; });
        occurrence = {story: row.story, slug: row.slug, title: row.title, sequence, ...ref,
          sceneNumber: row.scenes[0], sceneNumbers: row.scenes, assignmentGlosses: [gloss]};
        catalog.occurrences.push(occurrence);
        indexed.set(row.slug, occurrence);
      }
    }
  }

  function indexGlosses(index, normalize) {
    for (const row of rows) index.set(row.slug, (index.get(row.slug) || '') + ' ' + normalize(row.text));
  }

  function contextualLink(main, route) {
    let anchor = '', target;
    if (route.kind === 'motifs' && route.letter === 'Q') target = main.querySelector('.directory .toolshead > div');
    if (route.kind === 'motif' && headings.has(route.id.toLowerCase())) {
      target = main.querySelector('.detailhead'); anchor = 'motif-' + headings.get(route.id.toLowerCase());
    }
    if (route.kind === 'story' && stories.has(route.id)) {
      target = main.querySelector('.sidebox'); anchor = 'story-' + route.id;
    }
    if (route.kind === 'occurrence' && slugs.has(route.id)) {
      target = main.querySelector('.sidebox'); anchor = slugs.get(route.id);
    }
    const old = main.querySelector('[data-rewards-link]');
    if (!target) { old?.remove(); return; }
    const link = old || document.createElement('a');
    link.className = 'textlink';
    link.dataset.rewardsLink = '';
    link.href = 'rewards.html' + (anchor ? '#' + encodeURIComponent(anchor) : '');
    link.textContent = 'Rewards and punishments';
    if (link.parentElement !== target) target.append(link);
  }
  return {integrate, indexGlosses, contextualLink};
}
