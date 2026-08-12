import type { SQL } from "bun";
import { now, uid } from "../../lib/utils.ts";
import { badRequest, conflict, notFound } from "../../lib/errors.ts";
import { currency, optionalEmail, requiredString, slugify } from "../../lib/validation.ts";
import { defaultConfig, defaultTheme, type StoreConfig, type StoreTheme } from "../../lib/defaults.ts";

export interface StoreRow {
  id: string;
  merchant_id: string;
  name: string;
  slug: string;
  description: string;
  currency: string;
  contact_email: string;
  logo_url: string;
  announcement_bar: string;
  theme: string;
  status: string;
  default_payment_gateway: string;
  created_at: string;
  updated_at: string;
}

export interface StoreApi {
  id: string;
  merchantId: string;
  name: string;
  slug: string;
  description: string;
  currency: string;
  contactEmail: string;
  logoUrl: string;
  announcementBar: string;
  theme: StoreTheme;
  status: string;
  defaultPaymentGateway: string;
  createdAt: string;
  updatedAt: string;
}

export async function getStoreByMerchantId(db: SQL, merchantId: string): Promise<StoreRow | null> {
  const rows = await db`SELECT * FROM stores WHERE merchant_id = ${merchantId} LIMIT 1`;
  return (rows[0] as StoreRow) ?? null;
}

export async function getStoreById(db: SQL, storeId: string): Promise<StoreRow | null> {
  const rows = await db`SELECT * FROM stores WHERE id = ${storeId} LIMIT 1`;
  return (rows[0] as StoreRow) ?? null;
}

export async function getStoreBySlug(db: SQL, slug: string): Promise<StoreRow | null> {
  const rows = await db`SELECT * FROM stores WHERE slug = ${slug} LIMIT 1`;
  return (rows[0] as StoreRow) ?? null;
}

export async function createStoreForMerchant(
  db: SQL,
  merchantId: string,
  name: string,
  slug?: string,
): Promise<StoreRow> {
  const storeId = uid("st");
  const t = now();

  const base = slugify(slug ?? name) || defaultConfig.storeSlug;
  let finalSlug = base;
  for (let i = 0; i < 5; i++) {
    const dup = await db`SELECT id FROM stores WHERE slug = ${finalSlug} LIMIT 1`;
    if (dup.length === 0) break;
    finalSlug = `${base}-${Math.floor(1000 + Math.random() * 9000)}`;
  }

  await db`
    INSERT INTO stores (id, merchant_id, name, slug, description, currency, contact_email, logo_url, announcement_bar, theme, status, default_payment_gateway, created_at, updated_at)
    VALUES (
      ${storeId}, ${merchantId}, ${name}, ${finalSlug},
      ${defaultConfig.storeDescription}, ${defaultConfig.currency},
      ${""}, ${""}, ${""}, ${JSON.stringify(defaultTheme)}, ${"live"}, ${"mock"}, ${t}, ${t}
    )
  `;
  const row = await getStoreById(db, storeId);
  if (!row) throw new Error("store insert failed");
  return row;
}

export function parseTheme(raw: string): StoreTheme {
  try {
    const parsed = JSON.parse(raw || "{}");
    return { ...defaultTheme, ...(parsed as Partial<StoreTheme>) };
  } catch {
    return { ...defaultTheme };
  }
}

export function toStoreApi(row: StoreRow): StoreApi {
  return {
    id: row.id,
    merchantId: row.merchant_id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    currency: row.currency,
    contactEmail: row.contact_email,
    logoUrl: row.logo_url,
    announcementBar: row.announcement_bar,
    theme: parseTheme(row.theme),
    status: row.status,
    defaultPaymentGateway: row.default_payment_gateway || "mock",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toConfig(row: StoreRow): StoreConfig {
  return {
    storeName: row.name,
    storeDescription: row.description,
    storeLogo: row.logo_url,
    currency: row.currency,
    contactEmail: row.contact_email,
    storeSlug: row.slug,
    announcementBar: row.announcement_bar,
  };
}

export function toTheme(row: StoreRow): StoreTheme {
  return parseTheme(row.theme);
}

const UPDATABLE = [
  "name",
  "slug",
  "description",
  "currency",
  "contactEmail",
  "logoUrl",
  "announcementBar",
  "status",
  "defaultPaymentGateway",
] as const;

export async function updateStore(
  db: SQL,
  storeId: string,
  patch: Record<string, unknown>,
  theme?: Partial<StoreTheme>,
): Promise<StoreRow> {
  const existing = await getStoreById(db, storeId);
  if (!existing) throw notFound("STORE_NOT_FOUND", "Store not found");

  const next: Partial<StoreRow> = {};
  for (const key of UPDATABLE) {
    if (!(key in patch)) continue;
    const value = patch[key];
    if (value === undefined || value === null) continue;
    switch (key) {
      case "name":
        next.name = requiredString(value, "Store name");
        break;
      case "slug":
        next.slug = requiredString(value, "Store slug", 60);
        break;
      case "description":
        next.description = String(value);
        break;
      case "currency":
        next.currency = currency(value);
        break;
      case "contactEmail":
        next.contact_email = optionalEmail(value);
        break;
      case "logoUrl":
        next.logo_url = String(value ?? "");
        break;
      case "announcementBar":
        next.announcement_bar = String(value ?? "");
        break;
      case "status":
        next.status = String(value);
        break;
      case "defaultPaymentGateway": {
        const gk = String(value);
        const { getGateway } = await import("../payments/index.ts");
        if (!getGateway(gk)) {
          throw badRequest("VALIDATION_ERROR", `Unknown payment gateway "${gk}"`);
        }
        next.default_payment_gateway = gk;
        break;
      }
    }
  }

  if (next.slug && next.slug !== existing.slug) {
    const dup = await db`SELECT id FROM stores WHERE slug = ${next.slug} AND id != ${storeId} LIMIT 1`;
    if (dup.length > 0) throw conflict("SLUG_TAKEN", `Slug "${next.slug}" is already taken`);
  }

  const merged: StoreRow = { ...existing, ...next };
  const themeJson = theme ? JSON.stringify({ ...parseTheme(existing.theme), ...theme }) : existing.theme;

  await db`
    UPDATE stores
    SET name = ${merged.name}, slug = ${merged.slug}, description = ${merged.description},
        currency = ${merged.currency}, contact_email = ${merged.contact_email}, logo_url = ${merged.logo_url},
        announcement_bar = ${merged.announcement_bar}, theme = ${themeJson}, status = ${merged.status},
        default_payment_gateway = ${merged.default_payment_gateway || "mock"},
        updated_at = ${now()}
    WHERE id = ${storeId}
  `;

  const updated = await getStoreById(db, storeId);
  if (!updated) throw new Error("store update failed");
  return updated;
}

export async function updateConfig(db: SQL, storeId: string, cfg: Record<string, unknown>): Promise<StoreRow> {
  const existing = await getStoreById(db, storeId);
  if (!existing) throw notFound("STORE_NOT_FOUND", "Store not found");
  const merged = { ...toConfig(existing), ...cfg };
  const name = requiredString(merged.storeName, "Store name");
  const slug = slugify(String(merged.storeSlug ?? name)) || defaultConfig.storeSlug;
  const dup = await db`SELECT id FROM stores WHERE slug = ${slug} AND id != ${storeId} LIMIT 1`;
  if (dup.length > 0) throw conflict("SLUG_TAKEN", `Slug "${slug}" is already taken`);
  const cur = currency(merged.currency);

  await db`
    UPDATE stores
    SET name = ${name}, slug = ${slug}, description = ${String(merged.storeDescription ?? "")},
        currency = ${cur}, contact_email = ${optionalEmail(merged.contactEmail)},
        logo_url = ${String(merged.storeLogo ?? "")}, announcement_bar = ${String(merged.announcementBar ?? "")},
        updated_at = ${now()}
    WHERE id = ${storeId}
  `;
  const updated = await getStoreById(db, storeId);
  if (!updated) throw new Error("store update failed");
  return updated;
}

export async function updateTheme(db: SQL, storeId: string, theme: Record<string, unknown>): Promise<StoreRow> {
  const existing = await getStoreById(db, storeId);
  if (!existing) throw notFound("STORE_NOT_FOUND", "Store not found");
  const merged = { ...parseTheme(existing.theme), ...theme };
  if (merged.gridColumns !== undefined) {
    const cols = Number(merged.gridColumns);
    if (!Number.isInteger(cols) || cols < 2 || cols > 4) {
      throw badRequest("VALIDATION_ERROR", "gridColumns must be 2, 3, or 4");
    }
  }
  await db`
    UPDATE stores SET theme = ${JSON.stringify(merged)}, updated_at = ${now()} WHERE id = ${storeId}
  `;
  const updated = await getStoreById(db, storeId);
  if (!updated) throw new Error("store update failed");
  return updated;
}
