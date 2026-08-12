export const ORDER_STATUSES = [
  "pending",
  "processing",
  "packed",
  "dispatched",
  "in_transit",
  "out_for_delivery",
  "delivered",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const TERMINAL_STATUSES: ReadonlySet<string> = new Set(["delivered", "cancelled"]);

export const STATUS_PROGRESS: Record<string, number> = {
  pending: 15,
  processing: 30,
  packed: 45,
  dispatched: 60,
  in_transit: 75,
  out_for_delivery: 90,
  delivered: 100,
  cancelled: 0,
};

export const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  processing: "Processing",
  packed: "Packed",
  dispatched: "Dispatched",
  in_transit: "In transit",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const STATUS_EVENT_MESSAGES: Record<string, string> = {
  pending: "Order placed and awaiting confirmation",
  processing: "Order is being validated and processed",
  packed: "Items packed and ready for pickup",
  dispatched: "Courier assigned and on the way to pickup",
  in_transit: "Package in transit to destination",
  out_for_delivery: "Courier is near the delivery address",
  delivered: "Package delivered successfully",
  cancelled: "Order was cancelled",
};

export const CARRIER_TYPES = ["courier", "taxi", "van", "bike", "express"] as const;

export function isValidOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

export function isForwardTransition(from: string, to: string): boolean {
  if (from === to) return true;
  const fromIdx = ORDER_STATUSES.indexOf(from as OrderStatus);
  const toIdx = ORDER_STATUSES.indexOf(to as OrderStatus);
  if (fromIdx === -1 || toIdx === -1) return false;
  return toIdx > fromIdx;
}
