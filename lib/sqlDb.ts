/**
 * Our own database: MySQL on Hostinger, behind a small Firestore-shaped API so the server code
 * barely changes. Only the server talks to it (never the browser). Every query is parameterised.
 *
 * Documents live in one table keyed by their path ("listings/abc", "hotels/u1/stats/demand").
 * A collection read is one indexed query: no per-document cost, no daily quota.
 */
import "server-only";
import mysql, { type Pool, type PoolConnection } from "mysql2/promise";
import { FieldValue } from "firebase-admin/firestore";

type Data = Record<string, unknown>;

let pool: Pool | null = null;
let ready: Promise<void> | null = null;

export const sqlConfigured = () => !!(process.env.DB_HOST && process.env.DB_NAME && process.env.DB_USER && process.env.DB_PASSWORD);

function getPool() {
  if (!sqlConfigured()) return null;
  pool ||= mysql.createPool({
    host: process.env.DB_HOST, port: Number(process.env.DB_PORT) || 3306, database: process.env.DB_NAME,
    user: process.env.DB_USER, password: process.env.DB_PASSWORD,
    connectionLimit: 5, waitForConnections: true, charset: "utf8mb4", enableKeepAlive: true,
  });
  return pool;
}

async function schema() {
  const p = getPool();
  if (!p) throw new Error("Database not configured");
  ready ||= p.query(`CREATE TABLE IF NOT EXISTS docs (
      path VARCHAR(400) NOT NULL PRIMARY KEY,
      parent VARCHAR(400) NOT NULL,
      id VARCHAR(255) NOT NULL,
      data LONGTEXT NOT NULL,
      updated_at BIGINT NOT NULL,
      KEY parent_idx (parent)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`).then(() => undefined).catch((e) => { ready = null; throw e; });
  await ready;
  return p;
}

/** Checks the connection and creates the table if needed. */
export async function sqlCheck() {
  const p = await schema();
  const [rows] = await p.query("SELECT COUNT(*) AS n FROM docs");
  return { ok: true, docs: Number((rows as { n: number }[])[0]?.n || 0) };
}

/* ---------- increments ---------- */
const INC = Symbol("inc");
type Inc = { [INC]: number };
const isInc = (v: unknown): v is Inc => !!v && typeof v === "object" && INC in (v as object);

function merge(base: Data, patch: Data): Data {
  const out: Data = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    if (isInc(v)) out[k] = (Number(out[k]) || 0) + v[INC];
    else if (v && typeof v === "object" && !Array.isArray(v)) out[k] = merge((out[k] && typeof out[k] === "object" && !Array.isArray(out[k]) ? out[k] : {}) as Data, v as Data);
    else out[k] = v;
  }
  return out;
}
const plain = (d: Data) => merge({}, d);

/* ---------- Firestore-shaped API ---------- */
class Snap {
  constructor(public ref: DocRef, private d: Data | null) {}
  get id() { return this.ref.id; }
  get exists() { return this.d !== null; }
  data() { return this.d ? (JSON.parse(JSON.stringify(this.d)) as Data) : undefined; }
  get(f: string) { return this.d?.[f]; }
}
class QuerySnap {
  constructor(public docs: Snap[]) {}
  get size() { return this.docs.length; }
  get empty() { return !this.docs.length; }
}

type Write = { kind: "set"; ref: DocRef; data: Data; merge: boolean } | { kind: "del"; ref: DocRef };

/** Two writers locking the same new row can deadlock; MySQL rolls one back, and we simply run it again. */
async function retry<T>(fn: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    try { return await fn(); }
    catch (e) {
      const code = (e as { code?: string }).code;
      if (i >= 6 || (code !== "ER_LOCK_DEADLOCK" && code !== "ER_LOCK_WAIT_TIMEOUT")) throw e;
      await new Promise((r) => setTimeout(r, 20 + Math.random() * 60 * (i + 1)));
    }
  }
}

async function applyWrites(writes: Write[]) { return retry(() => applyOnce(writes)); }
async function applyOnce(writes: Write[]) {
  const p = await schema();
  const c: PoolConnection = await p.getConnection();
  try {
    await c.beginTransaction();
    for (const w of writes) {
      if (w.kind === "del") { await c.query("DELETE FROM docs WHERE path = ?", [w.ref.path]); continue; }
      let data = w.data;
      if (w.merge) {
        const [rows] = await c.query("SELECT data FROM docs WHERE path = ? FOR UPDATE", [w.ref.path]);
        const old = (rows as { data: string }[])[0];
        data = merge(old ? (JSON.parse(old.data) as Data) : {}, w.data);
      } else data = plain(data);
      await c.query("INSERT INTO docs (path, parent, id, data, updated_at) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data), updated_at = VALUES(updated_at)",
        [w.ref.path, w.ref.parent, w.ref.id, JSON.stringify(data), Date.now()]);
    }
    await c.commit();
  } catch (e) { await c.rollback().catch(() => undefined); throw e; }
  finally { c.release(); }
}

class DocRef {
  constructor(public parent: string, public id: string) {}
  get path() { return `${this.parent}/${this.id}`; }
  get ref() { return this; }
  collection(name: string) { return new CollRef(`${this.path}/${name}`); }
  async get() {
    const p = await schema();
    const [rows] = await p.query("SELECT data FROM docs WHERE path = ?", [this.path]);
    const r = (rows as { data: string }[])[0];
    return new Snap(this, r ? (JSON.parse(r.data) as Data) : null);
  }
  async set(data: Data, opts?: { merge?: boolean }) { await applyWrites([{ kind: "set", ref: this, data, merge: !!opts?.merge }]); }
  async update(data: Data) { await this.set(data, { merge: true }); }
  async delete() { await applyWrites([{ kind: "del", ref: this }]); }
}

type Where = [string, string, unknown];
class Query {
  constructor(public path: string, protected wh: Where[] = [], protected ord?: [string, "asc" | "desc"], protected lim?: number) {}
  where(f: string, op: string, v: unknown) { return new Query(this.path, [...this.wh, [f, op, v]], this.ord, this.lim); }
  orderBy(f: string, dir: "asc" | "desc" = "asc") { return new Query(this.path, this.wh, [f, dir], this.lim); }
  limit(n: number) { return new Query(this.path, this.wh, this.ord, n); }
  select(..._f: string[]) { return this; }
  async get() {
    const p = await schema();
    const [rows] = await p.query("SELECT id, data FROM docs WHERE parent = ?", [this.path]);
    let list = (rows as { id: string; data: string }[]).map((r) => ({ id: r.id, d: JSON.parse(r.data) as Data }));
    for (const [f, op, v] of this.wh) list = list.filter(({ d }) => {
      const x = d[f] as never;
      return op === "==" ? x === v : op === ">=" ? x >= (v as never) : op === "<=" ? x <= (v as never) : op === ">" ? x > (v as never) : op === "<" ? x < (v as never) : op === "!=" ? x !== v : op === "in" ? (v as unknown[]).includes(x) : op === "array-contains" ? Array.isArray(x) && (x as unknown[]).includes(v) : true;
    });
    if (this.ord) { const [f, dir] = this.ord; list.sort((a, b) => ((a.d[f] as number) > (b.d[f] as number) ? 1 : (a.d[f] as number) < (b.d[f] as number) ? -1 : 0) * (dir === "desc" ? -1 : 1)); }
    if (this.lim) list = list.slice(0, this.lim);
    return new QuerySnap(list.map(({ id, d }) => new Snap(new DocRef(this.path, id), d)));
  }
}
class CollRef extends Query {
  doc(id: string) { return new DocRef(this.path, id); }
  async add(data: Data) { const ref = this.doc(`${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`); await ref.set(data); return ref; }
}
class Batch {
  private w: Write[] = [];
  set(ref: DocRef, data: Data, opts?: { merge?: boolean }) { this.w.push({ kind: "set", ref, data, merge: !!opts?.merge }); return this; }
  delete(ref: DocRef) { this.w.push({ kind: "del", ref }); return this; }
  async commit() { if (this.w.length) await applyWrites(this.w); this.w = []; }
}

const refAt = (path: string) => { const at = path.lastIndexOf("/"); return new DocRef(path.slice(0, at), path.slice(at + 1)); };

/** Read-then-write in one locked step (rows read here stay locked until the end). */
type Tx = { get: (r: DocRef) => Promise<Snap>; set: (r: DocRef, d: Data, o?: { merge?: boolean }) => void; update: (r: DocRef, d: Data) => void; delete: (r: DocRef) => void };
function runTransaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> { return retry(() => txOnce(fn)); }
async function txOnce<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const p = await schema();
  const c = await p.getConnection();
  const writes: Write[] = [];
  try {
    await c.beginTransaction();
    const out = await fn({
      get: async (r) => { const [rows] = await c.query("SELECT data FROM docs WHERE path = ? FOR UPDATE", [r.path]); const x = (rows as { data: string }[])[0]; return new Snap(r, x ? (JSON.parse(x.data) as Data) : null); },
      set: (r, d, o) => { writes.push({ kind: "set", ref: r, data: d, merge: !!o?.merge }); },
      update: (r, d) => { writes.push({ kind: "set", ref: r, data: d, merge: true }); },
      delete: (r) => { writes.push({ kind: "del", ref: r }); },
    });
    for (const w of writes) {
      if (w.kind === "del") { await c.query("DELETE FROM docs WHERE path = ?", [w.ref.path]); continue; }
      let data = w.data;
      if (w.merge) { const [rows] = await c.query("SELECT data FROM docs WHERE path = ?", [w.ref.path]); const old = (rows as { data: string }[])[0]; data = merge(old ? (JSON.parse(old.data) as Data) : {}, w.data); } else data = plain(data);
      await c.query("INSERT INTO docs (path, parent, id, data, updated_at) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data), updated_at = VALUES(updated_at)", [w.ref.path, w.ref.parent, w.ref.id, JSON.stringify(data), Date.now()]);
    }
    await c.commit();
    return out;
  } catch (e) { await c.rollback().catch(() => undefined); throw e; }
  finally { c.release(); }
}

export const sqlDb = {
  collection: (name: string) => new CollRef(name),
  doc: (path: string) => refAt(path),
  runTransaction,
  batch: () => new Batch(),
  async getAll(...refs: DocRef[]) {
    if (!refs.length) return [] as Snap[];
    const p = await schema();
    const [rows] = await p.query("SELECT path, data FROM docs WHERE path IN (?)", [refs.map((r) => r.path)]);
    const m = new Map((rows as { path: string; data: string }[]).map((r) => [r.path, JSON.parse(r.data) as Data]));
    return refs.map((r) => new Snap(r, m.get(r.path) ?? null));
  },
};

/* ---------- which store is live ---------- */
/** Our database is in use whenever it is configured. */
export async function sqlLive() { return sqlConfigured(); }

/** The store for hotel data: MySQL when configured, otherwise Firestore. */
export async function pubDb() {
  const { adminDb } = await import("./firebaseAdmin");
  return adminDb();
}

/** +n on a counter, for whichever store is live. */
export async function incr(n = 1) {
  return sqlConfigured() ? ({ [INC]: n } as unknown as FieldValue) : FieldValue.increment(n);
}
