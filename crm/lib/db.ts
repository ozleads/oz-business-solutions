import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { EventEmitter } from "node:events";
import { mkdir, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function postgresUrl(): string | null {
  const url = process.env.DATABASE_URL?.trim() ?? "";
  if (url.startsWith("postgres://") || url.startsWith("postgresql://")) return url;
  return null;
}

type Queryable = {
  query: (text: string, params?: unknown[]) => Promise<{ rows: unknown[]; affectedRows?: number; fields?: { name: string; dataTypeID: number }[] }>;
  exec: (sql: string) => Promise<unknown>;
  close?: () => Promise<void>;
};

async function applySqlMigrations(db: Queryable) {
  await db.exec(`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`);
  const dir = path.join(process.cwd(), "migrations");
  const files = (await readdir(dir).catch(() => [] as string[])).filter((file) => file.endsWith(".sql")).sort();
  const done = new Set((await db.query("select name from schema_migrations")).rows.map((row) => String((row as { name: string }).name)));
  for (const file of files) {
    if (done.has(file)) continue;
    await db.exec(await readFile(path.join(dir, file), "utf8"));
    await db.query("insert into schema_migrations (name) values ($1)", [file]);
  }
}

function asPgValue(value: unknown): unknown {
  if (value instanceof Date) {
    return value.toISOString().replace("Z", "+00:00");
  }
  if (typeof value === "bigint") return value.toString();
  if (Array.isArray(value)) return value.map(asPgValue);
  return value;
}

function toPgResult(result: { rows: unknown[]; affectedRows?: number; fields?: { name: string; dataTypeID: number }[] }) {
  const fields = result.fields ?? [];
  const rows = (result.rows as Record<string, unknown>[]).map((row) =>
    (Array.isArray(row) ? row : fields.map((field) => row[field.name])).map(asPgValue),
  );
  return { rows, fields, rowCount: result.affectedRows ?? rows.length };
}

function createLocalPool(): pg.Pool {
  const pool = new EventEmitter() as pg.Pool;
  Object.setPrototypeOf(pool, pg.Pool.prototype);
  pool.options = { max: 1 } as pg.Pool["options"];
  let opening: Promise<Queryable> | null = null;
  const database = () => {
    opening ??= (async () => {
      const { PGlite } = await import("@electric-sql/pglite");
      const dir = path.join(process.cwd(), ".data", "pglite");
      await mkdir(dir, { recursive: true });
      const db = new PGlite(dir);
      await db.waitReady;
      await applySqlMigrations(db);
      return db;
    })();
    return opening;
  };
  const client = async () => {
    const db = await database();
    const wrapped = {
      query(config: string | { text: string; values?: unknown[] }, values?: unknown[]) {
        const text = typeof config === "string" ? config : config.text;
        const params = typeof config === "string" ? values : config.values;
        return db.query(text, params).then((result) => toPgResult(result));
      },
      release() {},
      on() {
        return wrapped;
      },
      removeListener() {
        return wrapped;
      },
    };
    return wrapped as unknown as pg.PoolClient;
  };
  pool.connect = ((callback?: (err: Error | undefined, client: pg.PoolClient, done: () => void) => void) => {
    const pending = client();
    if (typeof callback === "function") {
      pending.then((conn) => callback(undefined, conn, () => conn.release())).catch((err: Error) => callback(err, undefined as unknown as pg.PoolClient, () => {}));
      return undefined as unknown as Promise<pg.PoolClient>;
    }
    return pending;
  }) as pg.Pool["connect"];
  pool.query = ((config: unknown, values?: unknown) => {
    const text = typeof config === "string" ? config : (config as { text: string }).text;
    const params = typeof config === "string" ? (Array.isArray(values) ? values : undefined) : (config as { values?: unknown[] }).values;
    return database().then((db) => db.query(text, params).then((result) => toPgResult(result)));
  }) as pg.Pool["query"];
  pool.end = (async () => {
    if (opening) {
      const db = await opening;
      opening = null;
      await db.close?.();
    }
  }) as pg.Pool["end"];
  return pool;
}

function createPrisma(): PrismaClient {
  const url = postgresUrl();
  const pool = url ? new pg.Pool({ connectionString: url, max: 5 }) : createLocalPool();
  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter, log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"] });
}

export const prisma = globalForPrisma.prisma ?? createPrisma();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
