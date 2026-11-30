CREATE TABLE IF NOT EXISTS projects (
  id text PRIMARY KEY,
  name text NOT NULL,
  client text NOT NULL,
  lead text NOT NULL,
  phase text NOT NULL,
  health text NOT NULL
);

CREATE TABLE IF NOT EXISTS updates (
  id text PRIMARY KEY,
  project_id text NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  source text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  author text NOT NULL,
  happened_at text NOT NULL,
  external_ref text,
  ticket_key text,
  processed boolean NOT NULL DEFAULT false
);

CREATE UNIQUE INDEX IF NOT EXISTS updates_external_ref_key ON updates (external_ref) WHERE external_ref IS NOT NULL;
CREATE INDEX IF NOT EXISTS updates_project_idx ON updates (project_id);

CREATE TABLE IF NOT EXISTS risks (
  id text PRIMARY KEY,
  project_id text NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  title text NOT NULL,
  summary text NOT NULL,
  category text NOT NULL,
  probability smallint NOT NULL,
  impact smallint NOT NULL,
  status text NOT NULL,
  owner text NOT NULL,
  review_date text NOT NULL,
  opened_at text NOT NULL,
  updated_at text NOT NULL,
  triggers jsonb NOT NULL,
  mitigations jsonb NOT NULL,
  signals jsonb NOT NULL,
  history jsonb NOT NULL
);

CREATE INDEX IF NOT EXISTS risks_project_idx ON risks (project_id);

CREATE TABLE IF NOT EXISTS drafts (
  id text PRIMARY KEY,
  risk_id text NOT NULL,
  channel text NOT NULL,
  recipient text NOT NULL,
  subject text NOT NULL,
  body text NOT NULL,
  status text NOT NULL,
  note text NOT NULL,
  created_at text NOT NULL
);

CREATE TABLE IF NOT EXISTS outbox (
  id text PRIMARY KEY,
  created_at text NOT NULL,
  status text NOT NULL,
  event text NOT NULL,
  payload jsonb NOT NULL,
  detail text NOT NULL
);

CREATE TABLE IF NOT EXISTS runs (
  id text PRIMARY KEY,
  at text NOT NULL,
  model text NOT NULL,
  used_fallback boolean NOT NULL,
  updates_considered integer NOT NULL,
  candidates integer NOT NULL,
  created integer NOT NULL,
  merged integer NOT NULL,
  mitigations integer NOT NULL,
  open_risks integer NOT NULL
);

CREATE TABLE IF NOT EXISTS app_state (
  id integer PRIMARY KEY CHECK (id = 1),
  seq integer NOT NULL,
  sheets boolean NOT NULL DEFAULT false,
  notion boolean NOT NULL DEFAULT false,
  tickets boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS audit_log (
  id text PRIMARY KEY,
  at text NOT NULL,
  actor text NOT NULL,
  role text NOT NULL,
  action text NOT NULL,
  target text NOT NULL DEFAULT '',
  detail text NOT NULL,
  ip text NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS audit_log_at_idx ON audit_log (at DESC);
