import type { SQL } from "bun";
import { requireAuth, type MerchantPublic } from "./auth.ts";
import { notFound } from "./errors.ts";
import { getStoreByMerchantId, getStoreBySlug, type StoreRow } from "../modules/stores/stores.ts";

export interface RequestContext {
  merchant: MerchantPublic;
  store: StoreRow;
}

export async function requireStore(db: SQL, req: Request): Promise<RequestContext> {
  const merchant = await requireAuth(db, req);
  const store = await getStoreByMerchantId(db, merchant.id);
  if (!store) throw notFound("STORE_NOT_FOUND", "No store exists for this account");
  return { merchant, store };
}

export interface PublicScope {
  store: StoreRow;
  merchant: MerchantPublic | null;
}

export async function resolveStoreScope(db: SQL, req: Request): Promise<PublicScope> {
  const url = new URL(req.url);
  const slug = url.searchParams.get("storeSlug");
  if (slug) {
    const store = await getStoreBySlug(db, slug);
    if (!store) throw notFound("STORE_NOT_FOUND", "Store not found");
    return { store, merchant: null };
  }
  const ctx = await requireStore(db, req);
  return { store: ctx.store, merchant: ctx.merchant };
}
