import { getDb } from "../db/index.ts";
import { ok } from "../lib/http.ts";

export const healthRoutes = {
  "/api/v1/health": async () => {
    const db = await getDb();
    await db`SELECT 1`;
    return ok({ status: "ok", db: "connected", timestamp: new Date().toISOString() }, "Service healthy");
  },
};
