import type { SQL } from "bun";
import { now, uid, parseBoolean } from "../../lib/utils.ts";
import { badRequest, conflict, notFound } from "../../lib/errors.ts";
import { nonNegativeInt, positiveNumber, requiredString, optionalString } from "../../lib/validation.ts";
import { CARRIER_TYPES } from "../../lib/constants.ts";

export interface CarrierRow {
  id: string;
  store_id: string;
  name: string;
  type: string;
  active: number;
  service_area: string;
  eta_minutes: number;
  fee: number;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface CarrierApi {
  id: string;
  name: string;
  type: string;
  active: boolean;
  serviceArea: string;
  etaMinutes: number;
  fee: number;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export function toCarrierApi(row: CarrierRow): CarrierApi {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    active: row.active === 1,
    serviceArea: row.service_area,
    etaMinutes: row.eta_minutes,
    fee: row.fee,
    description: row.description,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getCarrierRow(db: SQL, storeId: string, id: string): Promise<CarrierRow | null> {
  const rows = await db`SELECT * FROM carriers WHERE id = ${id} AND store_id = ${storeId} LIMIT 1`;
  return (rows[0] as CarrierRow) ?? null;
}

export async function listCarriers(db: SQL, storeId: string): Promise<CarrierApi[]> {
  const rows = (await db`SELECT * FROM carriers WHERE store_id = ${storeId} ORDER BY created_at ASC`) as unknown as CarrierRow[];
  return rows.map(toCarrierApi);
}

function validateType(value: string): string {
  if (!(CARRIER_TYPES as readonly string[]).includes(value)) {
    throw badRequest("VALIDATION_ERROR", `Type must be one of: ${CARRIER_TYPES.join(", ")}`);
  }
  return value;
}

export async function createCarrier(db: SQL, storeId: string, input: Record<string, unknown>): Promise<CarrierApi> {
  const name = requiredString(input.name, "Carrier name", 100);
  const type = validateType(optionalString(input.type, "courier"));
  const etaMinutes = positiveNumber(input.etaMinutes, "ETA (minutes)");
  const fee = input.fee === undefined || input.fee === null ? 0 : positiveNumber(input.fee, "Fee");
  const serviceArea = optionalString(input.serviceArea, "Citywide");
  const description = optionalString(input.description, "Delivery service");
  const active = parseBoolean(input.active, true);

  const dup = await db`SELECT id FROM carriers WHERE store_id = ${storeId} AND name = ${name} LIMIT 1`;
  if (dup.length > 0) throw conflict("CARRIER_EXISTS", `Carrier "${name}" already exists`);

  const id = uid("car");
  const t = now();
  await db`
    INSERT INTO carriers (id, store_id, name, type, active, service_area, eta_minutes, fee, description, created_at, updated_at)
    VALUES (${id}, ${storeId}, ${name}, ${type}, ${active ? 1 : 0}, ${serviceArea}, ${Math.round(etaMinutes)}, ${fee}, ${description}, ${t}, ${t})
  `;
  const row = await getCarrierRow(db, storeId, id);
  if (!row) throw new Error("carrier insert failed");
  return toCarrierApi(row);
}

export async function updateCarrier(
  db: SQL,
  storeId: string,
  id: string,
  patch: Record<string, unknown>,
): Promise<CarrierApi> {
  const existing = await getCarrierRow(db, storeId, id);
  if (!existing) throw notFound("CARRIER_NOT_FOUND", "Carrier not found");

  const name = patch.name !== undefined ? requiredString(patch.name, "Carrier name", 100) : existing.name;
  const type = patch.type !== undefined ? validateType(optionalString(patch.type, "courier")) : existing.type;
  const etaMinutes = patch.etaMinutes !== undefined ? positiveNumber(patch.etaMinutes, "ETA (minutes)") : existing.eta_minutes;
  const fee = patch.fee !== undefined && patch.fee !== null ? positiveNumber(patch.fee, "Fee") : existing.fee;
  const serviceArea = patch.serviceArea !== undefined ? optionalString(patch.serviceArea, "Citywide") : existing.service_area;
  const description = patch.description !== undefined ? optionalString(patch.description, "Delivery service") : existing.description;
  const active = patch.active !== undefined ? parseBoolean(patch.active) : existing.active === 1;

  if (name !== existing.name) {
    const dup = await db`SELECT id FROM carriers WHERE store_id = ${storeId} AND name = ${name} AND id != ${id} LIMIT 1`;
    if (dup.length > 0) throw conflict("CARRIER_EXISTS", `Carrier "${name}" already exists`);
  }

  await db`
    UPDATE carriers
    SET name = ${name}, type = ${type}, active = ${active ? 1 : 0}, service_area = ${serviceArea},
        eta_minutes = ${Math.round(etaMinutes)}, fee = ${fee}, description = ${description}, updated_at = ${now()}
    WHERE id = ${id} AND store_id = ${storeId}
  `;
  const updated = await getCarrierRow(db, storeId, id);
  if (!updated) throw new Error("carrier update failed");
  return toCarrierApi(updated);
}

export async function deleteCarrier(db: SQL, storeId: string, id: string): Promise<void> {
  const existing = await getCarrierRow(db, storeId, id);
  if (!existing) throw notFound("CARRIER_NOT_FOUND", "Carrier not found");
  await db`DELETE FROM carriers WHERE id = ${id} AND store_id = ${storeId}`;
}
