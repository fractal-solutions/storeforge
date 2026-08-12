import type { SQL } from "bun";
import { now, uid, orderNumber, trackingCode, clamp } from "../../lib/utils.ts";
import { badRequest, notFound } from "../../lib/errors.ts";
import { nonNegativeInt, nonNegativeNumber, optionalEmail, optionalInt, optionalString, requiredEmail, requiredString } from "../../lib/validation.ts";
import {
  isValidOrderStatus,
  isForwardTransition,
  TERMINAL_STATUSES,
  STATUS_PROGRESS,
  STATUS_LABELS,
  STATUS_EVENT_MESSAGES,
} from "../../lib/constants.ts";
import type { RowResult } from "../../lib/sql-types.ts";
import { getProductRow } from "../products/products.ts";
import { getCarrierRow } from "../carriers/carriers.ts";

export interface OrderRow {
  id: string;
  store_id: string;
  customer_id: string | null;
  status: string;
  subtotal: number;
  delivery_fee: number;
  total: number;
  delivery_type: string;
  carrier_id: string | null;
  courier_name: string;
  tracking_code: string;
  eta_minutes: number | null;
  progress_percent: number;
  pickup_location: string;
  destination: string;
  payment_status: string;
  payment_gateway: string;
  payment_reference: string;
  payment_transaction_id: string;
  created_at: string;
  updated_at: string;
}

export interface OrderItemRow {
  id: string;
  order_id: string;
  product_id: string;
  name: string;
  price: number;
  quantity: number;
  image: string;
  line_total: number;
}

export interface TrackingEventRow {
  id: string;
  order_id: string;
  status: string;
  message: string;
  timestamp: string;
  location: string;
}

export interface CustomerRow {
  id: string;
  store_id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  created_at: string;
}

export interface OrderItemApi {
  id: string;
  productId: string;
  name: string;
  price: number;
  quantity: number;
  image: string;
  lineTotal: number;
}

export interface TrackingEventApi {
  id: string;
  status: string;
  statusLabel: string;
  message: string;
  timestamp: string;
  location: string;
}

export interface CustomerApi {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
}

export interface OrderApi {
  id: string;
  storeId: string;
  customerId: string | null;
  status: string;
  statusLabel: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  deliveryType: string;
  carrierId: string | null;
  courierName: string;
  trackingCode: string;
  etaMinutes: number | null;
  progressPercent: number;
  pickupLocation: string;
  destination: string;
  paymentStatus: string;
  paymentGateway: string;
  paymentReference: string;
  paymentTransactionId: string;
  createdAt: string;
  updatedAt: string;
  customer: CustomerApi | null;
  items: OrderItemApi[];
  tracking: TrackingEventApi[];
}

export async function getOrderRow(db: SQL, storeId: string, id: string): Promise<OrderRow | null> {
  const rows = await db`SELECT * FROM orders WHERE id = ${id} AND store_id = ${storeId} LIMIT 1`;
  return (rows[0] as OrderRow) ?? null;
}

async function getCustomerRow(db: SQL, id: string | null): Promise<CustomerRow | null> {
  if (!id) return null;
  const rows = await db`SELECT * FROM customers WHERE id = ${id} LIMIT 1`;
  return (rows[0] as CustomerRow) ?? null;
}

async function getOrderItems(db: SQL, orderId: string): Promise<OrderItemRow[]> {
  const rows = await db`SELECT * FROM order_items WHERE order_id = ${orderId} ORDER BY id ASC`;
  return rows as unknown as OrderItemRow[];
}

async function getTrackingEvents(db: SQL, orderId: string): Promise<TrackingEventRow[]> {
  const rows = await db`SELECT * FROM tracking_events WHERE order_id = ${orderId} ORDER BY timestamp ASC`;
  return rows as unknown as TrackingEventRow[];
}

function toCustomerApi(row: CustomerRow | null): CustomerApi | null {
  if (!row) return null;
  return { id: row.id, name: row.name, email: row.email, phone: row.phone, address: row.address };
}

export async function hydrateOrder(db: SQL, order: OrderRow): Promise<OrderApi> {
  const [items, tracking, customer] = await Promise.all([
    getOrderItems(db, order.id),
    getTrackingEvents(db, order.id),
    getCustomerRow(db, order.customer_id),
  ]);
  return {
    id: order.id,
    storeId: order.store_id,
    customerId: order.customer_id,
    status: order.status,
    statusLabel: STATUS_LABELS[order.status] ?? order.status,
    subtotal: order.subtotal,
    deliveryFee: order.delivery_fee,
    total: order.total,
    deliveryType: order.delivery_type,
    carrierId: order.carrier_id,
    courierName: order.courier_name,
    trackingCode: order.tracking_code,
    etaMinutes: order.eta_minutes,
    progressPercent: order.progress_percent,
    pickupLocation: order.pickup_location,
    destination: order.destination,
    paymentStatus: order.payment_status ?? "unpaid",
    paymentGateway: order.payment_gateway ?? "",
    paymentReference: order.payment_reference ?? "",
    paymentTransactionId: order.payment_transaction_id ?? "",
    createdAt: order.created_at,
    updatedAt: order.updated_at,
    customer: toCustomerApi(customer),
    items: items.map(i => ({
      id: i.id,
      productId: i.product_id,
      name: i.name,
      price: i.price,
      quantity: i.quantity,
      image: i.image,
      lineTotal: i.line_total,
    })),
    tracking: tracking.map(t => ({
      id: t.id,
      status: t.status,
      statusLabel: STATUS_LABELS[t.status] ?? t.status,
      message: t.message,
      timestamp: t.timestamp,
      location: t.location,
    })),
  };
}

export async function listOrders(db: SQL, storeId: string, filters: { status?: string } = {}): Promise<OrderApi[]> {
  let rows: RowResult;
  if (filters.status && isValidOrderStatus(filters.status)) {
    rows = await db`SELECT * FROM orders WHERE store_id = ${storeId} AND status = ${filters.status} ORDER BY created_at DESC`;
  } else {
    rows = await db`SELECT * FROM orders WHERE store_id = ${storeId} ORDER BY created_at DESC`;
  }
  const out: OrderApi[] = [];
  for (const row of rows as unknown as OrderRow[]) {
    out.push(await hydrateOrder(db, row));
  }
  return out;
}

export async function getOrder(db: SQL, storeId: string, id: string): Promise<OrderApi> {
  const row = await getOrderRow(db, storeId, id);
  if (!row) throw notFound("ORDER_NOT_FOUND", "Order not found");
  return hydrateOrder(db, row);
}

export async function upsertCustomer(
  db: SQL,
  storeId: string,
  input: { name: string; email: string; phone?: string; address?: string },
): Promise<CustomerRow> {
  const email = requiredEmail(input.email);
  const name = requiredString(input.name, "Customer name", 200);
  const existing = await db`SELECT * FROM customers WHERE store_id = ${storeId} AND email = ${email} LIMIT 1`;
  const row = existing[0] as CustomerRow | undefined;
  if (row) {
    await db`
      UPDATE customers SET name = ${name}, phone = ${input.phone ? String(input.phone) : row.phone}, address = ${input.address ? String(input.address) : row.address}
      WHERE id = ${row.id}
    `;
    return { ...row, name, phone: input.phone ? String(input.phone) : row.phone, address: input.address ? String(input.address) : row.address };
  }
  const id = uid("cust");
  await db`
    INSERT INTO customers (id, store_id, name, email, phone, address, created_at)
    VALUES (${id}, ${storeId}, ${name}, ${email}, ${String(input.phone ?? "")}, ${String(input.address ?? "")}, ${now()})
  `;
  return { id, store_id: storeId, name, email, phone: String(input.phone ?? ""), address: String(input.address ?? ""), created_at: now() };
}

export interface CreateOrderInput {
  customer: { name: string; email: string; phone?: string; address?: string };
  items: { productId: string; quantity: number }[];
  deliveryType?: string;
  carrierId?: string;
}

export async function createOrder(db: SQL, storeId: string, input: CreateOrderInput): Promise<OrderApi> {
  if (!input.items || input.items.length === 0) {
    throw badRequest("VALIDATION_ERROR", "Order must contain at least one item");
  }
  const deliveryType = optionalString(input.deliveryType, "standard");
  const customerInput = input.customer ?? {};
  const customerName = requiredString(customerInput.name, "Customer name", 200);
  const customerEmail = requiredEmail(customerInput.email);

  let carrier = null;
  if (input.carrierId) {
    carrier = await getCarrierRow(db, storeId, input.carrierId);
    if (!carrier) throw badRequest("VALIDATION_ERROR", "Selected carrier does not exist");
  }
  const fee = carrier?.fee ?? 0;
  const courierName = carrier?.name ?? "Local Courier";
  const eta = carrier ? Math.round(carrier.eta_minutes) : 30;

  const orderId = orderNumber();
  const t = now();
  const tracking = trackingCode();

  let customer: CustomerRow | null = null;
  let total = 0;

  await db.begin(async tx => {
    customer = await upsertCustomer(tx as SQL, storeId, customerInput);

    let subtotal = 0;
    const rows: { item: OrderItemRow; stock: number }[] = [];
    for (const it of input.items) {
      const quantity = Math.trunc(Number(it.quantity));
      if (!Number.isFinite(quantity) || quantity <= 0) {
        throw badRequest("VALIDATION_ERROR", "Item quantity must be a positive integer");
      }
      const product = await getProductRow(tx as SQL, storeId, it.productId);
      if (!product) throw badRequest("VALIDATION_ERROR", `Product "${it.productId}" does not exist`);
      if (product.stock < quantity) {
        throw badRequest("INSUFFICIENT_STOCK", `Insufficient stock for "${product.name}"`);
      }
      const lineTotal = product.price * quantity;
      subtotal += lineTotal;
      rows.push({
        item: {
          id: uid("oitem"),
          order_id: orderId,
          product_id: product.id,
          name: product.name,
          price: product.price,
          quantity,
          image: parseFirstImage(product.images),
          line_total: lineTotal,
        },
        stock: product.stock - quantity,
      });
    }

    total = subtotal + fee;
    await tx`
      INSERT INTO orders (id, store_id, customer_id, status, subtotal, delivery_fee, total, delivery_type, carrier_id, courier_name, tracking_code, eta_minutes, progress_percent, pickup_location, destination, created_at, updated_at)
      VALUES (
        ${orderId}, ${storeId}, ${customer.id}, ${"pending"}, ${subtotal}, ${fee}, ${total},
        ${deliveryType}, ${carrier?.id ?? null}, ${courierName}, ${tracking}, ${eta}, ${STATUS_PROGRESS.pending},
        ${"Warehouse Hub"}, ${customer.address}, ${t}, ${t}
      )
    `;

    for (const { item } of rows) {
      await tx`
        INSERT INTO order_items (id, order_id, product_id, name, price, quantity, image, line_total)
        VALUES (${item.id}, ${orderId}, ${item.product_id}, ${item.name}, ${item.price}, ${item.quantity}, ${item.image}, ${item.line_total})
      `;
    }

    for (const { item, stock } of rows) {
      await tx`UPDATE products SET stock = ${stock}, updated_at = ${t} WHERE id = ${item.product_id}`;
    }

    await tx`
      INSERT INTO tracking_events (id, order_id, status, message, timestamp, location)
      VALUES (${uid("te")}, ${orderId}, ${"pending"}, ${STATUS_EVENT_MESSAGES.pending}, ${t}, ${"Warehouse Hub"})
    `;
  });

  console.log(`[order] created ${orderId} for ${customerEmail} (${input.items.length} item(s), total ${total})`);
  const row = await getOrderRow(db, storeId, orderId);
  if (!row) throw new Error("order insert failed");
  return hydrateOrder(db, row);
}

function parseFirstImage(imagesJson: string): string {
  try {
    const arr = JSON.parse(imagesJson || "[]");
    return Array.isArray(arr) && typeof arr[0] === "string" ? arr[0] : "";
  } catch {
    return "";
  }
}

export async function updateOrderStatus(db: SQL, storeId: string, id: string, status: string): Promise<OrderApi> {
  if (!isValidOrderStatus(status)) {
    throw badRequest("VALIDATION_ERROR", `Invalid status "${status}"`);
  }
  const row = await getOrderRow(db, storeId, id);
  if (!row) throw notFound("ORDER_NOT_FOUND", "Order not found");
  if (TERMINAL_STATUSES.has(row.status)) {
    throw badRequest("INVALID_TRANSITION", `Order is already ${row.status} and cannot be changed`);
  }
  if (row.status !== status && !isForwardTransition(row.status, status)) {
    throw badRequest("INVALID_TRANSITION", `Cannot move order from "${row.status}" to "${status}"`);
  }

  const progress = STATUS_PROGRESS[status] ?? row.progress_percent;
  const eta = status === "delivered" ? 0 : row.eta_minutes;
  const t = now();

  await db.begin(async tx => {
    await tx`
      UPDATE orders SET status = ${status}, progress_percent = ${progress}, eta_minutes = ${eta}, updated_at = ${t}
      WHERE id = ${id} AND store_id = ${storeId}
    `;
    await tx`
      INSERT INTO tracking_events (id, order_id, status, message, timestamp, location)
      VALUES (${uid("te")}, ${id}, ${status}, ${STATUS_EVENT_MESSAGES[status] ?? "Status updated"}, ${t}, ${row.pickup_location})
    `;
  });

  console.log(`[order] ${id} status → ${status}`);
  const updated = await getOrderRow(db, storeId, id);
  if (!updated) throw new Error("order update failed");
  return hydrateOrder(db, updated);
}

export async function assignCarrier(db: SQL, storeId: string, id: string, carrierId: string): Promise<OrderApi> {
  const row = await getOrderRow(db, storeId, id);
  if (!row) throw notFound("ORDER_NOT_FOUND", "Order not found");
  const carrier = await getCarrierRow(db, storeId, carrierId);
  if (!carrier) throw badRequest("VALIDATION_ERROR", "Selected carrier does not exist");

  const t = now();
  await db.begin(async tx => {
    await tx`
      UPDATE orders SET carrier_id = ${carrier.id}, courier_name = ${carrier.name}, eta_minutes = ${Math.round(carrier.eta_minutes)}, updated_at = ${t}
      WHERE id = ${id} AND store_id = ${storeId}
    `;
    await tx`
      INSERT INTO tracking_events (id, order_id, status, message, timestamp, location)
      VALUES (${uid("te")}, ${id}, ${row.status}, ${`Courier ${carrier.name} assigned`}, ${t}, ${carrier.service_area})
    `;
  });

  console.log(`[order] ${id} carrier → ${carrier.name}`);
  const updated = await getOrderRow(db, storeId, id);
  if (!updated) throw new Error("order update failed");
  return hydrateOrder(db, updated);
}

export function remainingEta(order: OrderRow, nowMs = Date.now()): number {
  if (order.status === "delivered") return 0;
  const base = order.eta_minutes ?? 30;
  const createdAt = new Date(order.created_at).getTime();
  const elapsedMinutes = Math.max(0, Math.floor((nowMs - createdAt) / 60000));
  return Math.max(0, base - elapsedMinutes);
}

export interface LegacyOrder {
  id: string;
  customer: { name: string; email: string; address: string };
  items: { productId: string; name: string; price: number; quantity: number; image: string }[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: string;
  deliveryType: string;
  carrierId: string | null;
  courierName: string;
  carrierName: string;
  trackingCode: string;
  etaMinutes: number | null;
  progressPercent: number;
  pickupLocation: string;
  destination: string;
  createdAt: string;
}

async function rowToLegacy(db: SQL, row: OrderRow): Promise<LegacyOrder> {
  const items = await getOrderItems(db, row.id);
  const customer = await getCustomerRow(db, row.customer_id);
  return {
    id: row.id,
    customer: {
      name: customer?.name ?? "",
      email: customer?.email ?? "",
      address: customer?.address ?? "",
    },
    items: items.map(i => ({
      productId: i.product_id,
      name: i.name,
      price: i.price,
      quantity: i.quantity,
      image: i.image,
    })),
    subtotal: row.subtotal,
    deliveryFee: row.delivery_fee,
    total: row.total,
    status: row.status,
    deliveryType: row.delivery_type,
    carrierId: row.carrier_id,
    courierName: row.courier_name,
    carrierName: row.courier_name,
    trackingCode: row.tracking_code,
    etaMinutes: row.eta_minutes,
    progressPercent: row.progress_percent,
    pickupLocation: row.pickup_location,
    destination: row.destination,
    createdAt: row.created_at,
  };
}

export async function listOrdersLegacy(db: SQL, storeId: string): Promise<LegacyOrder[]> {
  const rows = (await db`SELECT * FROM orders WHERE store_id = ${storeId} ORDER BY created_at DESC`) as unknown as OrderRow[];
  const out: LegacyOrder[] = [];
  for (const row of rows) out.push(await rowToLegacy(db, row));
  return out;
}

export async function replaceOrdersLegacy(db: SQL, storeId: string, orders: unknown): Promise<LegacyOrder[]> {
  if (!Array.isArray(orders)) {
    throw badRequest("VALIDATION_ERROR", "orders must be an array");
  }
  const created: string[] = [];
  const t = now();

  await db.begin(async tx => {
    await tx`DELETE FROM tracking_events WHERE order_id IN (SELECT id FROM orders WHERE store_id = ${storeId})`;
    await tx`DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE store_id = ${storeId})`;
    await tx`DELETE FROM orders WHERE store_id = ${storeId}`;

    for (const raw of orders) {
      const o = raw as Record<string, unknown>;
      const customerRaw = (o.customer ?? {}) as Record<string, unknown>;
      const customerName = requiredString(customerRaw.name, "Customer name", 200);
      const customerEmail = requiredEmail(customerRaw.email);
      const customerAddress = optionalString(customerRaw.address, "");
      const customer = await upsertCustomer(tx as SQL, storeId, { name: customerName, email: customerEmail, address: customerAddress });

      const itemsRaw = Array.isArray(o.items) ? (o.items as Record<string, unknown>[]) : [];
      if (itemsRaw.length === 0) {
        throw badRequest("VALIDATION_ERROR", "Order must contain at least one item");
      }

      const orderId = String(o.id ?? orderNumber());
      const status = isValidOrderStatus(String(o.status ?? "pending")) ? String(o.status) : "pending";
      const carrierId = o.carrierId ? String(o.carrierId) : null;
      const courierName = optionalString(o.courierName ?? o.carrierName, "Local Courier");
      const etaMinutes = optionalInt(o.etaMinutes, 30);
      const progressPercent = Number(o.progressPercent ?? STATUS_PROGRESS[status] ?? 0);
      const createdAt = String(o.createdAt ?? t);
      const destination = String(o.destination ?? customerAddress ?? "");
      const deliveryFee = Number(o.deliveryFee ?? 0) || 0;

      let subtotal = 0;
      const itemRows: { id: string; product_id: string; name: string; price: number; quantity: number; image: string; line_total: number }[] = [];
      for (const it of itemsRaw) {
        const name = requiredString(it.name, "Item name", 300);
        const price = nonNegativeNumber(it.price, "Item price");
        const quantity = nonNegativeInt(it.quantity, "Item quantity");
        const lineTotal = price * quantity;
        subtotal += lineTotal;
        itemRows.push({
          id: uid("oitem"),
          product_id: String(it.productId ?? ""),
          name,
          price,
          quantity: Math.max(1, quantity),
          image: optionalString(it.image, ""),
          line_total: lineTotal,
        });
      }

      const total = Number(o.total ?? subtotal + deliveryFee);
      await tx`
        INSERT INTO orders (id, store_id, customer_id, status, subtotal, delivery_fee, total, delivery_type, carrier_id, courier_name, tracking_code, eta_minutes, progress_percent, pickup_location, destination, created_at, updated_at)
        VALUES (
          ${orderId}, ${storeId}, ${customer.id}, ${status}, ${subtotal}, ${deliveryFee}, ${total},
          ${optionalString(o.deliveryType, "standard")}, ${carrierId}, ${courierName},
          ${optionalString(o.trackingCode, trackingCode())}, ${etaMinutes}, ${progressPercent},
          ${optionalString(o.pickupLocation, "Warehouse Hub")}, ${destination}, ${createdAt}, ${t}
        )
      `;
      for (const item of itemRows) {
        await tx`
          INSERT INTO order_items (id, order_id, product_id, name, price, quantity, image, line_total)
          VALUES (${item.id}, ${orderId}, ${item.product_id}, ${item.name}, ${item.price}, ${item.quantity}, ${item.image}, ${item.line_total})
        `;
      }
      await tx`
        INSERT INTO tracking_events (id, order_id, status, message, timestamp, location)
        VALUES (${uid("te")}, ${orderId}, ${status}, ${STATUS_EVENT_MESSAGES[status] ?? "Status updated"}, ${createdAt}, ${optionalString(o.pickupLocation, "Warehouse Hub")})
      `;
      created.push(orderId);
    }
  });

  console.log(`[order] legacy replace: ${created.length} order(s) persisted`);
  return listOrdersLegacy(db, storeId);
}

export async function customersAggregate(db: SQL, storeId: string): Promise<
  { id: string; name: string; email: string; phone: string; ordersCount: number; totalSpent: number; joinedAt: string }[]
> {
  const rows = await db`
    SELECT c.id, c.name, c.email, c.phone, c.created_at,
      COUNT(o.id) FILTER (WHERE o.status != 'cancelled') AS orders_count,
      COALESCE(SUM(o.total) FILTER (WHERE o.status != 'cancelled'), 0) AS total_spent
    FROM customers c
    LEFT JOIN orders o ON o.customer_id = c.id
    WHERE c.store_id = ${storeId}
    GROUP BY c.id
    ORDER BY c.created_at DESC
  `;
  return (rows as unknown as {
    id: string;
    name: string;
    email: string;
    phone: string;
    created_at: string;
    orders_count: number;
    total_spent: number;
  }[]).map(r => ({
    id: r.id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    ordersCount: Number(r.orders_count ?? 0),
    totalSpent: Number(r.total_spent ?? 0),
    joinedAt: r.created_at,
  }));
}
