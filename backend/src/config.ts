import { resolve } from "node:path";
import { mkdirSync } from "node:fs";

const backendRoot = resolve(import.meta.dir, "..");
const repoRoot = resolve(backendRoot, "..");

const dataDir = resolve(process.env.STOREFORGE_DATA_DIR ?? resolve(backendRoot, "data"));
mkdirSync(dataDir, { recursive: true });

const dbUrl = process.env.STOREFORGE_DB ?? `sqlite://${resolve(dataDir, "storeforge.db").replaceAll("\\", "/")}`;

export const config = {
  port: Number(process.env.PORT ?? process.env.BUN_PORT ?? process.env.NODE_PORT ?? 3000),
  hostname: process.env.HOSTNAME ?? "0.0.0.0",
  appBaseUrl: (process.env.APP_BASE_URL ?? `http://localhost:${Number(process.env.PORT ?? process.env.BUN_PORT ?? process.env.NODE_PORT ?? 3000)}`).replace(/\/+$/, ""),
  backendRoot,
  repoRoot,
  publicDir: resolve(process.env.STOREFORGE_PUBLIC_DIR ?? repoRoot),
  dbUrl,
  dbFile: dbUrl.replace(/^sqlite:\/\//, ""),
  dataDir,

  session: {
    cookieName: "sf_session",
    ttlMs: 7 * 24 * 60 * 60 * 1000,
    secure: process.env.NODE_ENV === "production",
  },

  nanobanana: {
    apiUrl: process.env.NANOBANANA_API_URL ?? "",
    apiKey: process.env.NANOBANANA_API_KEY ?? "",
  },

  demo: {
    merchantEmail: process.env.DEMO_MERCHANT_EMAIL ?? "demo@storeforge.app",
    merchantPassword: process.env.DEMO_MERCHANT_PASSWORD ?? "storeforge",
  },
} as const;
