# Security and data boundary

Report vulnerabilities privately via GitHub private vulnerability reporting if enabled. Otherwise use the maintainer contact on the repository owner's profile. Keep sensitive details out of public issues.

Run the API on loopback. This is a single-user library. Anyone with network access to the API can search its contents. Never expose it directly to the Internet. For remote use require an authenticated TLS reverse proxy, limit request sizes and traffic there, and keep a separate instance and storage per trust boundary.

Provider calls may send queries, project context and passages off the machine. Leave model settings blank for local retrieval. Use dedicated read-only database accounts. Set provider-side spending limits. Never add secrets to the client, screenshots, issues, build arguments or logs. Rotate compromised credentials immediately.

Do not ingest patient identifiers or documents you cannot process. Untrusted PDFs should be parsed in an isolated, patched environment. The importer does no OCR. Browser session data and SQLite files are unencrypted. Protect your device, backups and volume. GitHub Pages shares an origin with other project pages under the same account. Use public sample questions only.

MIT covers this project's original work. The public notes are paraphrases attributed to [Gardner and colleagues](https://pubmed.ncbi.nlm.nih.gov/19167711/), [Adams and colleagues](https://pubmed.ncbi.nlm.nih.gov/38727537/) and [Park and colleagues](https://pmc.ncbi.nlm.nih.gov/articles/PMC6287302/). No full papers, standards, third-party graph exports or pretrained weights are included.
