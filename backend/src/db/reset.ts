import { rmSync } from "node:fs";
import { config } from "../config.ts";
import { closeDb, getDb } from "./index.ts";

await closeDb();
for (const suffix of ["", "-wal", "-shm"]) {
  try {
    rmSync(config.dbFile + suffix, { force: true });
  } catch {
    // ignore
  }
}
await getDb();
console.log(`[db:reset] database reset and reseeded at ${config.dbFile}`);
