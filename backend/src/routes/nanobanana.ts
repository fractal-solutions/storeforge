import { config } from "../config.ts";
import { fail } from "../lib/http.ts";

function escapeXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function placeholder(width: number, height: number, prompt: string): Response {
  const text = escapeXml((prompt || "Product photo").slice(0, 60));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#6366f1"/>
      <stop offset="1" stop-color="#ec4899"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <text x="50%" y="46%" font-family="Arial, sans-serif" font-size="${Math.max(14, Math.round(Math.min(width, height) / 18))}" fill="#ffffff" text-anchor="middle" dominant-baseline="middle">${text}</text>
  <text x="50%" y="58%" font-family="Arial, sans-serif" font-size="${Math.max(12, Math.round(Math.min(width, height) / 26))}" fill="rgba(255,255,255,0.75)" text-anchor="middle">StoreForge AI image</text>
</svg>`;
  return new Response(svg, {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" },
  });
}

export const nanobananaRoute = {
  "/api/nanobanana/image/:width/:height": async (req: import("bun").BunRequest<"/api/nanobanana/image/:width/:height">) => {
    const width = Number(req.params.width);
    const height = Number(req.params.height);
    const prompt = new URL(req.url).searchParams.get("prompt") ?? "";
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0 || width > 4096 || height > 4096) {
      return fail(400, "VALIDATION_ERROR", "Width and height must be positive integers up to 4096");
    }
    if (config.nanobanana.apiUrl) {
      try {
        const upstream = new URL(`/image/${width}/${height}`, config.nanobanana.apiUrl);
        upstream.searchParams.set("prompt", prompt);
        const res = await fetch(upstream, {
          headers: config.nanobanana.apiKey ? { Authorization: `Bearer ${config.nanobanana.apiKey}` } : {},
        });
        if (res.ok) return res;
      } catch {
        // fall through to placeholder
      }
    }
    return placeholder(width, height, prompt);
  },
};
