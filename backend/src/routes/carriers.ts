import { getDb } from "../db/index.ts";
import { ok, created, noContent, readJson, errorResponse } from "../lib/http.ts";
import { asRecord } from "../lib/validation.ts";
import { requireStore } from "../lib/context.ts";
import { listCarriers, createCarrier, updateCarrier, deleteCarrier } from "../modules/carriers/carriers.ts";

export const carrierRoutes = {
  "/api/v1/carriers": {
    GET: async (req: Request) => {
      const db = await getDb();
      const { store } = await requireStore(db, req);
      const carriers = await listCarriers(db, store.id);
      return ok(carriers, "Carrier list");
    },
    POST: async (req: Request) => {
      try {
        const db = await getDb();
        const { store } = await requireStore(db, req);
        const body = asRecord(await readJson(req));
        const carrier = await createCarrier(db, store.id, body);
        return created(carrier, "Carrier created");
      } catch (err) {
        return errorResponse(err);
      }
    },
  },
  "/api/v1/carriers/:id": {
    PATCH: async (req: import("bun").BunRequest<"/api/v1/carriers/:id">) => {
      try {
        const db = await getDb();
        const { store } = await requireStore(db, req);
        const body = asRecord(await readJson(req));
        const carrier = await updateCarrier(db, store.id, req.params.id, body);
        return ok(carrier, "Carrier updated");
      } catch (err) {
        return errorResponse(err);
      }
    },
    DELETE: async (req: import("bun").BunRequest<"/api/v1/carriers/:id">) => {
      const db = await getDb();
      const { store } = await requireStore(db, req);
      await deleteCarrier(db, store.id, req.params.id);
      return noContent();
    },
  },
};
