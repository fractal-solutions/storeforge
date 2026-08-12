import { getDb } from "../db/index.ts";
import { ok, errorResponse } from "../lib/http.ts";
import { requireStore, resolveStoreScope } from "../lib/context.ts";
import { getTracking, simulate } from "../modules/tracking/tracking.ts";

export const trackingRoutes = {
  "/api/v1/orders/:id/tracking": {
    GET: async (req: import("bun").BunRequest<"/api/v1/orders/:id/tracking">) => {
      const db = await getDb();
      const { store } = await resolveStoreScope(db, req);
      const payload = await getTracking(db, store.id, req.params.id);
      return ok(payload, "Tracking status");
    },
  },
  "/api/v1/orders/:id/tracking/simulate": {
    POST: async (req: import("bun").BunRequest<"/api/v1/orders/:id/tracking/simulate">) => {
      try {
        const db = await getDb();
        const { store } = await requireStore(db, req);
        const payload = await simulate(db, store.id, req.params.id);
        return ok(payload, "Tracking simulated");
      } catch (err) {
        return errorResponse(err);
      }
    },
  },
};
