# Contributing

Use Node.js 24.12+ and a focused branch. Install with `npm ci`. Start the API with `npm start` after building and run `npm run dev` for UI edits. The dev proxy expects port 8787.

Before opening a pull request run `npm test`, `npm run build`, `npm run pages` and `node scripts/check.mjs` after staging. Exercise both layouts and the no-key fallback. Document what changed and how to reproduce it.

Use synthetic fixtures or rights-cleared metadata. Preserve IDs, location and unknown fields. Never infer a link from co-occurrence. Add provenance tests for changes to citation order, graph edges or strategies. Keep clinical content, personal paths, provider keys and private study material out of issues, traces and commits.
