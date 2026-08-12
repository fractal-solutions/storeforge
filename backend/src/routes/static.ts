import { resolve } from "node:path";
import { config } from "../config.ts";
import { fail } from "../lib/http.ts";

export async function staticFallback(req: Request): Promise<Response> {
  const url = new URL(req.url);
  let pathname = url.pathname;
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    // keep raw pathname on decode failure
  }
  if (pathname === "/") pathname = "/index.html";

  const root = config.publicDir.replace(/\\/g, "/");
  const candidate = resolve(config.publicDir, "." + pathname).replace(/\\/g, "/");
  const inside = candidate === root || candidate.startsWith(root + "/");
  if (inside) {
    const file = Bun.file(candidate);
    if (await file.exists()) {
      return new Response(file);
    }
  }

  if (!pathname.startsWith("/api")) {
    return new Response(Bun.file(resolve(config.publicDir, "index.html")));
  }
  return fail(404, "NOT_FOUND", "Endpoint not found");
}
