import { getDb } from "../db/index.ts";
import { ok, created, noContent, readJson, errorResponse } from "../lib/http.ts";
import { asRecord } from "../lib/validation.ts";
import { requireStore } from "../lib/context.ts";
import { listProducts, getProduct, createProduct, updateProduct, deleteProduct } from "../modules/products/products.ts";

function queryFlags(req: Request): Record<string, string> {
  const url = new URL(req.url);
  return Object.fromEntries(url.searchParams.entries());
}

export const productRoutes = {
  "/api/v1/products": {
    GET: async (req: Request) => {
      const db = await getDb();
      const { store } = await requireStore(db, req);
      const q = queryFlags(req);
      const products = await listProducts(db, store.id, {
        category: q.category || undefined,
        featured: q.featured !== undefined ? q.featured === "true" || q.featured === "1" : undefined,
        search: q.search || q.q || undefined,
        status: q.status || undefined,
      });
      return ok(products, "Product list");
    },
    POST: async (req: Request) => {
      try {
        const db = await getDb();
        const { store } = await requireStore(db, req);
        const body = asRecord(await readJson(req));
        const product = await createProduct(db, store.id, body);
        return created(product, "Product created");
      } catch (err) {
        return errorResponse(err);
      }
    },
  },
  "/api/v1/products/:id": {
    GET: async (req: import("bun").BunRequest<"/api/v1/products/:id">) => {
      const db = await getDb();
      const { store } = await requireStore(db, req);
      const product = await getProduct(db, store.id, req.params.id);
      if (!product) return new Response(null, { status: 404 });
      return ok(product, "Product");
    },
    PATCH: async (req: import("bun").BunRequest<"/api/v1/products/:id">) => {
      try {
        const db = await getDb();
        const { store } = await requireStore(db, req);
        const body = asRecord(await readJson(req));
        const product = await updateProduct(db, store.id, req.params.id, body);
        return ok(product, "Product updated");
      } catch (err) {
        return errorResponse(err);
      }
    },
    DELETE: async (req: import("bun").BunRequest<"/api/v1/products/:id">) => {
      const db = await getDb();
      const { store } = await requireStore(db, req);
      await deleteProduct(db, store.id, req.params.id);
      return noContent();
    },
  },
};
