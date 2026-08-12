import { getDb } from "../db/index.ts";
import { ok, created, readJson, errorResponse } from "../lib/http.ts";
import { asRecord } from "../lib/validation.ts";
import { requireStore } from "../lib/context.ts";
import { listGateways, getGateway, type GatewayContext } from "../modules/payments/index.ts";
import { getSettings, saveSettings, maskConfig } from "../modules/payments/settings.ts";
import { config } from "../config.ts";
import {
  applyParsedCallback,
  getPaymentsForOrder,
  latestPendingPayment,
} from "../modules/payments/payments.ts";
import { darajaGateway } from "../modules/payments/daraja.ts";
import type { StoreRow } from "../modules/stores/stores.ts";

async function storeOf(req: Request): Promise<StoreRow> {
  const db = await getDb();
  const { store } = await requireStore(db, req);
  return store;
}

async function gatewayView(db: Awaited<ReturnType<typeof getDb>>, storeId: string, key: string) {
  const gw = getGateway(key);
  if (!gw) return null;
  const settings = await getSettings(db, storeId, key);
  const raw = settings?.config ?? {};
  return {
    ...gw.descriptor(),
    enabled: settings?.enabled ?? false,
    configured: gw.isConfigured(raw),
    config: maskConfig(key, raw),
    updatedAt: settings?.updatedAt ?? null,
  };
}

export const paymentRoutes = {
  "/api/v1/payments/gateways": {
    GET: async (req: Request) => {
      const db = await getDb();
      const store = await storeOf(req);
      const views = [];
      for (const gw of listGateways()) {
        const view = await gatewayView(db, store.id, gw.key);
        if (view) views.push(view);
      }
      return ok(views, "Payment gateways");
    },
  },
  "/api/v1/payments/gateways/:key": {
    GET: async (req: import("bun").BunRequest<"/api/v1/payments/gateways/:key">) => {
      const db = await getDb();
      const store = await storeOf(req);
      const view = await gatewayView(db, store.id, req.params.key);
      if (!view) return ok(null, "Unknown gateway", 404);
      return ok(view, "Gateway settings");
    },
    PUT: async (req: import("bun").BunRequest<"/api/v1/payments/gateways/:key">) => {
      try {
        const db = await getDb();
        const store = await storeOf(req);
        const body = asRecord(await readJson(req));
        const saved = await saveSettings(db, store.id, req.params.key, {
          enabled: body.enabled !== undefined ? Boolean(body.enabled) : undefined,
          config: body.config && typeof body.config === "object" ? (body.config as Record<string, unknown>) : undefined,
        });
        const view = await gatewayView(db, store.id, req.params.key);
        return created({ ...view, enabled: saved.enabled, config: maskConfig(req.params.key, saved.config) }, "Gateway settings saved");
      } catch (err) {
        return errorResponse(err);
      }
    },
  },
  "/api/v1/orders/:id/payments": {
    GET: async (req: import("bun").BunRequest<"/api/v1/orders/:id/payments">) => {
      const db = await getDb();
      const store = await storeOf(req);
      const payments = await getPaymentsForOrder(db, store.id, req.params.id);
      return ok(payments, "Order payments");
    },
  },
  "/api/v1/orders/:id/payments/simulate-callback": {
    POST: async (req: import("bun").BunRequest<"/api/v1/orders/:id/payments/simulate-callback">) => {
      try {
        const db = await getDb();
        const store = await storeOf(req);
        const payment = await latestPendingPayment(db, store.id, req.params.id);
        if (!payment) {
          return ok(null, "No pending payment to simulate", 404);
        }
        const result = await applyParsedCallback(db, payment.gateway, {
          reference: payment.transactionId || payment.reference,
          status: "paid",
          transactionId: `MOCK-${Math.floor(10000000 + Math.random() * 89999999)}`,
          message: "Simulated gateway confirmation (demo)",
          raw: { simulated: true },
        });
        if (!result) {
          return ok(null, "Could not resolve payment for callback", 404);
        }
        return ok(result, "Payment confirmed (simulated)");
      } catch (err) {
        return errorResponse(err);
      }
    },
  },
  "/api/v1/payments/gateways/daraja/balance": {
    POST: async (req: Request) => {
      try {
        const db = await getDb();
        const store = await storeOf(req);
        const settings = await getSettings(db, store.id, "daraja");
        if (!settings?.enabled || !darajaGateway.isConfigured(settings.config)) {
          return ok(null, "Daraja is not configured", 400);
        }
        const ctx: GatewayContext = { appBaseUrl: config.appBaseUrl, storeId: store.id };
        const result = await darajaGateway.accountBalance!(settings.config, ctx);
        return ok(result, "Balance enquiry initiated");
      } catch (err) {
        return errorResponse(err);
      }
    },
  },
  "/api/v1/payments/gateways/daraja/callback": {
    POST: async (req: Request) => {
      try {
        const db = await getDb();
        const body = await readJson(req);
        const { handleGatewayCallback } = await import("../modules/payments/payments.ts");
        const handled = await handleGatewayCallback(db, "daraja", body);
        if (!handled) {
          console.log("[payments] daraja callback unmatched:", JSON.stringify(body).slice(0, 300));
        }
        return Response.json({ ResultCode: 0, ResultDesc: "Success" });
      } catch {
        return Response.json({ ResultCode: 1, ResultDesc: "Invalid callback" }, { status: 200 });
      }
    },
  },
  "/api/v1/payments/gateways/daraja/c2b/confirmation": {
    POST: async (req: Request) => {
      try {
        const db = await getDb();
        const body = await readJson(req);
        const parsed = (await darajaGateway.handleC2BConfirmation?.({}, body)) ?? null;
        if (parsed) {
          await applyParsedCallback(db, "daraja", parsed);
        }
        return Response.json({ ResultCode: 0, ResultDesc: "Success" });
      } catch {
        return Response.json({ ResultCode: 1, ResultDesc: "Error" }, { status: 200 });
      }
    },
  },
  "/api/v1/payments/gateways/daraja/c2b/validation": {
    POST: async (req: Request) => {
      void req;
      return Response.json({ ResultCode: 0, ResultDesc: "Accepted" });
    },
  },
};
