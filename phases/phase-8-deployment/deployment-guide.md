# Deployment Guide

## Prerequisites

- Node.js ≥ 20.9.0
- Vercel account + Vercel CLI (`npm i -g vercel`)
- PostgreSQL database (Neon recommended)
- Google AI API key (optional — AI ranking falls back to deterministic without it)

## First-Time Setup

### 1. Configure environment variables

Copy `.env.production.example` and fill in real values:

```bash
cp .env.production.example .env.production.local
```

Required:
- `DATABASE_URL` — PostgreSQL connection string with `sslmode=require`
- `NEXT_PUBLIC_APP_URL` — your Vercel deployment URL

Optional but recommended:
- `GEMINI_API_KEY` — enables AI-powered ranking
- `REDIS_URL` — enables shared cache across Vercel instances (Upstash)

### 2. Run database migrations

```bash
NODE_ENV=production DATABASE_URL=<url> npm run db:migrate
```

### 3. Link to Vercel

```bash
vercel link
vercel env add DATABASE_URL production
vercel env add GEMINI_API_KEY production
vercel env add REDIS_URL production
```

### 4. Configure GitHub Secrets

Add to your repository's Secrets (Settings → Secrets → Actions):

```
VERCEL_TOKEN=<from vercel.com/account/tokens>
VERCEL_ORG_ID=<from .vercel/project.json or vercel project inspect>
VERCEL_PROJECT_ID=<from .vercel/project.json or vercel project inspect>
```

### 5. Deploy

Push to `main` — the `deploy.yml` workflow will run automatically.

For a manual deploy:
```bash
vercel deploy --prod
```

## Regular Deployments

All merges to `main` trigger an automatic deployment via GitHub Actions:
1. CI gate (lint + typecheck + tests) runs first
2. On success: Vercel build + deploy
3. Smoke test: `GET /api/health` must return 200

If CI fails, the deployment is blocked automatically.

## Vercel Configuration

Key settings in `vercel.json`:
- Region: `bom1` (Mumbai) — change to match your user base
- `/api/recommendations`: max 30s (Gemini call)
- All other API routes: max 10s

## Environment Variable Reference

| Variable | Required | Description |
|----------|----------|-------------|
| `NODE_ENV` | Yes | `production` |
| `NEXT_PUBLIC_APP_URL` | Yes | Deployed URL, e.g. `https://your-app.vercel.app` |
| `DATABASE_URL` | Yes | PostgreSQL connection with SSL |
| `GEMINI_API_KEY` | No | Enables AI ranking |
| `GEMINI_MODEL` | No | Default: `gemini-2.0-flash` |
| `REDIS_URL` | No | Upstash Redis for shared cache |
| `SENTRY_DSN` | No | Error tracking |

## Health Checks

After deployment, verify:

```bash
# Liveness — always returns 200
curl https://your-app.vercel.app/api/health

# Readiness — 200 when DB connected, 503 when not
curl https://your-app.vercel.app/api/health/ready
```

Expected liveness response:
```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "phase": "phase-8-deployment",
    "version": "0.1.0",
    "database": "connected",
    "gemini": "configured"
  }
}
```
