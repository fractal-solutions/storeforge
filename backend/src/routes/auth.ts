import { getDb } from "../db/index.ts";
import { ok, created, noContent, fail, readJson, errorResponse } from "../lib/http.ts";
import { asRecord } from "../lib/validation.ts";
import { register, login, demoLogin } from "../modules/auth/auth.ts";
import { getMerchantByToken, destroySession, readSessionToken, requireAuth, sessionCookie, clearSessionCookie } from "../lib/auth.ts";

export const authRoutes = {
  "/api/v1/auth/register": {
    POST: async (req: Request) => {
      try {
        const db = await getDb();
        const body = asRecord(await readJson(req));
        const result = await register(db, {
          name: String(body.name ?? ""),
          email: String(body.email ?? ""),
          password: String(body.password ?? ""),
        });
        return created(result.merchant, "Account created", { headers: { "Set-Cookie": sessionCookie(result.token) } });
      } catch (err) {
        return errorResponse(err);
      }
    },
  },
  "/api/v1/auth/login": {
    POST: async (req: Request) => {
      try {
        const db = await getDb();
        const body = asRecord(await readJson(req));
        const result = await login(db, String(body.email ?? ""), String(body.password ?? ""));
        return ok(result.merchant, "Logged in", 200, { headers: { "Set-Cookie": sessionCookie(result.token) } });
      } catch (err) {
        return errorResponse(err);
      }
    },
  },
  "/api/v1/auth/logout": {
    POST: async (req: Request) => {
      const db = await getDb();
      await destroySession(db, readSessionToken(req));
      return noContent({ headers: { "Set-Cookie": clearSessionCookie() } });
    },
  },
  "/api/v1/auth/me": {
    GET: async (req: Request) => {
      const db = await getDb();
      const merchant = await requireAuth(db, req);
      return ok(merchant, "Authenticated");
    },
  },
};

export async function legacyAuthUser(req: Request): Promise<Response> {
  const db = await getDb();
  const merchant = await getMerchantByToken(db, readSessionToken(req));
  if (!merchant) {
    return fail(401, "UNAUTHORIZED", "Not signed in");
  }
  return Response.json(merchant);
}

export async function legacyAuthLogin(req: Request): Promise<Response> {
  const db = await getDb();
  const result = await demoLogin(db);
  if (!result) {
    return fail(500, "DEMO_NOT_CONFIGURED", "Demo merchant is not configured");
  }
  return new Response(null, {
    status: 302,
    headers: { Location: "/", "Set-Cookie": sessionCookie(result.token) },
  });
}

export async function legacyAuthLogout(req: Request): Promise<Response> {
  const db = await getDb();
  await destroySession(db, readSessionToken(req));
  return new Response(null, { status: 204, headers: { "Set-Cookie": clearSessionCookie() } });
}
