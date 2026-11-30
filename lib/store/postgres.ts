import { Pool, type PoolClient } from "pg";
import { asScore, type Draft, type MakeOutboxItem, type Project, type ProjectUpdate, type Risk, type RunSummary } from "@/lib/types";
import { emptyStore, type Store } from "@/lib/store/types";

export class DatabaseNotReady extends Error {
  constructor() {
    super("The database needs a migration.");
    this.name = "DatabaseNotReady";
  }
}

let pool: Pool | null = null;

export function databaseUrl(): string | undefined {
  const url = process.env.DATABASE_URL;
  return url && url.length > 0 ? url : undefined;
}

function sslFor(url: string): { rejectUnauthorized: boolean } | undefined {
  if (/localhost|127\.0\.0\.1/.test(url)) return undefined;
  return { rejectUnauthorized: false };
}

export function getPool(): Pool {
  const url = databaseUrl();
  if (!url) throw new Error("DATABASE_URL is not set.");
  if (!pool) {
    pool = new Pool({
      connectionString: url,
      max: 5,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 10000,
      ssl: sslFor(url),
      options: "-c statement_timeout=8000",
    });
  }
  return pool;
}

export async function closePool(): Promise<void> {
  if (!pool) return;
  await pool.end();
  pool = null;
}

type Queryable = Pick<Pool, "query"> | PoolClient;

function isMissingTable(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && (error as { code?: string }).code === "42P01");
}

async function query<T extends Record<string, unknown>>(db: Queryable, text: string, values: unknown[] = []): Promise<T[]> {
  try {
    const result = await db.query<T>(text, values);
    return result.rows;
  } catch (error) {
    if (isMissingTable(error)) throw new DatabaseNotReady();
    throw error;
  }
}

export async function loadSnapshot(db: Queryable = getPool()): Promise<Store> {
  const state = await query<{ seq: number; sheets: boolean; notion: boolean; tickets: boolean }>(
    db,
    "SELECT seq, sheets, notion, tickets FROM app_state WHERE id = 1",
  );
  if (state.length === 0) return emptyStore();
  const projects = await query<Project>(db, "SELECT id, name, client, lead, phase, health FROM projects ORDER BY name");
  const updates = await query<ProjectUpdate & { project_id: string; happened_at: string; external_ref: string | null; ticket_key: string | null }>(
    db,
    `SELECT id, project_id, source, title, body, author, happened_at, external_ref, ticket_key, processed
     FROM updates ORDER BY happened_at DESC`,
  );
  const risks = await query<Record<string, unknown>>(db, "SELECT * FROM risks ORDER BY updated_at DESC");
  const drafts = await query<Record<string, unknown>>(db, "SELECT * FROM drafts ORDER BY created_at DESC");
  const outbox = await query<Record<string, unknown>>(db, "SELECT * FROM outbox ORDER BY created_at DESC");
  const runs = await query<Record<string, unknown>>(db, "SELECT * FROM runs ORDER BY at DESC LIMIT 1");
  return {
    projects,
    updates: updates.map((row) => ({
      id: row.id,
      projectId: row.project_id,
      source: row.source,
      title: row.title,
      body: row.body,
      author: row.author,
      happenedAt: row.happened_at,
      externalRef: row.external_ref ?? undefined,
      ticketKey: row.ticket_key ?? undefined,
      processed: row.processed,
    })),
    risks: risks.map(riskFromRow),
    drafts: drafts.map(draftFromRow),
    outbox: outbox.map(outboxFromRow),
    lastRun: runs[0] ? runFromRow(runs[0]) : null,
    flags: { sheets: state[0].sheets, notion: state[0].notion, tickets: state[0].tickets },
    seq: state[0].seq,
  };
}

export async function saveSnapshot(store: Store, db: Queryable = getPool()): Promise<void> {
  await db.query(
    `INSERT INTO app_state (id, seq, sheets, notion, tickets) VALUES (1, $1, $2, $3, $4)
     ON CONFLICT (id) DO UPDATE SET seq = EXCLUDED.seq, sheets = EXCLUDED.sheets, notion = EXCLUDED.notion, tickets = EXCLUDED.tickets`,
    [store.seq, store.flags.sheets, store.flags.notion, store.flags.tickets],
  );
  for (const project of store.projects) {
    await db.query(
      `INSERT INTO projects (id, name, client, lead, phase, health) VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, client = EXCLUDED.client, lead = EXCLUDED.lead, phase = EXCLUDED.phase, health = EXCLUDED.health`,
      [project.id, project.name, project.client, project.lead, project.phase, project.health],
    );
  }
  for (const update of store.updates) {
    await db.query(
      `INSERT INTO updates (id, project_id, source, title, body, author, happened_at, external_ref, ticket_key, processed)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (id) DO UPDATE SET
         project_id = EXCLUDED.project_id, source = EXCLUDED.source, title = EXCLUDED.title, body = EXCLUDED.body,
         author = EXCLUDED.author, happened_at = EXCLUDED.happened_at, external_ref = EXCLUDED.external_ref,
         ticket_key = EXCLUDED.ticket_key, processed = EXCLUDED.processed`,
      [
        update.id,
        update.projectId,
        update.source,
        update.title,
        update.body,
        update.author,
        update.happenedAt,
        update.externalRef ?? null,
        update.ticketKey ?? null,
        update.processed,
      ],
    );
  }
  for (const risk of store.risks) {
    await db.query(
      `INSERT INTO risks (id, project_id, title, summary, category, probability, impact, status, owner, review_date, opened_at, updated_at, triggers, mitigations, signals, history)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14::jsonb,$15::jsonb,$16::jsonb)
       ON CONFLICT (id) DO UPDATE SET
         project_id = EXCLUDED.project_id, title = EXCLUDED.title, summary = EXCLUDED.summary, category = EXCLUDED.category,
         probability = EXCLUDED.probability, impact = EXCLUDED.impact, status = EXCLUDED.status, owner = EXCLUDED.owner,
         review_date = EXCLUDED.review_date, opened_at = EXCLUDED.opened_at, updated_at = EXCLUDED.updated_at,
         triggers = EXCLUDED.triggers, mitigations = EXCLUDED.mitigations, signals = EXCLUDED.signals, history = EXCLUDED.history`,
      [
        risk.id,
        risk.projectId,
        risk.title,
        risk.summary,
        risk.category,
        risk.probability,
        risk.impact,
        risk.status,
        risk.owner,
        risk.reviewDate,
        risk.openedAt,
        risk.updatedAt,
        JSON.stringify(risk.triggers),
        JSON.stringify(risk.mitigations),
        JSON.stringify(risk.signals),
        JSON.stringify(risk.history),
      ],
    );
  }
  for (const draft of store.drafts) {
    await db.query(
      `INSERT INTO drafts (id, risk_id, channel, recipient, subject, body, status, note, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (id) DO UPDATE SET
         risk_id = EXCLUDED.risk_id, channel = EXCLUDED.channel, recipient = EXCLUDED.recipient, subject = EXCLUDED.subject,
         body = EXCLUDED.body, status = EXCLUDED.status, note = EXCLUDED.note, created_at = EXCLUDED.created_at`,
      [draft.id, draft.riskId, draft.channel, draft.to, draft.subject, draft.body, draft.status, draft.note, draft.createdAt],
    );
  }
  for (const item of store.outbox) {
    await db.query(
      `INSERT INTO outbox (id, created_at, status, event, payload, detail)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6)
       ON CONFLICT (id) DO UPDATE SET created_at = EXCLUDED.created_at, status = EXCLUDED.status, event = EXCLUDED.event, payload = EXCLUDED.payload, detail = EXCLUDED.detail`,
      [item.id, item.createdAt, item.status, item.event, JSON.stringify(item.payload), item.detail],
    );
  }
  if (store.lastRun) {
    const run = store.lastRun;
    await db.query(
      `INSERT INTO runs (id, at, model, used_fallback, updates_considered, candidates, created, merged, mitigations, open_risks)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (id) DO UPDATE SET
         at = EXCLUDED.at, model = EXCLUDED.model, used_fallback = EXCLUDED.used_fallback,
         updates_considered = EXCLUDED.updates_considered, candidates = EXCLUDED.candidates, created = EXCLUDED.created,
         merged = EXCLUDED.merged, mitigations = EXCLUDED.mitigations, open_risks = EXCLUDED.open_risks`,
      [run.id, run.at, run.model, run.usedFallback, run.updatesConsidered, run.candidates, run.created, run.merged, run.mitigations, run.openRisks],
    );
  }
  await deleteMissing(db, "drafts", store.drafts.map((item) => item.id));
  await deleteMissing(db, "outbox", store.outbox.map((item) => item.id));
  await deleteMissing(db, "updates", store.updates.map((item) => item.id));
  await deleteMissing(db, "risks", store.risks.map((item) => item.id));
  await deleteMissing(db, "projects", store.projects.map((item) => item.id));
}

async function deleteMissing(db: Queryable, table: string, ids: string[]) {
  if (ids.length === 0) {
    await db.query(`DELETE FROM ${table}`);
    return;
  }
  await db.query(`DELETE FROM ${table} WHERE NOT (id = ANY($1::text[]))`, [ids]);
}

export async function withLockedStore<T>(fn: (store: Store) => Promise<T> | T): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO app_state (id, seq, sheets, notion, tickets) VALUES (1, 100, false, false, false) ON CONFLICT (id) DO NOTHING`,
    );
    await client.query("SELECT id FROM app_state WHERE id = 1 FOR UPDATE");
    const store = await loadSnapshot(client);
    const result = await fn(store);
    await saveSnapshot(store, client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

function riskFromRow(row: Record<string, unknown>): Risk {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    title: String(row.title),
    summary: String(row.summary),
    category: row.category as Risk["category"],
    probability: asScore(Number(row.probability)),
    impact: asScore(Number(row.impact)),
    status: row.status as Risk["status"],
    owner: String(row.owner),
    reviewDate: String(row.review_date),
    openedAt: String(row.opened_at),
    updatedAt: String(row.updated_at),
    triggers: row.triggers as Risk["triggers"],
    mitigations: row.mitigations as Risk["mitigations"],
    signals: row.signals as Risk["signals"],
    history: row.history as Risk["history"],
  };
}

function draftFromRow(row: Record<string, unknown>): Draft {
  return {
    id: String(row.id),
    riskId: String(row.risk_id),
    channel: row.channel as Draft["channel"],
    to: String(row.recipient),
    subject: String(row.subject),
    body: String(row.body),
    status: row.status as Draft["status"],
    note: String(row.note),
    createdAt: String(row.created_at),
  };
}

function outboxFromRow(row: Record<string, unknown>): MakeOutboxItem {
  return {
    id: String(row.id),
    createdAt: String(row.created_at),
    status: row.status as MakeOutboxItem["status"],
    event: row.event as MakeOutboxItem["event"],
    payload: row.payload as MakeOutboxItem["payload"],
    detail: String(row.detail),
  };
}

function runFromRow(row: Record<string, unknown>): RunSummary {
  return {
    id: String(row.id),
    at: String(row.at),
    model: row.model as RunSummary["model"],
    usedFallback: Boolean(row.used_fallback),
    updatesConsidered: Number(row.updates_considered),
    candidates: Number(row.candidates),
    created: Number(row.created),
    merged: Number(row.merged),
    mitigations: Number(row.mitigations),
    openRisks: Number(row.open_risks),
  };
}
