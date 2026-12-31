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
