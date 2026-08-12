import { ApiError } from "./errors.ts";

export function ok<T>(data: T, message = "Operation completed successfully", status = 200, init: ResponseInit = {}): Response {
  return Response.json({ success: true, data, message }, { ...init, status });
}

export function created<T>(data: T, message = "Resource created", init: ResponseInit = {}): Response {
  return ok(data, message, 201, init);
}

export function noContent(init: ResponseInit = {}): Response {
  return new Response(null, { ...init, status: 204 });
}

export function fail(status: number, code: string, message: string, init: ResponseInit = {}): Response {
  return Response.json({ success: false, error: { code, message } }, { ...init, status });
}

export function errorResponse(err: unknown): Response {
  if (err instanceof ApiError) {
    return fail(err.status, err.code, err.message);
  }
  if (err && typeof err === "object" && "code" in err) {
    const code = String((err as { code: unknown }).code ?? "");
    if (code.startsWith("SQLITE_CONSTRAINT")) {
      return fail(409, "CONFLICT", "A record with the same unique value already exists");
    }
  }
  console.error("[api] unhandled error:", err);
  return fail(500, "INTERNAL_ERROR", "Something went wrong");
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON");
  }
}
