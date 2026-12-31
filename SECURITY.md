# Security and data boundary

Report vulnerabilities privately via GitHub private vulnerability reporting if enabled. Otherwise use the maintainer contact on the repository owner's profile. Keep sensitive details out of public issues.

Run the API on loopback. This is a single-user library. Anyone with network access to the API can search its contents. Never expose it directly to the Internet. For remote use require an authenticated TLS reverse proxy, limit request sizes and traffic there, and keep a separate instance and storage per trust boundary.

Provider calls may send queries, project context and passages off the machine. Leave model settings blank for local retrieval. Use dedicated read-only database accounts. Set provider-side spending limits. Never add secrets to the client, screenshots, issues, build arguments or logs. Rotate compromised credentials immediately.

Do not ingest patient identifiers or documents you cannot process. Untrusted PDFs should be parsed in an isolated, patched environment. The importer does no OCR. Browser session data and SQLite files are unencrypted. Protect your device, backups and volume. GitHub Pages shares an origin with other project pages under the same account. Use public sample questions only.

MIT covers this project's original work. The public notes are paraphrases attributed to [Gardner and colleagues](https://pubmed.ncbi.nlm.nih.gov/19167711/), [Adams and colleagues](https://pubmed.ncbi.nlm.nih.gov/38727537/) and [Park and colleagues](https://pmc.ncbi.nlm.nih.gov/articles/PMC6287302/). The separate [showcase](docs/showcase.md) includes the approved display results of 15 queries, including source passages, graph relations and selected standards excerpts and page images. Third-party material retains its original rights. The code license does not grant additional rights to that material. No complete papers, complete standards, research databases, manuscripts, provider logs or pretrained weights are included.

Treat all Pages resources as public, including assets downloaded on demand. Never place unreviewed query responses or exports under `showcase/` or `public/`. Before adding a case, check the right to display each passage, graph source and scan. Review readable text and images for contact details, credentials, paths and unpublished data. Keep private fixtures outside the repository.
