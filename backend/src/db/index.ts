import { SQL } from "bun";
import { config } from "../config.ts";
import { schemaSql } from "./schema.ts";
import { seedIfEmpty } from "./seed.ts";

let db: SQL | null = null;

async function ensureColumn(db: SQL, table: string, column: string, ddl: string): Promise<void> {
  const cols = (await db.unsafe(`PRAGMA table_info("${table}")`)) as { name: string }[];
  if (!cols.some(c => c.name === column)) {
    await db.unsafe(`ALTER TABLE "${table}" ADD COLUMN ${ddl}`);
  }
}

export async function getDb(): Promise<SQL> {
  if (db) return db;
  const instance = new SQL(config.dbUrl, { adapter: "sqlite" });
  await instance`PRAGMA foreign_keys = ON`;
  await instance`PRAGMA journal_mode = WAL`;
  await instance`PRAGMA busy_timeout = 5000`;
  await instance.unsafe(schemaSql);

  await ensureColumn(instance, "stores", "default_payment_gateway", `default_payment_gateway TEXT NOT NULL DEFAULT 'mock'`);
  for (const [column, ddl] of [
    ["payment_status", `payment_status TEXT NOT NULL DEFAULT 'unpaid'`],
    ["payment_gateway", `payment_gateway TEXT NOT NULL DEFAULT ''`],
    ["payment_reference", `payment_reference TEXT NOT NULL DEFAULT ''`],
    ["payment_transaction_id", `payment_transaction_id TEXT NOT NULL DEFAULT ''`],
  ] as const) {
    await ensureColumn(instance, "orders", column, ddl);
  }

  db = instance;
  await seedIfEmpty(instance);
  return instance;
}

export function closeDb(): Promise<void> {
  if (!db) return Promise.resolve();
  const instance = db;
  db = null;
  return instance.close();
}
