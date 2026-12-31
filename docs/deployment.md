# Deployment and configuration

Start with the [quick start](../README.md#quick-start). The CLI and API use the same local SQLite file. Copy `.env.example` to `.env` before changing settings. Restart Node or run `docker compose up -d --force-recreate` after changing environment variables.

## Container import

```sh
docker compose cp ./paper.pdf evia:/tmp/paper.pdf
docker compose exec evia node scripts/import.mjs /tmp/paper.pdf
```

Use `standard` as a final argument for a standard. Documents are split by extracted page with page-relative offsets. Review scans and complex layouts manually. Use `INCLUDE_EXAMPLES=false` to search your library alone. Back up the named volume with the service stopped. A native installation uses `DATA_DIR` instead.

## Provider settings

Set `LLM_BASE_URL` to an OpenAI-compatible API root, `LLM_MODEL` to the provider's model identifier and `LLM_API_KEY` to a server credential if required. Use the same pattern for `EMBEDDING` and `RERANKER`. The server appends `/chat/completions`, `/embeddings` or `/rerank`. Leave unset services blank. Use HTTPS for remote endpoints. The default daily limit is 60 upstream model calls per SQLite library across all three services. Set `DAILY_CALLS=0` to block model calls.

## Troubleshooting

Check `curl -fsS http://localhost:8787/api/health`. Port conflicts can be resolved with `PORT` in .env. No matches may indicate a scanned file, a missing text layer or a different language. A rejected duplicate import is rolled back in full. Provider failures fall back to ranked sources. Inspect Retrieval details in the answer.

## Native import and verification

Node 24.12+ supplies SQLite and TypeScript execution. Vite, React, Lucide and Inter are installed from the lockfile. The production Node server uses built-in modules only. Poppler's `pdftotext` is optional for native installations. On macOS use `brew install poppler`. On Debian install `poppler-utils`. The container includes it.

From the checkout after initialization, try the following with an original text fixture.

```sh
printf 'Ward acoustics walkthrough' > data/walkthrough.txt
npm run import -- data/walkthrough.txt
curl -fsS -H 'X-Evia: 1' -H 'Content-Type: application/json' \
  --data '{"query":"acoustics","generate":false}' http://localhost:8787/api/search
```

Open Library and search for “acoustics”. Select the title to read the source. For multi-part documents, Previous and Next follow import order within the same paper. Cited passage returns to the exact starting chunk. The CLI accepts UTF-8 TXT, Markdown, JSONL and text-layer PDFs up to 32 MiB. A text file's page number remains unknown. PDF page numbers count extracted pages from one. Offsets count UTF-16 code units within extracted page text. They do not identify print coordinates. The CLI rejects a file with no extractable text.

To start fresh without deleting anything, stop the service and select another empty `DATA_DIR` for native use. For Compose choose a new project name with `docker compose -p another-library up --build -d --wait` and use that same option with subsequent commands. Set another port if the previous service is running. Never commit either library or mount a research database as the application's data volume.

## Structured import

One UTF-8 JSON object per line. Save this synthetic catalog entry as `data/catalog.jsonl` and run `npm run import -- data/catalog.jsonl`. Extra source fields belong in `metadata`. Do not place credentials or sensitive metadata in a record. Fields are visible in the local reader.

```json
{"paper_id":"walkthrough","vector_chunk_id":"walkthrough-a","kind":"paper","paper_title":"Ward observation worksheet","text":"Record the location of windows during the daylight walkthrough.","paragraph_id":"a","offset":0,"metadata":{"language":"en"}}
```

| Field | Contract |
| --- | --- |
| paper_id, vector_chunk_id | 1–100 ASCII letters, digits, hyphens or underscores. Chunk IDs must be unique. |
| kind | paper, standard or reviewed |
| paper_title, text | Required, up to 200 and 8,000 characters respectively |
| authors, paper_year, tags, section, paragraph_id | Optional strings. Use a string for the year. |
| page_start, page_end, offset | Optional integers. Omit unavailable values. |
| metadata | Original non-sensitive metadata. |
| evidence_id, relations | Required only for reviewed imports. A unique Evidence ID and one to eight explicit source relations. A section locator is required. |
| intervention, result | Optional pair for reviewed units only. Distinct exact passages in this unit. |

Reviewed imports require a human check against an authorized source. Each relation is an array of four strings in the order source concept, source stage, target concept, target stage. Stages are `Design_Element`, `Process`, `Outcome` in nondecreasing order. Only import relations asserted in that unit. Use separate units for unrelated comparisons. The importer checks structure, not the truth of a human review. A design candidate additionally requires a direct design-to-outcome comparison. The criterion names the outcome to evaluate. The candidate quotes the intervention. The result citation opens the associated passage. The software assigns no research grade or guaranteed effect.

## Optional service contracts

| Configuration | Request and expectations |
| --- | --- |
| LLM | OpenAI-compatible chat completions. The model must return JSON sentences with a one-based source index, short prose and an exact quote. Invalid outputs fall back to extracts. |
| EMBEDDING | OpenAI-compatible embeddings with ordered indexes. The server embeds the query and up to 30 lexical candidates, or the first 30 records on a miss, and caches document vectors in SQLite. |
| RERANKER | Receives model, query, documents, top_n. Returns results with zero-based index and relevance_score. Without it reciprocal rank fusion (RRF) is labeled explicitly. |
| MILVUS_URL, MILVUS_COLLECTION, MILVUS_TOKEN | Optional [REST v2 search](https://milvus.io/docs/restful_api.md) on an existing collection with a single vector field compatible with EMBEDDING_MODEL. Returns matching paper_id and vector_chunk_id. Only existing local records are eligible. |
| NEO4J_HTTP_URL, NEO4J_DATABASE, NEO4J_USERNAME, NEO4J_PASSWORD | Optional [Query API v2](https://neo4j.com/docs/query-api/current/routing/) root, database and read-only user. Concept nodes require name and stage. Directed LINK relationships carry evidence_id. An exact source, target, stages and Evidence ID match is required. |

Use an API root such as `http://127.0.0.1:11434/v1` for a compatible local chat server and name an installed model. A container's loopback belongs to the container. On Docker Desktop, use `host.docker.internal` for services reachable on the host. Other remote hosts require HTTPS. Provide the root without an endpoint suffix. Do not reuse credentials between providers. The model may see the question, project context and retrieved passages. Choose a local provider for sensitive work and check the provider's retention policy before enabling any remote service.

Milvus replaces the small in-process cosine search when configured. Both database adapters are read-only. There are no migrations, automatic indexing jobs or arbitrary Cypher endpoints. No connection is needed to read explicit local links. Multi-hop paths require live checks for all contributing edges. On a configured graph failure, reviewed import edges are withheld. The public notes are independent of these databases.

## Operating modes and cost

| Mode | What runs | Operating cost and trade-offs |
| --- | --- | --- |
| Public Pages | Static bundle, browser search and optional installed [Prompt API](https://developer.chrome.com/docs/ai/prompt-api) model | No hosted inference. Public [Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) and [standard Actions runners](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax) are available without a paid plan. 15 full-version replays. Free text searches three public notes. |
| Native or Compose | Your machine, persistent SQLite, optional services | No required API fees. Budget for your own hardware and electricity. Suitable for small single-user libraries. Search scans local rows in memory. |
| Private server | Same container behind an identity-aware TLS gateway | Budget roughly USD 5–20/month for a small CPU host as a planning assumption, plus disk, backups, inference and any managed databases. A GPU or large index needs separate sizing. No cloud resources are provisioned by this project. |

Estimate monthly inference from actual input and output token counts multiplied by your provider's respective rates, plus embedding and reranking charges. A call limit cannot cap a monetary invoice. The server admits at most 20 search or reader requests per minute, two active retrievals and 12,000 request characters, plus a per-library UTC daily model limit. It sets an upstream timeout of 18 seconds and a response generation limit of 750 tokens. Configure hard limits at the provider as well. The public site has no provider endpoint.

The [case archive](showcase.md) ships only on Pages. The native server and Docker image do not import it into your library. A clone includes the archive files. Review the data boundary before redistributing any material.

## Release and private hosting

On a public fork, select GitHub Actions as the Pages source. Adjust the `--base` argument in the pages script for the repository name. The workflow runs checks and builds both targets. It publishes only `site/` after a successful main-branch run. Pull requests have no deployment job.

For private hosting, keep the loopback port private. Use SSH local port forwarding to localhost or a TLS proxy with authentication, no shared response caching and a loopback upstream Host header. Use one instance per trusted library. This API has no multi-tenant identity layer. Configure a trusted deployment service to pull a reviewed commit only after CI passes. On the host run `docker compose up --build -d --wait` and check `/api/health`. Save the previous commit and a cold volume backup before updating. To roll back, build the previous commit in a clean checkout against a copy of that backup. Never run untrusted pull requests on a host with access to real documents.

Development uses `npm run dev` and a separately running server on port 8787. To exercise Pages locally run `npm run pages` then `npx vite preview --outDir site --base /evia/`. Use the URL printed by Vite. The two bundles have distinct output directories.
