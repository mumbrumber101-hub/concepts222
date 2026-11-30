# Publishing a motif index batch

Publish each completed five-story reading under Reference → Motif Index before closing the round.

1. Export the Reviewed Wix rows with `python3 export_catalog.py < reviewed.json > catalog.json`. Produce the public register with `python3 export_catalog.py --coverage < editorial-coverage.json > coverage.json`.
2. Keep bibliographical citations and the site's commentary links. Project occurrence IDs, story IDs, scene order and headings, and the primary and related motif codes, labels and degrees. Use occurrence numbers for unpublished works. Keep incident narratives and comparison notes in the editorial record. Links to Archive editions open the item's catalog record. The public register stores scene headings, decision categories, and Baughman codes. Store the codes as an array of validated identifiers. The Coverage page takes publication citations from the public catalog. Give a published work a short, separately edited scene heading in `publicLabel` when one is available. Use its scene number otherwise. Works without a public edition always use scene numbers. The exporter never takes a caption from an editorial event description. Keep detailed evidence and reasoning, primary texts, page references, private source URLs, and internal reading checks in the editorial record.
3. Verify prior occurrence IDs, story links, scene order, decisions, and codes. Publish the two public JSON files together on the Pages branch.
4. Wait for deployment. Open the index through the site's Reference menu, follow a new entry, and check the live files, whole-story and scene totals before reporting publication.

[Motif Index](https://mumbrumber101-hub.github.io/concepts222/motifs/) · [Coverage](https://mumbrumber101-hub.github.io/concepts222/motifs/coverage.html)
