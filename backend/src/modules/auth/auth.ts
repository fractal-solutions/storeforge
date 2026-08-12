import type { SQL } from "bun";
import { now, uid } from "../../lib/utils.ts";
import { conflict, unauthorized, badRequest } from "../../lib/errors.ts";
import { requiredEmail, requiredString } from "../../lib/validation.ts";
import { merchantPublic, createSession, type MerchantPublic } from "../../lib/auth.ts";
import { createStoreForMerchant } from "../stores/stores.ts";

interface MerchantRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: string;
  created_at: string;
  last_login_at: string | null;
}

export interface AuthResult {
  merchant: MerchantPublic;
  token: string;
}

async function findMerchantByEmail(db: SQL, email: string): Promise<MerchantRow | null> {
  const rows = await db`SELECT * FROM merchants WHERE email = ${email} LIMIT 1`;
  return (rows[0] as MerchantRow) ?? null;
}

export async function register(
  db: SQL,
  input: { name: string; email: string; password: string },
): Promise<AuthResult> {
  const name = requiredString(input.name, "Name", 120);
  const email = requiredEmail(input.email);
  const password = requiredString(input.password, "Password", 200);
  if (password.length < 6) {
    throw badRequest("VALIDATION_ERROR", "Password must be at least 6 characters");
  }

  const existing = await findMerchantByEmail(db, email);
  if (existing) throw conflict("EMAIL_TAKEN", "An account with this email already exists");

  const merchantId = uid("mer");
  const passwordHash = await Bun.password.hash(password, { algorithm: "bcrypt" });
  const t = now();

  await db.begin(async tx => {
    await tx`
      INSERT INTO merchants (id, name, email, password_hash, role, created_at, last_login_at)
      VALUES (${merchantId}, ${name}, ${email}, ${passwordHash}, ${"merchant"}, ${t}, ${t})
    `;
    await createStoreForMerchant(tx as SQL, merchantId, name);
  });

  const merchant = await findMerchantByEmail(db, email);
  if (!merchant) throw new Error("merchant insert failed");

  const token = await createSession(db, merchantId);

  return { merchant: merchantPublic(merchant), token };
}

export async function login(db: SQL, emailRaw: string, password: string): Promise<AuthResult> {
  const email = requiredEmail(emailRaw);
  const merchant = await findMerchantByEmail(db, email);
  if (!merchant) throw unauthorized("Invalid email or password");

  const ok = await Bun.password.verify(password, merchant.password_hash);
  if (!ok) throw unauthorized("Invalid email or password");

  const token = await createSession(db, merchant.id);
  await db`UPDATE merchants SET last_login_at = ${now()} WHERE id = ${merchant.id}`;

  return { merchant: merchantPublic(merchant), token };
}

export async function demoLogin(db: SQL): Promise<AuthResult | null> {
  const { config } = await import("../../config.ts");
  const rows = await db`SELECT * FROM merchants WHERE email = ${config.demo.merchantEmail} LIMIT 1`;
  const merchant = rows[0] as MerchantRow | undefined;
  if (!merchant) return null;

  const token = await createSession(db, merchant.id);
  return { merchant: merchantPublic(merchant), token };
}
