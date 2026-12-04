import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config, ensureDataDir } from "./config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const INT_KEYS = new Set([
  "id",
  "n",
  "user_id",
  "session_id",
  "partner_id",
  "score",
  "is_important",
  "is_banned",
  "created_by",
  "reporter_id",
  "target_user_id",
  "handled_by",
  "max_participants",
]);

const INSERT_ID_TABLES =
  /INSERT\s+INTO\s+(users|verification_codes|sessions|match_results|reports|announcements|feedback|dev_inbox)\b/i;

let db;

export function isPostgres(databaseUrl = process.env.DATABASE_URL || config.databaseUrl) {
  return Boolean(databaseUrl);
}

function normalizeValue(key, value) {
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "string" && INT_KEYS.has(key) && /^-?\d+$/.test(value)) return Number(value);
  return value;
}

function normalizeRow(row) {
  if (!row) return undefined;
  const out = {};
  for (const [k, v] of Object.entries(row)) out[k] = normalizeValue(k, v);
  return out;
}

function toPgParams(sql) {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

function splitStatements(sql) {
  return sql
    .split(";")
    .map((s) => s.trim())
    .filter((s) => s && !/^PRAGMA\b/i.test(s));
}

function readSchema(name) {
  return fs.readFileSync(path.join(__dirname, name), "utf8");
}

function makeApi(runQuery, execSql, beginTx) {
  const api = {
    dialect: "unknown",
    async exec(sql) {
      await execSql(sql);
    },
    async run(sql, ...params) {
      const res = await runQuery(sql, params, { wantId: INSERT_ID_TABLES.test(sql) });
      return { lastInsertRowid: res.lastInsertRowid, changes: res.changes };
    },
    async get(sql, ...params) {
      const res = await runQuery(sql, params);
      return res.rows[0];
    },
    async all(sql, ...params) {
      const res = await runQuery(sql, params);
      return res.rows;
    },
    prepare(sql) {
      return {
        get: (...params) => api.get(sql, ...params),
        all: (...params) => api.all(sql, ...params),
        run: (...params) => api.run(sql, ...params),
      };
    },
    async transaction(fn) {
      return beginTx(fn);
    },
    async close() {},
  };
  return api;
}

async function createSqlite(dbPath) {
  const { DatabaseSync } = await import("node:sqlite");
  if (dbPath !== ":memory:") {
    ensureDataDir(dbPath);
    fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
  }
  const instance = new DatabaseSync(dbPath);
  instance.exec("PRAGMA foreign_keys = ON;");
  if (dbPath !== ":memory:") instance.exec("PRAGMA journal_mode = WAL;");
  instance.exec(readSchema("schema.sql"));

  function runOn(target, sql, params) {
    const stmt = target.prepare(sql);
    const isSelect = /^\s*(SELECT|WITH|PRAGMA)\b/i.test(sql);
    if (isSelect) {
      const raw = params.length ? stmt.all(...params) : stmt.all();
      const rows = raw.map(normalizeRow);
      return { rows, lastInsertRowid: undefined, changes: 0 };
    }
    const info = params.length ? stmt.run(...params) : stmt.run();
    return {
      rows: [],
      lastInsertRowid: info.lastInsertRowid,
      changes: info.changes,
    };
  }

  const api = makeApi(
    async (sql, params) => runOn(instance, sql, params),
    async (sql) => {
      instance.exec(sql);
    },
    async (fn) => {
      instance.exec("BEGIN");
      try {
        const result = await fn(api);
        instance.exec("COMMIT");
        return result;
      } catch (err) {
        try {
          instance.exec("ROLLBACK");
        } catch {}
        throw err;
      }
    },
  );
  api.dialect = "sqlite";
  api.close = async () => {
    instance.close();
  };
  return api;
}

async function createPostgres(databaseUrl) {
  const { Pool, neonConfig } = await import("@neondatabase/serverless");
  if (typeof WebSocket !== "undefined") {
    neonConfig.webSocketConstructor = WebSocket;
  }
  const pool = new Pool({ connectionString: databaseUrl });

  async function runOn(client, sql, params, { wantId = false } = {}) {
    let text = sql;
    if (wantId && /^\s*INSERT\b/i.test(text) && !/\bRETURNING\b/i.test(text)) {
      text = `${text} RETURNING id`;
    }
    const result = await client.query(toPgParams(text), params);
    const rows = (result.rows || []).map(normalizeRow);
    return {
      rows,
      lastInsertRowid: rows[0]?.id,
      changes: result.rowCount ?? 0,
    };
  }

  async function execSql(sql) {
    const statements = splitStatements(sql);
    for (const stmt of statements) {
      await pool.query(stmt);
    }
  }

  await execSql(readSchema("schema.pg.sql"));

  const api = makeApi(
    (sql, params, opts) => runOn(pool, sql, params, opts),
    execSql,
    async (fn) => {
      const client = await pool.connect();
      const txApi = makeApi(
        (sql, params, opts) => runOn(client, sql, params, opts),
        async (sql) => {
          for (const stmt of splitStatements(sql)) await client.query(stmt);
        },
        async (inner) => inner(txApi),
      );
      txApi.dialect = "postgres";
      try {
        await client.query("BEGIN");
        const result = await fn(txApi);
        await client.query("COMMIT");
        return result;
      } catch (err) {
        try {
          await client.query("ROLLBACK");
        } catch {}
        throw err;
      } finally {
        client.release();
      }
    },
  );
  api.dialect = "postgres";
  api.close = async () => {
    await pool.end();
  };
  return api;
}

export async function getDb(dbPath = config.databasePath) {
  const databaseUrl = process.env.DATABASE_URL || config.databaseUrl;
  if (isPostgres(databaseUrl)) {
    if (db && db.dialect === "postgres") return db;
    const instance = await createPostgres(databaseUrl);
    db = instance;
    return instance;
  }
  if (db && db.dialect === "sqlite" && dbPath === config.databasePath) return db;
  const instance = await createSqlite(dbPath);
  if (dbPath === config.databasePath) db = instance;
  return instance;
}

export function nowIso() {
  return new Date().toISOString();
}

export async function closeDb() {
  if (db) {
    await db.close();
    db = null;
  }
}

export async function withTransaction(database, fn) {
  return database.transaction(fn);
}
