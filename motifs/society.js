// Read the same public, script-free feature that visitors can open directly.
export async function loadSociety() {
  const response = await fetch('society.html', {cache: 'no-cache'});
  if (!response.ok) throw new Error('Society readings unavailable');
  const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
  const records = [...doc.querySelectorAll('article[data-story][data-slug][data-code]')].map(article => ({
    story: article.dataset.story,
    slug: article.dataset.slug,
    code: article.dataset.code,
    title: article.querySelector('h3').textContent,
    motif: article.closest('section').querySelector('[data-label]').textContent,
    degree: article.querySelector('[data-grade]').textContent,
    gloss: article.querySelector('[data-gloss]').textContent,
    scene: Number(article.dataset.scene) || 0,
    anchor: article.id
  }));
  if (!records.length) throw new Error('No Society readings');
  const stories = new Set(records.map(row => row.story));
  const motifs = new Map(['P230', 'P511', ...records.map(row => row.code)].map(code => [code.toLowerCase(), code]));
  const slugs = new Map(records.map(row => [row.slug, row.anchor]));

  function integrate(catalog) {
    const knownStories = new Set(catalog.stories.map(s => s.id));
    const bySlug = new Map(catalog.occurrences.map(o => [o.slug, o]));
    const end = new Map();
    for (const o of catalog.occurrences) end.set(o.story, Math.max(end.get(o.story) || 0, o.sequence));
    for (const row of records) {
      const o = bySlug.get(row.slug);
      if (!knownStories.has(row.story) || (o && o.story !== row.story)) throw new Error('Unknown Society reference');
    }
    for (const row of records) {
      const ref = {code: row.code, motif: row.motif, degree: row.degree};
      const gloss = {code: row.code, text: row.gloss};
      const o = bySlug.get(row.slug);
      if (o) {
        if ([o, ...(o.parallels || [])].some(existing => existing.code === row.code)) continue;
        (o.parallels ||= []).push(ref);
        (o.assignmentGlosses ||= []).push(gloss);
      } else {
        const sameWork = catalog.occurrences.filter(old => old.story === row.story);
        const later = row.scene && sameWork.filter(old => (old.sceneNumber || old.sceneNumbers?.[0] || 0) > row.scene)
          .sort((a, b) => a.sequence - b.sequence)[0];
        const sequence = later ? later.sequence : (end.get(row.story) || 0) + 1;
        for (const old of sameWork) if (old.sequence >= sequence) old.sequence++;
        end.set(row.story, (end.get(row.story) || 0) + 1);
        const added = {story: row.story, slug: row.slug, title: row.title, sequence, ...ref, assignmentGlosses: [gloss]};
        if (row.scene) added.sceneNumber = row.scene;
        catalog.occurrences.push(added);
        bySlug.set(row.slug, added);
      }
    }
  }

  function contextualLink(main, route) {
    let anchor, target;
    if (route.kind === 'motifs' && route.letter === 'P') {
      anchor = ''; target = main.querySelector('.directory .toolshead > div');
    } else if (route.kind === 'motif' && motifs.has(route.id.toLowerCase())) {
      anchor = 'motif-' + motifs.get(route.id.toLowerCase()); target = main.querySelector('.detailhead');
    } else if (route.kind === 'story' && stories.has(route.id)) {
      anchor = 'story-' + route.id; target = main.querySelector('.sidebox');
    } else if (route.kind === 'occurrence' && slugs.has(route.id)) {
      anchor = slugs.get(route.id); target = main.querySelector('.sidebox');
    }
    if (!target) {
      main.querySelector('[data-society-link]')?.remove();
      return;
    }
    if (target.querySelector('[data-society-link]')) return;
    const link = document.createElement('a');
    link.className = 'textlink';
    link.dataset.societyLink = '';
    link.href = 'society.html' + (anchor ? '#' + encodeURIComponent(anchor) : '');
    link.textContent = 'Society readings';
    target.append(link);
  }
  return {integrate, contextualLink};
}
