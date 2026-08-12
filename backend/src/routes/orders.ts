import { getDb } from "../db/index.ts";
import { ok, created, readJson, errorResponse } from "../lib/http.ts";
import { asRecord } from "../lib/validation.ts";
import { requireStore, resolveStoreScope } from "../lib/context.ts";
import { listOrders, getOrder, createOrder, updateOrderStatus, assignCarrier } from "../modules/orders/orders.ts";

export const orderRoutes = {
  "/api/v1/orders": {
    GET: async (req: Request) => {
      const db = await getDb();
      const { store } = await requireStore(db, req);
      const status = new URL(req.url).searchParams.get("status") || undefined;
      const orders = await listOrders(db, store.id, { status });
      return ok(orders, "Order list");
    },
    POST: async (req: Request) => {
      try {
        const db = await getDb();
        const { store } = await resolveStoreScope(db, req);
        const body = asRecord(await readJson(req));
        const customer = body.customer && typeof body.customer === "object" ? body.customer : {};
        const order = await createOrder(db, store.id, {
          customer: customer as unknown as { name: string; email: string; phone?: string; address?: string },
          items: (body.items as { productId: string; quantity: number }[]) ?? [],
          deliveryType: body.deliveryType !== undefined ? String(body.deliveryType) : undefined,
          carrierId: body.carrierId !== undefined ? String(body.carrierId) : undefined,
        });
        return created(order, "Order placed");
      } catch (err) {
        return errorResponse(err);
      }
    },
  },
  "/api/v1/orders/:id": {
    GET: async (req: import("bun").BunRequest<"/api/v1/orders/:id">) => {
      const db = await getDb();
      const { store } = await requireStore(db, req);
      const order = await getOrder(db, store.id, req.params.id);
      return ok(order, "Order");
    },
  },
  "/api/v1/orders/:id/status": {
    PATCH: async (req: import("bun").BunRequest<"/api/v1/orders/:id/status">) => {
      try {
        const db = await getDb();
        const { store } = await requireStore(db, req);
        const body = asRecord(await readJson(req));
        const status = String(body.status ?? "");
        const order = await updateOrderStatus(db, store.id, req.params.id, status);
        return ok(order, "Order status updated");
      } catch (err) {
        return errorResponse(err);
      }
    },
  },
  "/api/v1/orders/:id/pay": {
    POST: async (req: import("bun").BunRequest<"/api/v1/orders/:id/pay">) => {
      try {
        const db = await getDb();
        const { store } = await requireStore(db, req);
        const body = asRecord(await readJson(req));
        const { payOrder } = await import("../modules/payments/payments.ts");
        const order = await payOrder(db, store, req.params.id, {
          gateway: body.gateway !== undefined ? String(body.gateway) : undefined,
          phone: body.phone !== undefined ? String(body.phone) : undefined,
        });
        return ok(order, "Payment initiated");
      } catch (err) {
        return errorResponse(err);
      }
    },
  },
  "/api/v1/orders/:id/assign-carrier": {
    POST: async (req: import("bun").BunRequest<"/api/v1/orders/:id/assign-carrier">) => {
      try {
        const db = await getDb();
        const { store } = await requireStore(db, req);
        const body = asRecord(await readJson(req));
        const carrierId = String(body.carrierId ?? "");
        const order = await assignCarrier(db, store.id, req.params.id, carrierId);
        return ok(order, "Carrier assigned");
      } catch (err) {
        return errorResponse(err);
      }
    },
  },
};
