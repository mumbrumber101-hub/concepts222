# Publishing the folklore motif index

The [public reader](https://mumbrumber101-hub.github.io/concepts222/motifs/) opens from Reference → Motif Index on Arrive at Easterwine. Its title directory and motif directory lead to the same readings. The [coverage register](https://mumbrumber101-hub.github.io/concepts222/motifs/coverage.html) records every examined scene, including scenes that produced no new occurrence.

## Title and occurrence records

Edit a title once in the Wix CMS collection `LaffertyMotifTitles`. The Wix item ID is the stable story ID. Set the work type, verified publication information, public edition and commentary links, and reading status on this item. Use the publication field for a documented printing and indicate a translation, later edition, or backdated imprint where relevant. Leave an unknown date blank. Keep a working title and its stable ID in the canonical record’s aliases array. Enter each verified alternative publication or translated title once in publicationVariants, with title, type (publication or translation), a public source URL, and an optional citation. Those names lead to the same work. Retain a shared name on each work for which it is attested. Use optional titleParts for italic spans embedded within a title. A partial reading requires scopeNote. The count on each title tile comes from its reviewed occurrences.

Use `LaffertyMotifOccurrences` for the editorial occurrence records. Each reviewed occurrence retains its stable slug, sequence, primary motif code, degree of correspondence, and any related motif assignments. Use publicOccurrenceHeading for a short reader-facing heading and optional publicGloss for a separately edited note. For new notes on a particular assignment use assignmentGlosses, an array of code and text pairs. An older publicGloss belongs to the primary code. When an episode depends on the edition, add supportingEdition with its verified citation and an optional note on the differing printing. The private incident, classification rationale, source locators, and reading notes belong in the editorial master.

## Publishing a release

From this directory, retrieve the complete, ordered title snapshot with the Wix connector or `python3 pull_wix_titles.py --help`. Supply API credentials only to the server-side pull script. The website serves the verified release snapshot. Editing Wix metadata takes effect on the public reader after the next build and Pages publication.

For changes confined to title metadata, run:

```sh
python3 publish_index.py --titles /path/to/wix-titles.json
```

For a reading release, export all reviewed occurrences and the complete private editorial register, update the two classification files described below, then run:

```sh
python3 publish_index.py --titles /path/to/wix-titles.json \
  --occurrences /path/to/reviewed-occurrences.json \
  --register /path/to/editorial-register.json
```

The builder writes catalog.json, coverage.json, title-variants.json, the directory in index.html, and the JavaScript-free readings.html. Use --output for staging. A title-only staging build needs the current catalog.json and coverage.json in the staging directory.

## Editorial judgments and links

The scene decision describes whether an editorial reading recorded a new occurrence. Each code mentioned in the same scene has its own disposition: accepted, considered, or set aside. A scene that produced no new occurrence can corroborate one already indexed. Record code decisions explicitly in scene-classifications.json. Its fingerprints bind the decision to the reviewed scene and its rationale. Keep the full rationale in the private editorial record. Use an edited publicLabel for a published work when appropriate and numbered scenes otherwise. For partial texts, preserve the partial marker and public limits of the reading.

Map a published occurrence slug to its one-based scene number in occurrence-scenes.json. For a continuous or recurring episode supported by multiple scenes, give their numbers as an ordered array. When a related motif draws on different scenes, use an object such as `{"primary": 5, "parallels": {"Q0": [2, 5, 6]}}`. An unresolved placement links to the complete reading. Verify the episode against the private incident and scene notes. A code may recur in several scenes. The builder checks that each cited scene belongs to the same work and accepts the assigned code.

Keep #story/ID, #motif/CODE, #occurrence/SLUG, and existing coverage anchors stable. Compare links carry the selected pair in the compare query parameter. Before publishing, check prior IDs, scene order, edition links, alias resolution, public projections, and that every occurrence has its correct scene. Commit the generated files and both crosswalks together. After Pages deployment, follow the Wix Reference link in desktop and mobile views and test a title, a motif, a comparison, and a coverage scene.

## Wix title repeater

The Classic editor contains a saved dynamic list page called Lafferty Motif Titles (List), with a read-only dataset on LaffertyMotifTitles. The native repeater displays the title, work type, Motif reading link, and Commentary link. When adding a work, set its motifReadingUrl to the public index address followed by #story/ and its stable item ID. Connect each button to the matching URL field on the title dataset. Optional page code in wix-title-repeater.js also links the heading and displays the occurrence count from the published snapshot and the partial-reading scope. The file header documents the four page element IDs. Attaching this page code requires Velo. Publishing a Wix Classic revision releases all saved site edits together.
