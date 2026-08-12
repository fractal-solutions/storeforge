import { getDb } from "../db/index.ts";
import { fail, errorResponse, readJson } from "../lib/http.ts";
import { asRecord } from "../lib/validation.ts";
import { requireStore } from "../lib/context.ts";
import { toConfig, toTheme, updateConfig, updateTheme, type StoreRow } from "../modules/stores/stores.ts";
import { listProducts, replaceProducts } from "../modules/products/products.ts";
import { listOrdersLegacy, replaceOrdersLegacy, customersAggregate } from "../modules/orders/orders.ts";
import { legacyAuthUser, legacyAuthLogin, legacyAuthLogout } from "./auth.ts";

async function requireStoreOf(req: Request): Promise<StoreRow> {
  const db = await getDb();
  const { store } = await requireStore(db, req);
  return store;
}

export const legacyRoutes = {
  "/api/auth/user": {
    GET: legacyAuthUser,
  },
  "/api/auth/login": {
    GET: legacyAuthLogin,
  },
  "/api/auth/logout": {
    POST: legacyAuthLogout,
  },
};

export async function legacyDataHandler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const key = url.pathname.replace("/api/data/", "");
  const db = await getDb();

  try {
    switch (key) {
      case "storeforge-config": {
        const store = await requireStoreOf(req);
        if (req.method === "POST") {
          const body = asRecord(await readJson(req));
          const updated = await updateConfig(db, store.id, body);
          return Response.json(toConfig(updated));
        }
        return Response.json(toConfig(store));
      }
      case "storeforge-theme": {
        const store = await requireStoreOf(req);
        if (req.method === "POST") {
          const body = asRecord(await readJson(req));
          const updated = await updateTheme(db, store.id, body);
          return Response.json(toTheme(updated));
        }
        return Response.json(toTheme(store));
      }
      case "storeforge-products": {
        const store = await requireStoreOf(req);
        if (req.method === "POST") {
          const body = asRecord(await readJson(req));
          const products = await replaceProducts(db, store.id, body.products);
          return Response.json({ products });
        }
        const products = await listProducts(db, store.id, { status: "all" });
        return Response.json({ products });
      }
      case "storeforge-orders": {
        const store = await requireStoreOf(req);
        if (req.method === "POST") {
          const body = asRecord(await readJson(req));
          const orders = await replaceOrdersLegacy(db, store.id, body.orders);
          return Response.json({ orders });
        }
        const orders = await listOrdersLegacy(db, store.id);
        return Response.json({ orders });
      }
      case "storeforge-customers": {
        const store = await requireStoreOf(req);
        if (req.method === "POST") {
          const body = asRecord(await readJson(req));
          void body.customers;
        }
        const customers = await customersAggregate(db, store.id);
        return Response.json({ customers });
      }
      default:
        return fail(404, "NOT_FOUND", `Unknown data key "${key}"`);
    }
  } catch (err) {
    return errorResponse(err);
  }
}
