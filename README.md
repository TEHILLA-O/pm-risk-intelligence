# Intelligent risk management

A living risk register for a project studio. It reads project updates, finds emerging risks, scores probability and impact, recommends mitigations, and keeps owners, triggers, and review dates on one register.

The demo is **Marlow Atelier**, a fictional product studio with eight client projects. Every screen can be read with no environment variables. Writes stay off until an admin password is set, so a public demo cannot change the register. Repeated mentions of the same issue fold into one risk instead of opening a twin.

Built for [Omnific Hand](https://github.com/TEHILLA-O) by Tehilla Obanor.

## Workflow

```mermaid
flowchart LR
  A[Project updates] --> B[Risk identification]
  B --> C[Probability and impact]
  C --> D[Mitigation recommendations]
  D --> E[Risk register]
  E --> F[Make outbox]
  E --> G[Slack and email drafts]
```

Updates arrive as status notes, tickets, Google Sheets rows, Notion pages, or a Make webhook. Identification uses Gemini, Groq, or OpenAI when a key is set, and a deterministic rules engine otherwise. Model JSON is checked with zod. If a model response cannot be used, the rules engine scores the run and the screen says so.

Scoring is a five by five matrix. The score is probability times impact.

| Score | Severity |
| --- | --- |
| 1 to 4 | Low |
| 5 to 9 | Medium |
| 10 to 16 | High |
| 17 to 25 | Critical |

A new signal about a risk already on the register is attached to that risk. If the new score is not already higher, probability steps up by one, because the issue came back. Mitigated and closed risks are left alone, so a later occurrence can open a fresh row. Accepted risks reopen when a new signal is severe.

Slack notes and emails are drafts. A person has to approve them. Approval sends only when that channel is connected. Make events sit in an outbox until someone dispatches them, unless `MAKE_AUTO_DISPATCH=true`.

## Screens

![Overview with the workflow, five by five matrix, register, and trend](./public/screenshots/overview.png)

![Risk register with owners, severity, and review dates](./public/screenshots/register.png)

![A risk with folded signals, triggers, and the living register form](./public/screenshots/risk.png)

![Source adapters, including the Make outbox](./public/screenshots/sources.png)

![The same overview on a phone, before sign in and persistence](./public/screenshots/before-home.png)

![The overview on a phone after the production pass, read only until a password is set](./public/screenshots/after-home.png)

![Sign in on a phone. With no password set, the page says the demo stays read only](./public/screenshots/after-login.png)

## Run it

```bash
npm install
npm test
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). With no password the register is read only and the banner says so. To try a write locally, set `ADMIN_PASSWORD` and `AUTH_SECRET`, sign in, then press **Run analysis**. The two unread updates are a repeat of the Atlas hardware slip and a new fee note on Vesper. The register should fold the first and open the second.

```bash
npm run lint
npm run typecheck
npm run build
```

## Production deploy

Free tiers only. None of these ask for a card on the plans below.

1. Create a free Postgres database on [Neon](https://neon.tech) or [Supabase](https://supabase.com). Copy the connection string into `DATABASE_URL`.
2. From this repo, run `npm run db:migrate`. Run `npm run db:seed` only if you want the sample studio. Skip the seed for an empty real register.
3. Set `AUTH_SECRET` to a long random string, and set `ADMIN_PASSWORD`. Add `EDITOR_PASSWORD` only if someone should edit without approving sends.
4. Set `API_KEY` so n8n, Make, and other machines can call write routes and `/api/mcp`.
5. Set `APP_URL` to the public `https` origin. Leave `CORS_ORIGINS` empty unless another site calls the API.
6. Deploy on the Vercel hobby plan. Put the same variables in the project settings. Do not prefix secrets with `NEXT_PUBLIC`.
7. Open `/api/health`. `persistence` should be `postgres`, `auth` should be `password`, and each integration should say `live` or `demo`.

Optional free switches, each independent:

| Piece | Variables | Free account |
| --- | --- | --- |
| Saved register | `DATABASE_URL` | Neon or Supabase |
| Sign in | `ADMIN_PASSWORD`, `AUTH_SECRET`, optional `EDITOR_PASSWORD` | None |
| Machine access | `API_KEY` | None |
| Other site calling the API | `CORS_ORIGINS` | None |
| Model | `GEMINI_API_KEY` or `GROQ_API_KEY` or `OPENAI_API_KEY`, optional `AI_PROVIDER` and model name | Gemini, Groq, or OpenAI free tier |
| Google Sheets | `GOOGLE_SHEETS_API_KEY`, `GOOGLE_SHEETS_ID`, optional `GOOGLE_SHEETS_RANGE` | Google Cloud API key on a public sheet |
| Notion | `NOTION_API_KEY`, `NOTION_DATABASE_ID` | Notion integration |
| Tickets | `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN`, optional `JIRA_JQL` | Jira Cloud |
| Make outbound | `MAKE_WEBHOOK_URL`, optional `MAKE_AUTO_DISPATCH` | Make free scenario |
| Make inbound | `MAKE_INBOUND_SECRET` plus `API_KEY` or an admin session | Make free scenario |
| Slack | `SLACK_BOT_TOKEN`, `SLACK_CHANNEL_ID` | Slack app, sends only after approval |
| Email | `GMAIL_ACCESS_TOKEN`, `GMAIL_SENDER` | Google OAuth token, sends only after approval |
| Errors | `SENTRY_DSN` | Sentry developer plan |
| Public URL | `APP_URL` or `APP_BASE_URL` | None |

Unset means that piece stays in demo. The app still boots.

## Environment

Nothing is required to read the demo. Set a variable only for the piece you want live.

| Variable | Use |
| --- | --- |
| `DATABASE_URL` | Postgres connection string. Unset uses memory. |
| `AUTH_SECRET` | Signs the session cookie. Set this in production. |
| `ADMIN_PASSWORD` | Admin sign in. Turns writes on. |
| `EDITOR_PASSWORD` | Optional editor sign in. Cannot approve or dispatch. |
| `API_KEY` | Bearer or `x-api-key` for write routes and MCP. |
| `CORS_ORIGINS` | Comma separated extra origins. |
| `APP_URL`, `APP_BASE_URL` | Public origin for metadata, sitemap, and n8n. |
| `SENTRY_DSN` | Server error reports. |
| `AI_PROVIDER` | `gemini`, `groq`, `openai`, or `rules` |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gemini. Default model `gemini-2.5-flash` |
| `GROQ_API_KEY`, `GROQ_MODEL` | Groq. Default model `llama-3.3-70b-versatile` |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | OpenAI. Default model `gpt-4o-mini` |
| `GOOGLE_SHEETS_API_KEY`, `GOOGLE_SHEETS_ID`, `GOOGLE_SHEETS_RANGE` | Read a sheet. Columns: Project, Date, Author, Title, Body, Ticket |
| `NOTION_API_KEY`, `NOTION_DATABASE_ID` | Read a database with Name, Notes, Project, Author, Date |
| `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN`, `JIRA_JQL` | Read tickets |
| `MAKE_WEBHOOK_URL` | Where dispatched events are posted |
| `MAKE_AUTO_DISPATCH` | `true` posts to Make without the button |
| `MAKE_INBOUND_SECRET` | If set, inbound Make calls must send header `x-make-secret` |
| `SLACK_BOT_TOKEN`, `SLACK_CHANNEL_ID` | Send a Slack draft after approval |
| `GMAIL_ACCESS_TOKEN`, `GMAIL_SENDER` | Send an email draft after approval |

See `.env.example`.

Database commands:

```bash
npm run db:migrate
npm run db:seed
```

## API and MCP

`GET /api` lists the routes. The main ones:

- `POST /api/updates` adds a note
- `POST /api/analyze` runs the pipeline on updates that have not been reviewed
- `GET /api/risks` and `PATCH /api/risks/:id` read and edit the register
- `GET /api/heatmap` and `GET /api/trend` return the matrix and the eight week trend
- `POST /api/drafts` and `POST /api/drafts/:id/approve` create and approve a draft
- `POST /api/integrations/sheets`, `/notion`, and `/tickets` pull a source
- `POST /api/integrations/make` accepts a Make payload
- `POST /api/integrations/make/dispatch` delivers the outbox

`POST /api/mcp` is a stateless JSON-RPC endpoint (`initialize`, `tools/list`, `tools/call`) for the same actions: list and ingest updates, run analysis, read and update risks, heatmap, trend, drafts, source sync, and Make dispatch.

## n8n and Make

Import [`n8n/workflow.json`](./n8n/workflow.json). Set `APP_BASE_URL`. On a six hour schedule it syncs Sheets, runs analysis, reads the register, and dispatches the Make queue. A webhook on path `risk-updates` runs analysis directly.

[`make/scenario.json`](./make/scenario.json) is the matching Make shape. Make does not import that file as a native blueprint. Point a custom webhook at `POST /api/integrations/make`, and point `MAKE_WEBHOOK_URL` at the scenario that should receive risk events.

## Case study

Marlow Atelier is mid build on eight clients. The Atlas passenger pilot has the same hardware slip in a ticket and again in a Monday note. The register keeps one risk, **Station pilot hardware arrives late**, with both signals attached, and the score history shows probability moving from Possible to Likely.

Two updates are still unread when you open the demo: another hardware note, and a Vesper sheet row about payment fees that no longer match the contract. One analysis pass updates the Atlas risk again (probability steps to Almost certain, because the signal returned) and opens a new budget risk on Vesper, with an owner, triggers, a review date, and two mitigations. Nothing is emailed. The Make events wait in the outbox until a person dispatches them.

This is sample data for the product, not a record of a real engagement.

## Limits

See [FAILURES.md](./FAILURES.md).
