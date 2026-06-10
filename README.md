# Social Eyes

MVP scaffold for a Facebook social listening platform focused on public health and disaster monitoring.

## Structure

```text
.
├── apps/web               # Next.js dashboard
├── services/collector     # Python collector service
├── database/migrations    # PostgreSQL bootstrap schema
├── n8n/workflows          # n8n workflow exports
├── docs                   # Extra project docs
├── docker-compose.yml
└── .env.example
```

## Quick Start

1. Copy `.env.example` to `.env`
2. Start infrastructure:

   ```bash
   docker compose up --build
   ```

3. Open:
   - Web: `http://localhost:3010`
   - n8n: `http://localhost:5679`
   - PostgreSQL host port: `localhost:5433`

## Current Status

This repository is initialized for Phase 0 and includes:

- Docker Compose for `postgres`, `n8n`, `collector`, and `web`
- Bootstrap SQL schema for MVP entities
- Collector skeleton with DB connectivity
- Next.js app skeleton for executive dashboard and page settings

## Collector Runtime

The collector now:

- reads active pages from `monitored_pages`
- opens each page with Playwright
- extracts candidate Facebook post links from rendered HTML
- upserts parsed posts into `fb_posts`
- updates `last_collected_at` on each monitored page
- exposes an internal trigger endpoint so the web admin can request manual collection
# social_eyes_intelligence
