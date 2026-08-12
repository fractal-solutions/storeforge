import type { Server } from "bun";
import { config } from "./config.ts";
import { getDb } from "./db/index.ts";
import { apiRoutes } from "./routes/index.ts";
import { staticFallback } from "./routes/static.ts";
import { errorResponse } from "./lib/http.ts";

export async function buildServer(): Promise<Server<undefined>> {
  await getDb();

  const server = Bun.serve({
    port: config.port,
    hostname: config.hostname,
    routes: apiRoutes as never,
    fetch: staticFallback,
    error: errorResponse,
    development: process.env.NODE_ENV !== "production",
  });

  return server;
}
