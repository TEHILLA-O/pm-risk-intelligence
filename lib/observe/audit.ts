import { randomUUID } from "node:crypto";
import { currentActor } from "@/lib/auth/actor";
import { log } from "@/lib/observe/log";
import { databaseUrl, getPool } from "@/lib/store/postgres";

export type AuditEvent = {
  id: string;
  at: string;
  actor: string;
  role: string;
  action: string;
  target: string;
  detail: string;
  ip: string;
};

const memory: AuditEvent[] = [];

export function resetMemoryAudit(): void {
  memory.length = 0;
}

export async function recordAudit(input: { action: string; target?: string; detail: string }): Promise<void> {
  const actor = currentActor();
  const event: AuditEvent = {
    id: `audit_${randomUUID().replace(/-/g, "").slice(0, 12)}`,
    at: new Date().toISOString(),
    actor: actor.id,
    role: actor.role,
    action: input.action,
    target: input.target ?? "",
    detail: input.detail,
    ip: actor.ip,
  };
  log("info", "audit", { action: event.action, target: event.target, role: event.role });
  if (!databaseUrl()) {
    memory.unshift(event);
    if (memory.length > 200) memory.pop();
    return;
  }
  await getPool().query(
    `INSERT INTO audit_log (id, at, actor, role, action, target, detail, ip)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [event.id, event.at, event.actor, event.role, event.action, event.target, event.detail, event.ip],
  );
}

export async function listAudit(limit = 50): Promise<AuditEvent[]> {
  if (!databaseUrl()) return memory.slice(0, limit);
  const result = await getPool().query<AuditEvent>(
    `SELECT id, at, actor, role, action, target, detail, ip
     FROM audit_log ORDER BY at DESC LIMIT $1`,
    [limit],
  );
  return result.rows.map((row) => ({ ...row, at: typeof row.at === "string" ? row.at : new Date(row.at).toISOString() }));
}
