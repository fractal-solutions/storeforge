import type { SQL } from "bun";
import { notFound } from "../../lib/errors.ts";
import { ORDER_STATUSES, STATUS_PROGRESS, STATUS_LABELS, TERMINAL_STATUSES } from "../../lib/constants.ts";
import { hydrateOrder, remainingEta, updateOrderStatus, type OrderRow } from "../orders/orders.ts";

export interface TrackingPayload {
  orderId: string;
  status: string;
  statusLabel: string;
  etaMinutes: number;
  progressPercent: number;
  courierName: string;
  trackingCode: string;
  pickupLocation: string;
  destination: string;
  events: {
    status: string;
    statusLabel: string;
    message: string;
    timestamp: string;
    location: string;
  }[];
}

export async function getTracking(db: SQL, storeId: string, orderId: string): Promise<TrackingPayload> {
  const rows = await db`SELECT * FROM orders WHERE id = ${orderId} AND store_id = ${storeId} LIMIT 1`;
  const order = rows[0] as OrderRow | undefined;
  if (!order) throw notFound("ORDER_NOT_FOUND", "Order not found");

  const full = await hydrateOrder(db, order);
  const eta = remainingEta(order);

  return {
    orderId: order.id,
    status: order.status,
    statusLabel: STATUS_LABELS[order.status] ?? order.status,
    etaMinutes: eta,
    progressPercent: STATUS_PROGRESS[order.status] ?? order.progress_percent,
    courierName: order.courier_name,
    trackingCode: order.tracking_code,
    pickupLocation: order.pickup_location,
    destination: order.destination,
    events: full.tracking.map(t => ({
      status: t.status,
      statusLabel: t.statusLabel,
      message: t.message,
      timestamp: t.timestamp,
      location: t.location,
    })),
  };
}

export async function simulate(db: SQL, storeId: string, orderId: string): Promise<TrackingPayload> {
  const rows = await db`SELECT * FROM orders WHERE id = ${orderId} AND store_id = ${storeId} LIMIT 1`;
  const order = rows[0] as OrderRow | undefined;
  if (!order) throw notFound("ORDER_NOT_FOUND", "Order not found");

  if (TERMINAL_STATUSES.has(order.status)) {
    return getTracking(db, storeId, orderId);
  }

  const currentIdx = ORDER_STATUSES.indexOf(order.status as (typeof ORDER_STATUSES)[number]);
  const next = ORDER_STATUSES[currentIdx + 1];
  if (next && next !== "cancelled") {
    await updateOrderStatus(db, storeId, orderId, next);
  }

  return getTracking(db, storeId, orderId);
}
