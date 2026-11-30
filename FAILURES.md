# Known limits

Honest limits. None of these are dressed up as incidents that happened to a real client.

## What is production ready when the env vars are set

- Postgres keeps the register, drafts, outbox, run history, and audit log across cold starts. Neon and Supabase free tiers work with `DATABASE_URL`. Migrations live in `db/migrations`. `npm run db:seed` loads the sample studio only when the database has no projects.
- Sign in uses `ADMIN_PASSWORD` and an optional `EDITOR_PASSWORD`. The session is an HMAC cookie, `HttpOnly`, `SameSite=Lax`, and `Secure` on https. It lasts 12 hours. Editors can add updates, run analysis, edit risks, create drafts, and sync sources. Only an admin can approve a draft or dispatch Make.
- When `API_KEY` is set, write routes accept that key instead of a cookie, and `/api/mcp` refuses every call without it.
- Requests are size capped at 64 KB. Multipart uploads are rejected. There is no file upload feature.
- Security headers include a content security policy, `nosniff`, frame denial, a referrer policy, and a locked permissions policy. HSTS is added in production.
- Cross origin API calls are refused unless the origin is this app or listed in `CORS_ORIGINS`.
- Outbound calls time out and retry on 429, 502, 503, and 504. A retry can duplicate a Make, Slack, or Gmail post if the first attempt actually landed.
- `/api/health` says which of persistence, auth, the API key, Sentry, and each adapter is live or demo. It does not print secret values.
- Sensitive actions are written to the audit log. With Postgres that log survives a restart. Without it, the log dies with the process.
- `SENTRY_DSN` sends server exceptions to Sentry. This is a small envelope post, not the full Sentry SDK, so there is no tracing or session replay.
- `npm audit` is clean for the locked versions in this repo.

## What is still not production ready

- With no `DATABASE_URL`, the register is process memory. A cold start loads the sample studio again. Edits vanish.
- With no `ADMIN_PASSWORD` and no `EDITOR_PASSWORD`, the public site is read only on purpose. You cannot try Run analysis until a password is set.
- Reads of the register, the heat map, drafts, and sources stay open without a login even after a password is set. Protect the host as well if the register is confidential. There is no per project permission.
- Rate limits are counted in each server process. On Vercel, two instances do not share a counter. A determined caller can exceed the intended rate.
- If `AUTH_SECRET` is unset, the signing key is the password itself. Set a separate secret before a public deploy.
- The content security policy allows `'unsafe-inline'` because the framework emits inline scripts and styles. It does not allow foreign frames.
- The rules engine matches keywords. It misses implication, and it can miss a theme whose wording is outside the lists in `lib/analysis/playbooks.ts`.
- Dedupe is lexical. Two titles that share two distinctive words on the same project are treated as one risk. Paraphrases with no shared words can still open a second row. There are no embeddings.
- When a model is configured, invalid JSON or a failed request falls back to the rules engine for that run. The screen says so. The fallback is not a second opinion from another model.
- Monitoring coverage is field completeness: an owner, at least one trigger, and a review date that is still ahead. It does not know whether anyone held the review.
- The trend is rebuilt from each risk's score history. History before the first recorded point is absent.
- Google Sheets live mode uses an API key and a readable range. It does not use a service account, and it does not write back to the sheet.
- Notion live mode expects the property names Name, Notes, Project, Author, and Date. Other shapes are skipped.
- Ticket live mode reads Jira search results. It does not write status back to Jira.
- Slack and Gmail send only after an admin approves. With no token, approval is recorded and nothing leaves the app. Gmail uses a bearer token. There is no refresh flow, so the token expires and sends start failing.
- Make outbound is queued. It is posted only from Dispatch, or when `MAKE_AUTO_DISPATCH=true`. A machine still needs the API key or an admin session, and `x-make-secret` when `MAKE_INBOUND_SECRET` is set.
- The n8n workflow and the Make scenario file do not store credentials. `make/scenario.json` is a map of the modules, not a file Make can import as a blueprint.
- Dates in the seed are relative to the server clock. Review dates that were soon when the process started become overdue as days pass.
- There is no backup job in this repo. Use the free Neon or Supabase backups, or dump the database yourself.
- There is no email magic link. A shared password is the free option that does not need a mail provider.
