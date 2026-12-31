# evia.

**Evidence for spaces that heal.**

[Try evia online](https://ineij.github.io/evia/) · [中文](README.zh-CN.md) · [Deployment](docs/deployment.md) · [Contribute](CONTRIBUTING.md)

[![Test, package and deploy](https://github.com/Ineij/evia/actions/workflows/release.yml/badge.svg)](https://github.com/Ineij/evia/actions/workflows/release.yml)
[![License MIT](https://img.shields.io/badge/license-MIT-225fc3)](LICENSE)

Ask a question about a nursing unit. Follow a graph link to its source. Check whether the study actually measured the outcome you have in mind.

[![Nursing station acoustics and bedside privacy with source-linked graph](docs/workspace.png)](https://ineij.github.io/evia/?case=privacy)

## Explore a question

Start with [bedside privacy](https://ineij.github.io/evia/?case=privacy), [thermal comfort](https://ineij.github.io/evia/?case=comfort), [noise and recovery pathways](https://ineij.github.io/evia/?case=mechanism) or [single vs shared rooms](https://ineij.github.io/evia/?case=compare).

1. Choose one of [15 full-version recordings](docs/showcase.md). Eleven cover design strategies. Four focus on retrieval, mechanisms, comparison and interpretation. The interface supports English and Chinese. The original questions and responses stay in Chinese.
2. Select a numbered citation to inspect the passage and its provenance. On a phone, switch between Answer, Graph and Sources.
3. Open a graph edge to see which source supports **that link**. A path assembled across evidence units is a hypothesis.
4. Use the bookmark icon to create a project and save a response. History and projects live in the current browser tab. Copy anything you need to keep.

The [public demo](https://ineij.github.io/evia/) replays captured results with the original citations, source passages, graph paths and available standards references. These cases run without live inference. Copy the URL to share a case.

Custom questions search three public reading notes in the browser. A compatible, already installed browser model can optionally draft an English answer from these notes. No uploads, provider keys or cloud inference are needed on Pages.

The self-hosted edition searches your own papers and standards. Optional provider settings enable model drafts, embedding retrieval and reranking. Text imports remain unreviewed. This workspace supports design research. Clinical decisions and compliance determinations require independent review.

## Quick start

With Docker Compose 2.24 or later, run

```sh
git clone https://github.com/Ineij/evia.git
cd evia
docker compose up --build -d --wait
```

Open [localhost:8787](http://localhost:8787). Stop with `docker compose down`. The named volume preserves your library.

With Node.js 24.12+ and npm, run the following in the cloned repository instead.

```sh
npm ci
npm run init
npm run build
npm start
```

The first run works without keys or a separate database. To build a personal library, put a document you may process in the ignored `data/` directory and run `npm run import -- data/paper.txt`. For PDFs install Poppler or use the container. See [imports and provider configuration](docs/deployment.md).

## Architecture

```mermaid
flowchart LR
  UI[React workspace] -->|Pages presets| A[15 recorded results]
  A --> Reader
  A --> Graph
  UI -->|Pages custom query| B[Browser search]
  UI -->|Self-hosted| API[Node API]
  B --> Notes[Public reading notes]
  API --> DB[(Local SQLite)]
  Files[TXT / Markdown / PDF / JSONL] --> Import[Import CLI] --> DB
  API -.-> V[Embeddings / Milvus]
  API -.-> G[Neo4j read check]
  API -.-> R[Reranker / LLM]
  B --> Engine[Shared TypeScript engine]
  API --> Engine
  Engine --> Reader[Ranked sources and citations]
  Engine --> Graph[Source-linked graph]
```

**Evidence → Design Criteria → Design Strategy.** Imported reviewed records need explicit directed links. A candidate requires separately locatable intervention and result text in a retrieved unit. Public notes never produce a candidate. Ranking scores only order results.

## FAQ

**Why is there no graph for my PDF?** Plain text has no reviewed relation data. Import explicit reviewed units to enable links.

**Does a citation validate a model answer?** It identifies a passage. The validator checks source indexes and exact substrings. People still need to check interpretation.

**Where are the research datasets?** The release includes code, public reading notes and the authorized display material for 15 cases. The private research library is excluded. Supply your own authorized documents and optional indexes. Read the [data boundary](SECURITY.md).

## Roadmap

- [ ] Persistent, isolated personal workspaces and export
- [ ] Page images and OCR with human-checked anchors
- [ ] Human-labeled retrieval benchmarks and broader licensed examples
- [ ] End-to-end tests against supported external database versions

MIT for original code and notes. See [third-party notices](public/THIRD-PARTY.txt) and the [Inter license](public/Inter-LICENSE.txt). Third-party excerpts and standards in the [case archive](docs/showcase.md) retain their own terms.

## Further reading

[Source and import format](docs/deployment.md#structured-import) · [Model and database adapters](docs/deployment.md#optional-service-contracts) · [Operating costs](docs/deployment.md#operating-modes-and-cost) · [Verification log](docs/progress.md)

<details>
<summary>Home and mobile source reader</summary>

![Start a question](docs/home.png)

<img src="docs/reader.png" width="320" alt="Source detail on a narrow screen">

</details>
