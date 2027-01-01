// One door to the database. SQLite (one file, nothing to install) or Postgres (DATABASE_URL). The same SQL runs on both.
const fs = require('node:fs'), path = require('node:path'), cfg = require('./config');
const SCHEMA = `
CREATE TABLE IF NOT EXISTS cases (id {{ID}}, code TEXT UNIQUE, token TEXT UNIQUE, status TEXT NOT NULL, who TEXT, name TEXT, email TEXT, country TEXT, vendor TEXT, source TEXT, sample INTEGER DEFAULT 0, dedupe TEXT, rounds INTEGER DEFAULT 1, reminders INTEGER DEFAULT 0, by_person INTEGER DEFAULT 0, head TEXT, log TEXT, created_at BIGINT, decided_at BIGINT, changed_at BIGINT);
CREATE TABLE IF NOT EXISTS rounds (case_id BIGINT, n INTEGER, data TEXT, at BIGINT, done_at BIGINT, work_ms BIGINT, PRIMARY KEY (case_id, n));
CREATE TABLE IF NOT EXISTS documents (id {{ID}}, case_id BIGINT, n INTEGER, name TEXT, mime TEXT, sha TEXT, size BIGINT, type TEXT, method TEXT, confidence REAL, pages INTEGER, ms BIGINT, at BIGINT);
CREATE TABLE IF NOT EXISTS files (sha TEXT PRIMARY KEY, mime TEXT, bytes {{BLOB}}, at BIGINT);
CREATE TABLE IF NOT EXISTS findings (case_id BIGINT, n INTEGER, code TEXT, level TEXT);
CREATE TABLE IF NOT EXISTS jobs (id {{ID}}, case_id BIGINT, n INTEGER, state TEXT, attempts INTEGER DEFAULT 0, run_at BIGINT, at BIGINT, started_at BIGINT, done_at BIGINT, error TEXT, priority INTEGER DEFAULT 5);
CREATE TABLE IF NOT EXISTS vendors (num {{ID}}, id TEXT UNIQUE, name TEXT, country TEXT, tax_id TEXT, tax_key TEXT UNIQUE, account TEXT, account_key TEXT, domain TEXT, dom_head TEXT, dom_tail TEXT, contact TEXT, since TEXT, case_code TEXT);
CREATE TABLE IF NOT EXISTS messages (id {{ID}}, case_id BIGINT, n INTEGER, kind TEXT, to_addr TEXT, subject TEXT, body TEXT, state TEXT, error TEXT, at BIGINT, sent_at BIGINT);
CREATE TABLE IF NOT EXISTS checks (k TEXT PRIMARY KEY, kind TEXT, provider TEXT, state TEXT, answer TEXT, ms BIGINT, at BIGINT, used INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT);
CREATE INDEX IF NOT EXISTS cases_status ON cases (status, who, changed_at);
CREATE INDEX IF NOT EXISTS cases_changed ON cases (changed_at);
CREATE INDEX IF NOT EXISTS cases_dedupe ON cases (dedupe);
CREATE INDEX IF NOT EXISTS jobs_next ON jobs (state, run_at, priority, id);
CREATE INDEX IF NOT EXISTS findings_code ON findings (code);
CREATE INDEX IF NOT EXISTS documents_case ON documents (case_id, n);
CREATE INDEX IF NOT EXISTS vendors_account ON vendors (account_key);
CREATE INDEX IF NOT EXISTS vendors_head ON vendors (dom_head);
CREATE INDEX IF NOT EXISTS vendors_tail ON vendors (dom_tail);
CREATE INDEX IF NOT EXISTS messages_case ON messages (case_id)`;
const ddl = m => SCHEMA.replace(/\{\{(\w+)\}\}/g, (_, k) => m[k]).split(';').map(s => s.trim()).filter(Boolean);
const num = r => { if (r) for (const k in r) if (typeof r[k] === 'bigint') r[k] = Number(r[k]); return r; };

function sqlite(file) { const { DatabaseSync } = require('node:sqlite'); if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true }); const d = new DatabaseSync(file), cache = new Map();
  d.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=5000; PRAGMA cache_size=-32000'); ddl({ ID: 'INTEGER PRIMARY KEY', BLOB: 'BLOB' }).forEach(s => d.exec(s));
  const st = q => { let s = cache.get(q); if (!s) cache.set(q, s = d.prepare(q)); return s; }, fix = p => p.map(v => v === undefined ? null : typeof v === 'boolean' ? +v : v); let lock = Promise.resolve();
  const api = { kind: 'SQLite', async all(q, ...p) { return st(q).all(...fix(p)).map(r => num({ ...r })); }, async get(q, ...p) { const r = st(q).get(...fix(p)); return r ? num({ ...r }) : undefined; }, async run(q, ...p) { return Number(st(q).run(...fix(p)).changes); },
    // one writer at a time: a transaction waits for the one before it
    tx(fn) { const go = lock.then(async () => { d.exec('BEGIN IMMEDIATE'); try { const r = await fn(api); d.exec('COMMIT'); return r; } catch (e) { d.exec('ROLLBACK'); throw e; } }); lock = go.catch(() => {}); return go; },
    claim: (now, n) => api.tx(async t => { const L = await t.all("SELECT id FROM jobs WHERE state='queued' AND run_at<=? ORDER BY priority, id LIMIT ?", now, n); for (const j of L) await t.run("UPDATE jobs SET state='running', attempts=attempts+1, started_at=? WHERE id=?", now, j.id); return Promise.all(L.map(j => t.get('SELECT * FROM jobs WHERE id=?', j.id))); }), async close() { d.close(); } }; return api; }

function postgres(pool, done) { const q$ = q => { let i = 0; return q.replace(/\?/g, () => '$' + ++i); }, fix = p => p.map(v => v === undefined ? null : typeof v === 'boolean' ? +v : v), cast = r => { for (const k in r) if (typeof r[k] === 'string' && /(_at|^at|_ms|^ms|^id|^case_id|^num|^size|^c|^n|^s)$/.test(k) && /^-?\d+$/.test(r[k])) r[k] = Number(r[k]); return num(r); };
  const wrap = c => ({ kind: 'Postgres', async all(q, ...p) { return (await c.query(q$(q), fix(p))).rows.map(cast); }, async get(q, ...p) { return (await this.all(q, ...p))[0]; }, async run(q, ...p) { const r = await c.query(q$(q), fix(p)); return r.rowCount ?? r.affectedRows ?? 0; } });
  const api = { ...wrap(pool), async init() { for (const s of ddl({ ID: 'BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY', BLOB: 'BYTEA' })) await pool.query(s); return api; },
    async tx(fn) { if (!pool.connect) { await pool.query('BEGIN'); try { const r = await fn(wrap(pool)); await pool.query('COMMIT'); return r; } catch (e) { await pool.query('ROLLBACK'); throw e; } } const c = await pool.connect(); try { await c.query('BEGIN'); const r = await fn(wrap(c)); await c.query('COMMIT'); return r; } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); } },
    // several machines may ask at once: SKIP LOCKED gives every job to exactly one of them
    async claim(now, n) { return api.all(`UPDATE jobs SET state='running', attempts=attempts+1, started_at=? WHERE id IN (SELECT id FROM jobs WHERE state='queued' AND run_at<=? ORDER BY priority, id LIMIT ? FOR UPDATE SKIP LOCKED) RETURNING *`, now, now, n); }, async close() { if (done) await done(); } }; return api; }

async function open(url = cfg.databaseUrl, file = path.join(cfg.data, 'vendor-desk.db')) { if (url) { const { Pool } = require('pg'), local = /localhost|127\.0\.0\.1|\.internal|sslmode=disable/.test(url), pool = new Pool({ connectionString: url, max: 12, ssl: local ? false : { rejectUnauthorized: false } }); return postgres(pool, () => pool.end()).init(); } return sqlite(file); }
module.exports = { open, sqlite, postgres };
