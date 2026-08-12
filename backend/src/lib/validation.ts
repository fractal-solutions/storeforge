import { badRequest } from "./errors.ts";

export function asRecord(value: unknown, label = "payload"): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw badRequest("INVALID_PAYLOAD", `${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

export function requiredString(value: unknown, label: string, max = 500): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw badRequest("VALIDATION_ERROR", `${label} is required`);
  }
  const trimmed = value.trim();
  if (trimmed.length > max) {
    throw badRequest("VALIDATION_ERROR", `${label} must be at most ${max} characters`);
  }
  return trimmed;
}

export function optionalString(value: unknown, fallback = ""): string {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "string") {
    throw badRequest("VALIDATION_ERROR", "Expected a string value");
  }
  return value.trim();
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function requiredEmail(value: unknown): string {
  const email = requiredString(value, "Email", 254).toLowerCase();
  if (!isEmail(email)) {
    throw badRequest("VALIDATION_ERROR", "A valid email address is required");
  }
  return email;
}

export function optionalEmail(value: unknown): string {
  if (value === undefined || value === null || value === "") return "";
  const email = requiredEmail(value);
  return email;
}

export function nonNegativeNumber(value: unknown, label: string): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 0) {
    throw badRequest("VALIDATION_ERROR", `${label} must be a non-negative number`);
  }
  return n;
}

export function positiveNumber(value: unknown, label: string): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) {
    throw badRequest("VALIDATION_ERROR", `${label} must be a positive number`);
  }
  return n;
}

export function nonNegativeInt(value: unknown, label: string): number {
  const n = typeof value === "number" ? Math.trunc(value) : Math.trunc(Number(value));
  if (!Number.isFinite(n) || n < 0) {
    throw badRequest("VALIDATION_ERROR", `${label} must be an integer >= 0`);
  }
  return n;
}

export function optionalInt(value: unknown, fallback: number): number {
  if (value === undefined || value === null || value === "") return fallback;
  return nonNegativeInt(value, "Value");
}

export function stringArray(value: unknown, label: string, max = 50): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    throw badRequest("VALIDATION_ERROR", `${label} must be an array`);
  }
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const t = item.trim();
    if (t) out.push(t);
  }
  return out.slice(0, max);
}

const ISO_CURRENCIES = new Set(["USD", "EUR", "GBP", "JPY", "CAD", "AUD", "KES", "NGN", "GHS", "INR", "CNY", "CHF"]);

export function currency(value: unknown): string {
  const c = optionalString(value).toUpperCase();
  if (!ISO_CURRENCIES.has(c)) {
    throw badRequest("VALIDATION_ERROR", `Unsupported currency "${c || "empty"}"`);
  }
  return c;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
