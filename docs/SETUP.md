# Setup Notes

## Phase 0 Goal

- Bring up PostgreSQL, n8n, collector, and web via Docker Compose
- Provide a stable local structure for Phase 1 delivery

## Port Defaults

- Web: `3010`
- n8n: `5679`
- PostgreSQL host port: `5433`

## Next Suggested Actions

1. Install dependencies in `apps/web`
2. Install Python dependencies in `services/collector`
3. Add real Facebook collection logic with Playwright
4. Add API routes or server actions for page management
5. Export the first n8n workflows

## Collector Environment

- `COLLECTION_INTERVAL_SECONDS`: delay between collection cycles
- `MAX_PAGES_PER_CYCLE`: maximum active pages to process in one cycle
- `MAX_POSTS_PER_PAGE`: cap on parsed posts per page visit
- `PAGE_SCROLL_ROUNDS`: number of scroll passes before parsing
- `PAGE_SCROLL_PAUSE_MS`: wait time between scroll passes
- `BROWSER_HEADLESS`: set `false` for local visual debugging
- `COLLECTOR_RUN_ONCE`: run one collection cycle and exit
- `COLLECTOR_HTTP_PORT`: internal collector trigger port for manual collection
