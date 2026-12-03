// Old bookmarks open the interactive reader. The same links work without JavaScript.
(() => {
  let anchor;
  try {
    anchor = decodeURIComponent(location.hash.slice(1));
  } catch {
    anchor = '';
  }
  const target = document.getElementById(anchor);
  const codeLink = target?.matches('summary.code-heading') && target.parentElement.querySelector('a.code-permalink');
  const link = codeLink || target?.closest('a') || target?.querySelector('a') || document.getElementById('directory');
  const destination = new URL(link.href);
  if (destination.pathname.endsWith('/readings.html')) {
    const id = destination.hash.slice(1);
    const route = id.startsWith('entry-') ? 'occurrence/' + id.slice(6) : 'story/' + id;
    location.replace('./#' + route);
  } else {
    location.replace(destination.href);
  }
})();
