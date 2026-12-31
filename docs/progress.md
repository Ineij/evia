## Release audit
Started with an empty Git history. Selected UI components and geometry/link tests were exported separately. No existing database, research export, original manuscript, source PDF, development log or model file is required. Three examples use newly written notes with public record links. The note titles are descriptive labels.

## Portable engine
Node 24.16 ran 18 layout, provenance and metadata tests successfully. A new SQLite database produced two sample results for a noise and sleep query. No upstream APIs were configured.

## UI integration
Built static and self-hosted targets. Chrome at 1360 × 820 rendered four links for the first prompt. At 390 × 844 the first citation opened the Gardner record and displayed unknown page and incomplete context. No browser model was running. The fallback showed prewritten notes.

## First public deployment
[CI run](https://github.com/Ineij/evia/actions/runs/52922647354) passed 24 tests, the two builds and Compose health, text import and lookup on a fresh Linux runner. A separate clone passed a native start and standard import. Chrome on the published URL at 390 × 844 showed four local links, selected a graph node, opened the Gardner citation and resolved “source 2” to the shared-room record. At 1440 × 900 the library search opened the Park record. Gitleaks found no matches in the initial release commit or site. No paid endpoints or private databases were contacted.

## Reader and access checks
Added adjacent reading within a paper, standards filtering, bilingual note switching and live-link checks for longer paths. All 25 local tests passed, including contract tests with local substitutes for model, vector and graph services. Local HTTP tests confirmed blocked cross-site access, inaccessible configuration and SQLite files, oversized-request rejection and rate limiting. GitHub showed secret scanning and push protection enabled and zero secret alerts at verification.

## Recorded cases

Selected 15 of 25 full-version runs using source coverage, supported paths and diversity of settings. Compared the published response fields with the original runs. The gallery includes 300 source cards, 207 paths and 52 standards hits. Contact addresses in surrounding text were masked without shifting offsets.

All 41 local tests and both builds passed. In Chrome at 1440 × 960 and 390 × 844, each case opened, showed the expected path count and supported inspection of hypothesis sources, reading and applicable standards. A second pass checked all 85 response blocks, 19 reference links, 35 study citation buttons, three standards citation buttons and all 52 standards rows. Links to external publications were counted in the UI. Their availability was not tested. Gitleaks reported no matches in staged changes or the generated site.
