import type { SQL } from "bun";
import { randomUUID } from "node:crypto";
import { config } from "../config.ts";
import { now } from "./utils.ts";
import { unauthorized } from "./errors.ts";
import type { RowResult } from "./sql-types.ts";

export interface MerchantPublic {
  id: string;
  name: string;
  email: string;
  username: string;
  display_name: string;
  role: string;
  createdAt: string;
}

interface SessionRow {
  token: string;
  merchant_id: string;
  expires_at: string;
}

export function readSessionToken(req: Request): string | null {
  const header = req.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    if (name === config.session.cookieName) {
      return part.slice(idx + 1).trim();
    }
  }
  return null;
}

export async function createSession(db: SQL, merchantId: string): Promise<string> {
  const token = randomUUID().replaceAll("-", "") + randomUUID().replaceAll("-", "");
  const expiresAt = new Date(Date.now() + config.session.ttlMs).toISOString();
  await db`
    INSERT INTO sessions (token, merchant_id, created_at, expires_at)
    VALUES (${token}, ${merchantId}, ${now()}, ${expiresAt})
  `;
  return token;
}

export async function destroySession(db: SQL, token: string | null): Promise<void> {
  if (!token) return;
  await db`DELETE FROM sessions WHERE token = ${token}`;
}

export async function getMerchantByToken(db: SQL, token: string | null): Promise<MerchantPublic | null> {
  if (!token) return null;
  const rows: RowResult = await db`
    SELECT m.id, m.name, m.email, m.role, m.created_at, m.last_login_at
    FROM sessions s
    JOIN merchants m ON m.id = s.merchant_id
    WHERE s.token = ${token} AND s.expires_at > ${now()}
  `;
  const row = rows[0];
  if (!row) return null;
  return merchantPublic(row as unknown as MerchantRow);
}

interface MerchantRow {
  id: string;
  name: string;
  email: string;
  role: string;
  created_at: string;
  last_login_at: string | null;
}

export function merchantPublic(row: MerchantRow): MerchantPublic {
  const local = (row.email ?? "").split("@")[0] ?? "";
  const nameSlug = (row.name ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    username: nameSlug || local || "merchant",
    display_name: row.name,
    role: row.role,
    createdAt: row.created_at,
  };
}

export async function requireAuth(db: SQL, req: Request): Promise<MerchantPublic> {
  const merchant = await getMerchantByToken(db, readSessionToken(req));
  if (!merchant) throw unauthorized();
  return merchant;
}

export function sessionCookie(token: string): string {
  const parts = [
    `${config.session.cookieName}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.floor(config.session.ttlMs / 1000)}`,
  ];
  if (config.session.secure) parts.push("Secure");
  return parts.join("; ");
}

export function clearSessionCookie(): string {
  return `${config.session.cookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}
