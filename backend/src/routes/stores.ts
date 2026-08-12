import { getDb } from "../db/index.ts";
import { ok, readJson, errorResponse } from "../lib/http.ts";
import { asRecord } from "../lib/validation.ts";
import { requireStore } from "../lib/context.ts";
import { toStoreApi, updateStore } from "../modules/stores/stores.ts";
import type { StoreTheme } from "../lib/defaults.ts";

export const storeRoutes = {
  "/api/v1/stores/me": {
    GET: async (req: Request) => {
      const db = await getDb();
      const { store } = await requireStore(db, req);
      return ok(toStoreApi(store), "Store profile");
    },
    PATCH: async (req: Request) => {
      try {
        const db = await getDb();
        const { store } = await requireStore(db, req);
        const body = asRecord(await readJson(req));
        const theme =
          body.theme && typeof body.theme === "object" && !Array.isArray(body.theme)
            ? (body.theme as unknown as StoreTheme)
            : undefined;
        const updated = await updateStore(db, store.id, body, theme);
        return ok(toStoreApi(updated), "Store updated");
      } catch (err) {
        return errorResponse(err);
      }
    },
  },
};
