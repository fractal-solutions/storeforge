import type { SQL } from "bun";
import { now, uid } from "../../lib/utils.ts";
import { badRequest, notFound } from "../../lib/errors.ts";
import type { Row } from "../../lib/sql-types.ts";
import { config } from "../../config.ts";
import { getGateway, type GatewayContext, type PaymentStatus } from "./index.ts";
import { getSettings, isGatewayReady } from "./settings.ts";
import { getOrderRow, hydrateOrder, type OrderApi, type OrderRow } from "../orders/orders.ts";
import type { StoreRow } from "../stores/stores.ts";

export interface PaymentRow {
  id: string;
  store_id: string;
  order_id: string;
  gateway: string;
  amount: number;
  currency: string;
  phone: string;
  status: string;
  reference: string;
  transaction_id: string;
  meta: string;
  created_at: string;
  updated_at: string;
}

export interface PaymentApi {
  id: string;
  storeId: string;
  orderId: string;
  gateway: string;
  amount: number;
  currency: string;
  phone: string;
  status: PaymentStatus;
  reference: string;
  transactionId: string;
  meta: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

function parseMeta(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw || "{}");
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function toPaymentApi(row: PaymentRow): PaymentApi {
  return {
    id: row.id,
    storeId: row.store_id,
    orderId: row.order_id,
    gateway: row.gateway,
    amount: row.amount,
    currency: row.currency,
    phone: row.phone,
    status: row.status as PaymentStatus,
    reference: row.reference,
    transactionId: row.transaction_id,
    meta: parseMeta(row.meta),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getPayment(db: SQL, storeId: string, paymentId: string): Promise<PaymentApi | null> {
  const rows = await db`SELECT * FROM payments WHERE id = ${paymentId} AND store_id = ${storeId} LIMIT 1`;
  const row = rows[0] as PaymentRow | undefined;
  return row ? toPaymentApi(row) : null;
}

export async function getPaymentsForOrder(db: SQL, storeId: string, orderId: string): Promise<PaymentApi[]> {
  const rows = (await db`SELECT * FROM payments WHERE store_id = ${storeId} AND order_id = ${orderId} ORDER BY created_at ASC`) as unknown as PaymentRow[];
  return rows.map(toPaymentApi);
}

async function insertPayment(
  db: SQL,
  input: { id: string; storeId: string; orderId: string; gateway: string; amount: number; currency: string; phone: string; reference: string },
): Promise<PaymentRow> {
  const t = now();
  await db`
    INSERT INTO payments (id, store_id, order_id, gateway, amount, currency, phone, status, reference, transaction_id, meta, created_at, updated_at)
    VALUES (
      ${input.id}, ${input.storeId}, ${input.orderId}, ${input.gateway}, ${input.amount}, ${input.currency},
      ${input.phone}, ${"pending"}, ${input.reference}, ${""}, ${"{}"}, ${t}, ${t}
    )
  `;
  const rows = await db`SELECT * FROM payments WHERE id = ${input.id} LIMIT 1`;
  return rows[0] as PaymentRow;
}

async function setPaymentStatus(
  db: SQL,
  paymentId: string,
  update: { status: PaymentStatus; transactionId?: string; reference?: string; message?: string; meta?: Record<string, unknown> },
): Promise<void> {
  const rows = await db`SELECT * FROM payments WHERE id = ${paymentId} LIMIT 1`;
  const payment = rows[0] as PaymentRow | undefined;
  if (!payment) throw notFound("PAYMENT_NOT_FOUND", "Payment not found");

  const nextMeta = { ...parseMeta(payment.meta), ...(update.meta ?? {}) };
  if (update.message) nextMeta.message = update.message;
  const transactionId = update.transactionId ?? payment.transaction_id;

  await db`
    UPDATE payments
    SET status = ${update.status}, transaction_id = ${transactionId},
        reference = ${update.reference ?? payment.reference}, meta = ${JSON.stringify(nextMeta)},
        updated_at = ${now()}
    WHERE id = ${paymentId}
  `;

  await db`
    UPDATE orders
    SET payment_status = ${update.status},
        payment_gateway = ${payment.gateway},
        payment_reference = ${update.reference ?? payment.reference},
        payment_transaction_id = ${transactionId},
        updated_at = ${now()}
    WHERE id = ${payment.order_id}
  `;
}

export async function payOrder(
  db: SQL,
  store: StoreRow,
  orderId: string,
  input: { gateway?: string; phone?: string },
): Promise<OrderApi> {
  const order = await getOrderRow(db, store.id, orderId);
  if (!order) throw notFound("ORDER_NOT_FOUND", "Order not found");
  if (order.payment_status === "paid") throw badRequest("ALREADY_PAID", "This order is already paid");
  if (order.payment_status === "pending") throw badRequest("PAYMENT_IN_PROGRESS", "A payment is already pending for this order");

  const gatewayKey = input.gateway || store.default_payment_gateway || "mock";
  const gw = getGateway(gatewayKey);
  if (!gw) throw badRequest("UNKNOWN_GATEWAY", `Unknown payment gateway "${gatewayKey}"`);

  if (gw.descriptor().requiresCredentials && !(await isGatewayReady(db, store.id, gatewayKey))) {
    throw badRequest(
      "GATEWAY_NOT_CONFIGURED",
      `Payment gateway "${gatewayKey}" is not configured yet. Add your M-PESA credentials under Settings → Payments.`,
    );
  }

  const settings = (await getSettings(db, store.id, gatewayKey)) ?? { config: {}, enabled: false };
  const amount = order.total;
  const currency = store.currency;

  const paymentRow = await insertPayment(db, {
    id: uid("pay"),
    storeId: store.id,
    orderId,
    gateway: gatewayKey,
    amount,
    currency,
    phone: input.phone ?? "",
    reference: orderId,
  });

  const ctx: GatewayContext = { appBaseUrl: config.appBaseUrl, storeId: store.id };
  let result;
  try {
    result = await gw.initiatePayment(settings.config, {
      orderId,
      amount,
      currency,
      phone: input.phone,
      reference: orderId,
      description: `Order ${orderId}`,
    }, ctx);
  } catch (err) {
    await setPaymentStatus(db, paymentRow.id, {
      status: "failed",
      message: err instanceof Error ? err.message : "Payment gateway error",
    });
    throw err;
  }

  await setPaymentStatus(db, paymentRow.id, {
    status: result.status,
    transactionId: result.transactionId,
    reference: result.reference,
    message: result.message,
    meta: {
      merchantRequestId: result.reference,
      checkoutRequestId: result.transactionId,
      raw: result.raw,
    },
  });

  const updated = await getOrderRow(db, store.id, orderId);
  if (!updated) throw new Error("order not found after payment");
  return hydrateOrder(db, updated);
}

export async function confirmPayment(
  db: SQL,
  storeId: string,
  paymentId: string,
  input: { status?: PaymentStatus; transactionId?: string },
): Promise<{ payment: PaymentApi; order: OrderApi }> {
  const payment = await getPayment(db, storeId, paymentId);
  if (!payment) throw notFound("PAYMENT_NOT_FOUND", "Payment not found");
  const status = (input.status ?? "paid") as PaymentStatus;
  await setPaymentStatus(db, paymentId, { status, transactionId: input.transactionId });
  const orderRow = await getOrderRow(db, storeId, payment.orderId);
  if (!orderRow) throw new Error("order not found");
  return { payment: (await getPayment(db, storeId, paymentId))!, order: await hydrateOrder(db, orderRow) };
}

export async function handleGatewayCallback(
  db: SQL,
  gatewayKey: string,
  body: unknown,
): Promise<{ payment: PaymentApi; order: OrderApi } | null> {
  const gw = getGateway(gatewayKey);
  if (!gw?.handleCallback) return null;

  const ctx: GatewayContext = { appBaseUrl: config.appBaseUrl, storeId: "" };
  const parsed = await gw.handleCallback({}, body, ctx);
  if (!parsed) return null;
  return applyParsedCallback(db, gatewayKey, parsed);
}

export async function applyParsedCallback(
  db: SQL,
  gatewayKey: string,
  parsed: { reference: string; status: PaymentStatus; transactionId?: string; message?: string; raw?: unknown },
): Promise<{ payment: PaymentApi; order: OrderApi } | null> {
  const txRows = await db`
    SELECT * FROM payments WHERE transaction_id = ${parsed.reference} AND gateway = ${gatewayKey} LIMIT 1
  `;
  let paymentRow = txRows[0] as PaymentRow | undefined;

  if (!paymentRow && parsed.status === "paid") {
    const refRows = await db`
      SELECT * FROM payments WHERE reference = ${parsed.reference} AND gateway = ${gatewayKey} ORDER BY created_at DESC LIMIT 1
    `;
    paymentRow = refRows[0] as PaymentRow | undefined;
  }
  if (!paymentRow) return null;

  await setPaymentStatus(db, paymentRow.id, {
    status: parsed.status,
    transactionId: parsed.transactionId,
    message: parsed.message,
    meta: { rawCallback: parsed.raw },
  });

  const orderRow = await getOrderRow(db, paymentRow.store_id, paymentRow.order_id);
  if (!orderRow) return null;
  return {
    payment: (await getPayment(db, paymentRow.store_id, paymentRow.id))!,
    order: await hydrateOrder(db, orderRow),
  };
}

export async function latestPendingPayment(db: SQL, storeId: string, orderId: string): Promise<PaymentApi | null> {
  const rows = await db`
    SELECT * FROM payments WHERE store_id = ${storeId} AND order_id = ${orderId} AND status = 'pending'
    ORDER BY created_at DESC LIMIT 1
  `;
  const row = rows[0] as PaymentRow | undefined;
  return row ? toPaymentApi(row) : null;
}
