# Publishing the folklore motif index

The [public reader](https://mumbrumber101-hub.github.io/concepts222/motifs/) opens from Reference → Motif Index on Arrive at Easterwine. Its title directory and motif directory lead to the same readings. The [coverage register](https://mumbrumber101-hub.github.io/concepts222/motifs/coverage.html) records every examined scene, including scenes that produced no new occurrence.

## House style

Review these rules before adding a reading, revising an entry or changing the reader.

- **Navigation.** Open on Motif codes, followed by Story titles and Reading records. Keep The *Motif* Index as the directory heading while the catalogue loads and when a family is selected. Show each family’s letter beside its name. Selecting a motif family, or searching by its letter or full name in Motif codes, shows all its code headings immediately. Selecting a title initial shows all its titles. File “The 99th Cubicle” under N as “Ninety-Ninth Cubicle” and retain the digits in the displayed title. Show the count on Compare only when a reading is selected.
- **Motif lists.** Show only the code and motif name on each closed row, as in “K60 Absurd contest won by deception.” Start with every row closed. A click or tap anywhere on the row opens the readings directly beneath it. A second click closes it. Each motif opens independently. Use the same rows in the full directory, family lists and motif search results.
- **Recurring motifs.** Count distinct works for each code, including primary and related assignments. With “Recurring motifs only” selected, show codes found in at least two works. Apply the same filter to families, searches and counts.
- **Expanded motifs.** Show the reading and work counts inside the open entry. Group the readings by work and keep incidents within each work in narrative order. Alphabetize by filing title by default. Where a motif spans multiple works, offer publication year order, earliest first, with ties in filing order and undated works last. Retain translation labels. Include a link to the individual code page. Returning from a reading restores the open headings and their sort order.
- **Related stories.** At the end of a reading, list other works sharing at least two distinct codes. Include primary and related assignments and count each code once per work. Link the shared codes. For each code, take the strongest assignment in each work and rank the comparison by the weaker of the two. Sort first by the number of close parallels, then by the number of analogues. Mark pairs supported entirely by broad headings and put them last. Break ties by total shared codes and then filing title. Show six works at a time. A pair sharing just one code qualifies only by individual review. Name both incidents in selections.js, check that each has an explanation and confirm the code has close parallels in exactly those two works. Keep the two selections distinct from the reader’s own Compare list. Omit the section if there are no matches.
- **Comparisons.** Put the codes shared by a pair first, in the same order on both sides. Keep the grade, primary or related status, explanation and direct scene links with each code. On small screens, stack the entries and fold the remaining codes. Retain the individual edition citations, permalink and partial-reading notice. A selected comparison must restore the reader’s own choices and keyboard focus on close.
- **Search.** Resolve a title, a verified alternative title or a code from either directory. Report what the search actually found. Preserve punctuation in motif identifiers. Restore the search, expanded headings, sort order and position on return.
- **Code pages.** Every individual code, including Q0, opens its own readings and provides a link to the complete family. Count each occurrence once under each assigned code. Count a work once in the family total, however many codes it illustrates.
- **Type and links.** Use the shared reader stylesheet. Set titles and headings in the index serif, codes in monospace, and counts, grades and controls in the index sans serif. Use the standard green for links. Put short-story titles in quotation marks and separately published books in italics. Retain the verified publication wording.
- **Reading entries.** Give the incident a short, concrete heading in sentence case. Keep the grade with its assignment and identify related motifs. Use the established terms “Close parallel,” “Analogue” and “Broad heading.” Explain every analogue. Identify the shared detail and the difference in action, agent or outcome. For close parallels and broad headings, add a note where the incident heading and code leave a material point unclear. Attribute a claim or a disputed event to the speaker. Write in plain English and omit stock introductions and em dashes.
- **Sources.** Preserve occurrence links, verified scene links, source and edition information, and partial-reading notices. Keep page locators and editorial working notes in the private record.

Before publication, compare the edited family and a second family against the catalogue. Check that all code headings appear folded, that each heading opens by tap and keyboard, and that its readings match the primary and related assignments. For an audited family, check each reading’s explanation and follow its links to the specific scenes that support that code. Include related assignments in this check. Follow the links to a code, story and reading. Check the result at phone and desktop widths. Add future families and audited readings through the same templates.

## Looking for omissions

Review ten stories per update. Select eight from open comparisons and two that the searches did not flag. Give the first readers the fiction alone. Before they see the catalogue, search results or target letter, save their account of who acts, what they do, why, and with what result. Include performances, dreams, reports, proposed acts and episodes within speeches. Record where each occurs, including episodes between the existing scene boundaries. A second reader starts with Baughman’s printed headings and reads the complete works independently. Then compare the two readings with the existing catalogue. Check plausible headings across all letters for each group of actions, including additional codes on an already indexed incident. Verify the defining detail in the fiction and the printed entry before accepting a reading.

Draw the two control stories in a recorded order before opening them. Vary publication period, length and existing entry count across batches. Occasionally withhold a known example and check whether a first reader independently describes the particular incident. Keep recovery of the incident separate from recovery of the exact code. Record whether a passage came from the independent reading, a heading search or an earlier note.

For each confirmed omission, search the available corpus for the same action in other words. Record which passages warrant rereading, who checked them and which remain open. Keep new incidents, additional codes, corrected grades and added scene links separate in the audit. Measure coverage by the works and printed headings actually examined. A family can have few genuine instances. Publish the ten stories together. Check the accepted readings on the live index and record the results in one audit report.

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

The builder writes catalog.json, coverage.json, title-variants.json, the directory in index.html, and the JavaScript-free readings.html. It also refreshes the existing rewards.html and society.html bookmarks from the same catalogue. Use --output for staging. A title-only staging build needs the current catalog.json and coverage.json in the staging directory.

## Release checks

Run `python3 verify_index.py` on the built reader. Supply `--previous /path/to/old/motifs` to check existing permalinks. Check the counts against the editorial release. The check also verifies the static pages, the specific scene decisions, the notes on analogues and the individually selected pairs. Run `python3 test_reader.py` with Playwright and Chromium installed. Set CHROMIUM to a local Chromium executable if needed. Pass the live directory URL as an argument to repeat the browser checks after deployment.

## Editorial judgments and links

The scene decision describes whether an editorial reading recorded a new occurrence. Each code mentioned in the same scene has its own disposition: accepted, considered, or set aside. A scene that produced no new occurrence can corroborate one already indexed. Record code decisions explicitly in scene-classifications.json. Its fingerprints bind the decision to the reviewed scene and its rationale. Keep the full rationale in the private editorial record. Use an edited publicLabel for a published work when appropriate and numbered scenes otherwise. For partial texts, preserve the partial marker and public limits of the reading.

Map a published occurrence slug to its one-based scene number in occurrence-scenes.json. For a continuous or recurring episode supported by multiple scenes, give their numbers as an ordered array. When a related motif draws on different scenes, use an object such as `{"primary": 5, "parallels": {"Q0": [2, 5, 6]}}`. Resolve the scene for each primary and related assignment before publication. Verify the episode against the private incident and scene notes. A code may recur in several scenes. The builder checks that each cited scene belongs to the same work and accepts the assigned code.

Keep #story/ID, #motif/CODE, #occurrence/SLUG, and existing coverage anchors stable. Compare links carry the selected pair in the compare query parameter. Before publishing, check prior IDs, scene order, edition links, alias resolution, public projections, and that every occurrence has its correct scene. Commit the generated files and both crosswalks together. After Pages deployment, follow the Wix Reference link in desktop and mobile views and test a title, a motif, a comparison, and a coverage scene.

## Wix title repeater

The Classic editor contains a saved dynamic list page called Lafferty Motif Titles (List), with a read-only dataset on LaffertyMotifTitles. The native repeater displays the title, work type, Motif reading link, and Commentary link. When adding a work, set its motifReadingUrl to the public index address followed by #story/ and its stable item ID. Connect each button to the matching URL field on the title dataset. Optional page code in wix-title-repeater.js also links the heading and displays the occurrence count from the published snapshot and the partial-reading scope. The file header documents the four page element IDs. Attaching this page code requires Velo. Publishing a Wix Classic revision releases all saved site edits together.
