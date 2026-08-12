import type { SQL } from "bun";
import { now, uid } from "../../lib/utils.ts";
import { badRequest, notFound } from "../../lib/errors.ts";
import { nonNegativeInt, nonNegativeNumber, positiveNumber, requiredString, slugify, stringArray } from "../../lib/validation.ts";

export interface ProductRow {
  id: string;
  store_id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  compare_at_price: number;
  category: string;
  images: string;
  tags: string;
  stock: number;
  status: string;
  featured: number;
  created_at: string;
  updated_at: string;
}

export interface ProductApi {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  comparePrice: number;
  compareAtPrice: number;
  category: string;
  images: string[];
  tags: string[];
  stock: number;
  status: string;
  featured: boolean;
  createdAt: string;
  updatedAt: string;
}

function parseJsonArray(raw: string): string[] {
  try {
    const v = JSON.parse(raw || "[]");
    return Array.isArray(v) ? v.filter((x: unknown) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function toProductApi(row: ProductRow): ProductApi {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    price: row.price,
    comparePrice: row.compare_at_price,
    compareAtPrice: row.compare_at_price,
    category: row.category,
    images: parseJsonArray(row.images),
    tags: parseJsonArray(row.tags),
    stock: row.stock,
    status: row.status,
    featured: row.featured === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function pickComparePrice(patch: Record<string, unknown>): number | undefined {
  const v = patch.compareAtPrice ?? patch.comparePrice;
  return v === undefined ? undefined : nonNegativeNumber(v, "Compare-at price");
}

export async function getProductRow(db: SQL, storeId: string, id: string): Promise<ProductRow | null> {
  const rows = await db`SELECT * FROM products WHERE id = ${id} AND store_id = ${storeId} LIMIT 1`;
  return (rows[0] as ProductRow) ?? null;
}

export async function getProduct(db: SQL, storeId: string, id: string): Promise<ProductApi | null> {
  const row = await getProductRow(db, storeId, id);
  return row ? toProductApi(row) : null;
}

export async function listProducts(
  db: SQL,
  storeId: string,
  filters: { category?: string; featured?: boolean; search?: string; status?: string } = {},
): Promise<ProductApi[]> {
  const conds: string[] = [];
  const values: unknown[] = [];
  const param = (v: unknown) => {
    values.push(v);
    return `$${values.length}`;
  };

  conds.push(`store_id = ${param(storeId)}`);

  if (filters.status && filters.status !== "all") {
    conds.push(`status = ${param(filters.status)}`);
  } else if (!filters.status) {
    conds.push(`status = ${param("active")}`);
  }
  if (filters.category) conds.push(`category = ${param(filters.category)}`);
  if (filters.featured !== undefined) conds.push(`featured = ${param(filters.featured ? 1 : 0)}`);
  if (filters.search) {
    const like = `%${filters.search}%`;
    conds.push(`(name LIKE ${param(like)} OR description LIKE ${param(like)} OR category LIKE ${param(like)})`);
  }

  const sql = `SELECT * FROM products WHERE ${conds.join(" AND ")} ORDER BY created_at DESC`;
  const rows = (await db.unsafe(sql, values)) as unknown as ProductRow[];
  return rows.map(toProductApi);
}

export async function createProduct(db: SQL, storeId: string, input: Record<string, unknown>): Promise<ProductApi> {
  const name = requiredString(input.name, "Product name", 200);
  const price = positiveNumber(input.price, "Price");
  const comparePrice = pickComparePrice(input) ?? 0;
  const stock = nonNegativeInt(input.stock, "Stock");
  const category = String(input.category ?? "").trim();
  const status = String(input.status ?? "draft");
  if (status !== "active" && status !== "draft") {
    throw badRequest("VALIDATION_ERROR", "Status must be 'active' or 'draft'");
  }
  if (status === "active" && !category) {
    throw badRequest("VALIDATION_ERROR", "Category is required for active products");
  }
  const images = stringArray(input.images, "Images");
  const tags = stringArray(input.tags, "Tags");
  const featured = Boolean(input.featured);

  const id = uid("prod");
  const t = now();
  await db`
    INSERT INTO products (id, store_id, name, slug, description, price, compare_at_price, category, images, tags, stock, status, featured, created_at, updated_at)
    VALUES (
      ${id}, ${storeId}, ${name}, ${slugify(name)}, ${String(input.description ?? "")}, ${price}, ${comparePrice},
      ${category}, ${JSON.stringify(images)}, ${JSON.stringify(tags)}, ${stock}, ${status}, ${featured ? 1 : 0}, ${t}, ${t}
    )
  `;
  const row = await getProductRow(db, storeId, id);
  if (!row) throw new Error("product insert failed");
  return toProductApi(row);
}

const UPDATABLE = ["name", "description", "price", "category", "stock", "status", "images", "tags", "featured"] as const;

export async function updateProduct(
  db: SQL,
  storeId: string,
  id: string,
  patch: Record<string, unknown>,
): Promise<ProductApi> {
  const existing = await getProductRow(db, storeId, id);
  if (!existing) throw notFound("PRODUCT_NOT_FOUND", "Product not found");

  const next: Partial<ProductRow> = {};
  for (const key of UPDATABLE) {
    if (!(key in patch)) continue;
    const value = patch[key];
    if (value === undefined || value === null) continue;
    switch (key) {
      case "name":
        next.name = requiredString(value, "Product name", 200);
        next.slug = slugify(next.name);
        break;
      case "description":
        next.description = String(value);
        break;
      case "price":
        next.price = positiveNumber(value, "Price");
        break;
      case "category":
        next.category = String(value).trim();
        break;
      case "stock":
        next.stock = nonNegativeInt(value, "Stock");
        break;
      case "status": {
        const s = String(value);
        if (s !== "active" && s !== "draft") {
          throw badRequest("VALIDATION_ERROR", "Status must be 'active' or 'draft'");
        }
        next.status = s;
        break;
      }
      case "images":
        next.images = JSON.stringify(stringArray(value, "Images"));
        break;
      case "tags":
        next.tags = JSON.stringify(stringArray(value, "Tags"));
        break;
      case "featured":
        next.featured = Boolean(value) ? 1 : 0;
        break;
    }
  }

  if (patch.comparePrice !== undefined || patch.compareAtPrice !== undefined) {
    next.compare_at_price = pickComparePrice(patch) ?? 0;
  }

  const merged: ProductRow = { ...existing, ...next };
  const finalStatus = merged.status;
  if (finalStatus === "active" && !merged.category) {
    throw badRequest("VALIDATION_ERROR", "Category is required for active products");
  }

  await db`
    UPDATE products
    SET name = ${merged.name}, slug = ${merged.slug}, description = ${merged.description},
        price = ${merged.price}, compare_at_price = ${merged.compare_at_price}, category = ${merged.category},
        images = ${merged.images}, tags = ${merged.tags}, stock = ${merged.stock},
        status = ${merged.status}, featured = ${merged.featured}, updated_at = ${now()}
    WHERE id = ${id} AND store_id = ${storeId}
  `;
  const updated = await getProductRow(db, storeId, id);
  if (!updated) throw new Error("product update failed");
  return toProductApi(updated);
}

export async function deleteProduct(db: SQL, storeId: string, id: string): Promise<void> {
  const existing = await getProductRow(db, storeId, id);
  if (!existing) throw notFound("PRODUCT_NOT_FOUND", "Product not found");
  await db`DELETE FROM products WHERE id = ${id} AND store_id = ${storeId}`;
}

export interface LegacyProduct {
  id: string;
  name: string;
  description: string;
  price: number;
  comparePrice: number;
  category: string;
  stock: number;
  images: string[];
  tags: string[];
  status: string;
  createdAt: string;
}

export async function replaceProducts(db: SQL, storeId: string, products: unknown): Promise<LegacyProduct[]> {
  if (!Array.isArray(products)) {
    throw badRequest("VALIDATION_ERROR", "products must be an array");
  }
  const mapped: LegacyProduct[] = [];
  await db.begin(async tx => {
    await tx`DELETE FROM products WHERE store_id = ${storeId}`;
    const t = now();
    for (const raw of products) {
      const p = raw as Record<string, unknown>;
      const name = requiredString(p.name, "Product name", 200);
      const price = nonNegativeNumber(p.price, "Price");
      const images = stringArray(p.images, "Images");
      const tags = stringArray(p.tags, "Tags");
      const stock = nonNegativeInt(p.stock, "Stock");
      const status = String(p.status ?? "active") === "draft" ? "draft" : "active";
      const item: LegacyProduct = {
        id: String(p.id ?? uid("prod")),
        name,
        description: String(p.description ?? ""),
        price,
        comparePrice: p.comparePrice !== undefined ? nonNegativeNumber(p.comparePrice, "Compare-at price") : 0,
        category: String(p.category ?? ""),
        stock,
        images,
        tags,
        status,
        createdAt: String(p.createdAt ?? t),
      };
      mapped.push(item);
      await tx`
        INSERT INTO products (id, store_id, name, slug, description, price, compare_at_price, category, images, tags, stock, status, featured, created_at, updated_at)
        VALUES (
          ${item.id}, ${storeId}, ${item.name}, ${slugify(item.name)}, ${item.description}, ${item.price}, ${item.comparePrice},
          ${item.category}, ${JSON.stringify(item.images)}, ${JSON.stringify(item.tags)}, ${item.stock}, ${item.status},
          ${p.featured ? 1 : 0}, ${item.createdAt}, ${t}
        )
      `;
    }
  });
  return mapped;
}
