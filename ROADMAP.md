# ProjectCamp AI Roadmap

Goal: an AI-native PM tool that is unique for recruiters. The AI **learns behind a gate**, works **proactively but asks before acting**, and is reachable from Claude/Cursor over **MCP**.

Ideas come from (all MIT): [learn-mcp](https://github.com/panaversity/learn-mcp), [learn-self-improving-workers](https://github.com/panaversity/learn-self-improving-workers), [learn-ambient-ai-workers](https://github.com/panaversity/learn-ambient-ai-workers).

## Fixed decisions
- **Hosting:** Vercel (API + frontend), MongoDB Atlas. No Render/Railway (they ask for a card).
- **Scheduler: every 10 min, not daily.** GitHub Actions `schedule` calls `POST /api/v1/cron/tick` with a `CRON_SECRET`. If the repo is private (Actions minutes run out), use cron-job.org (free, any interval) instead.
- **AI:** one provider layer. Gemini free tier is the main provider, with Groq/OpenRouter as backup, switched by env. Every call is logged. Tests use a stub, never a paid API.
- **Rules that never change:** the AI never approves its own lesson; a lesson can never grant a permission; every action needs approval (or a standing grant) and runs exactly once.
- **MCP:** `/mcp` endpoint inside the Express API (stateless spec, works on Vercel), Zod schemas, personal access token auth.

## Phases

| # | Phase | What it delivers | Status |
|---|---|---|---|
| 1 | AI foundation | Provider layer (Gemini + backup) with call log; self-learning estimates; Monte Carlo forecast; AI Teammate proposals; tests passing | ✅ Done: 34/34 backend tests pass; UI in task modal + Reports |
| 2 | Self-improving loop | Edits/rejects saved as signals → "dream" job (every 10 min, only when there are new signals) makes candidate lessons with evidence → gate (≥2 proposals as evidence, policy check, regression test against past approved proposals, admin approval) → versioned memory with rollback → **AI Learning** page | ✅ Done: signals → dream → gate (evidence/policy/regression) → admin approval → versioned memory; AI Learning tab; 10-min GitHub Actions tick; 32/32 tests |
| 3 | Ambient worker | Standing duties (stale tasks, deadline risk, unowned high/critical work, daily brief) as versioned data with a plain-words read-back; only the owner switches a duty on; 10-min tick; rule-based detection with dedupe before any AI call; quiet hours; **AI Inbox** (approve / dismiss); approvals bound to the task revision and executed once; execute level = standing grant for reminder comments only; 👍/👎 alert precision. Task-change event triggers not built: the 10-min tick covers it | ✅ Done: 36/36 tests |
| 4 | MCP server | `/mcp` tools: my_tasks, search_tasks, create_task, update_task, project_forecast, ai_inbox, approve_item; personal access tokens; README setup for Claude Desktop/Cursor | ✅ Done: MCP SDK v2 stateless handler at /mcp, 11 tools via the app route chains, PAT create/list/revoke, Settings → AI tools with Claude Code / Cursor / Claude Desktop setup; 38/38 tests |

## Phase 5: Professional UI redesign (done, PR pending merge)
Decided: dark landing page + split-screen auth + light, calm app (Linear-style). Inter font, one indigo accent, neutral grays, 8-12px radius, hairline borders.
1. Design foundation (font, tokens, radius) · 2. Landing page (product mock hero, no 3D) · 3. Auth split-screen · 4. App shell (sidebar + top bar) · 5. Page polish · 6. Demo seed data + visual QA + deploy, all done
- Demo workspace: `MONGODB_DB_NAME=projectcamp_demo node scripts/seed-demo.js` (refuses any database not ending in `_demo`). Sign in with demo@projectcamp.dev / DemoPass123 (test account in the demo database only)

## Already done (branch `feat/production-ready`)
- Production hardening, Linear-style features, reports, command palette (commit `890ef51`)
- Vercel serverless + polling fallback + direct S3 uploads (commit `b87820b`)

## Before deploy
- Run `npm run migrate -- --apply` once against the production DB
- Add the S3 bucket CORS rule (see README → Deployment)
- Set `CRON_SECRET` on Vercel, and add repo secrets `API_URL` + `CRON_SECRET` for the AI tick workflow
