import type { SQL } from "bun";
import { now } from "../../lib/utils.ts";
import { badRequest } from "../../lib/errors.ts";
import type { Row } from "../../lib/sql-types.ts";
import { getGateway } from "./index.ts";

export const SECRET_MASK = "••••••••";

export interface PaymentSettings {
  gateway: string;
  enabled: boolean;
  config: Record<string, string>;
  updatedAt: string;
}

export interface PaymentSettingsInput {
  enabled?: boolean;
  config?: Record<string, unknown>;
}

function parseConfig(raw: string): Record<string, string> {
  try {
    const parsed = JSON.parse(raw || "{}");
    if (parsed && typeof parsed === "object") {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        out[k] = String(v ?? "");
      }
      return out;
    }
  } catch {
    // ignore
  }
  return {};
}

export async function getSettings(db: SQL, storeId: string, gatewayKey: string): Promise<PaymentSettings | null> {
  const rows = await db`
    SELECT * FROM payment_settings WHERE store_id = ${storeId} AND gateway = ${gatewayKey} LIMIT 1
  `;
  const row = rows[0] as Row | undefined;
  if (!row) return null;
  return {
    gateway: String(row.gateway),
    enabled: row.enabled === 1,
    config: parseConfig(String(row.config)),
    updatedAt: String(row.updated_at),
  };
}

export async function saveSettings(
  db: SQL,
  storeId: string,
  gatewayKey: string,
  input: PaymentSettingsInput,
): Promise<PaymentSettings> {
  const gw = getGateway(gatewayKey);
  if (!gw) throw badRequest("UNKNOWN_GATEWAY", `Unknown payment gateway "${gatewayKey}"`);

  const existing = (await getSettings(db, storeId, gatewayKey)) ?? { enabled: false, config: {} };
  const fieldKeys = new Set(gw.descriptor().credentialFields.map(f => f.key));
  const nextConfig: Record<string, string> = { ...existing.config };

  if (input.config) {
    for (const [key, value] of Object.entries(input.config)) {
      if (!fieldKeys.has(key)) continue;
      const raw = String(value ?? "");
      if (raw === SECRET_MASK || raw === "") continue;
      nextConfig[key] = raw;
    }
  }
  const enabled = input.enabled !== undefined ? Boolean(input.enabled) : existing.enabled;
  const t = now();

  await db`
    INSERT INTO payment_settings (store_id, gateway, enabled, config, updated_at)
    VALUES (${storeId}, ${gatewayKey}, ${enabled ? 1 : 0}, ${JSON.stringify(nextConfig)}, ${t})
    ON CONFLICT (store_id, gateway) DO UPDATE SET
      enabled = excluded.enabled,
      config = excluded.config,
      updated_at = excluded.updated_at
  `;

  return { gateway: gatewayKey, enabled, config: nextConfig, updatedAt: t };
}

export function maskConfig(gatewayKey: string, config: Record<string, string>): Record<string, string> {
  const gw = getGateway(gatewayKey);
  const maskKeys = gw
    ? gw.descriptor().credentialFields.filter(f => f.type === "password").map(f => f.key)
    : [];
  const out: Record<string, string> = { ...config };
  for (const key of maskKeys) {
    if (out[key]) out[key] = SECRET_MASK;
  }
  return out;
}

export async function isGatewayReady(db: SQL, storeId: string, gatewayKey: string): Promise<boolean> {
  const gw = getGateway(gatewayKey);
  if (!gw) return false;
  if (!gw.descriptor().requiresCredentials) return true;
  const settings = await getSettings(db, storeId, gatewayKey);
  return Boolean(settings?.enabled && gw.isConfigured(settings.config));
}
