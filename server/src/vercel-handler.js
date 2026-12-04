import { createApp } from "./app.js";
import { ready } from "./bootstrap.js";

const app = createApp();

function originalApiUrl(req) {
  const candidates = [
    req.headers["x-invoke-path"],
    req.headers["x-forwarded-uri"],
    req.headers["x-vercel-original-url"],
    req.url,
  ];
  let query = "";
  if (typeof req.url === "string" && req.url.includes("?")) {
    query = req.url.slice(req.url.indexOf("?"));
  }
  for (const raw of candidates) {
    if (!raw || typeof raw !== "string") continue;
    let path = raw;
    try {
      if (raw.startsWith("http")) {
        const u = new URL(raw);
        path = u.pathname;
        if (!query && u.search) query = u.search;
      }
    } catch {}
    if (path.includes("?")) {
      const idx = path.indexOf("?");
      if (!query) query = path.slice(idx);
      path = path.slice(0, idx);
    }
    if (path === "/api" || path.startsWith("/api/")) return path + query;
  }
  return req.url;
}

export default async function handler(req, res) {
  await ready();
  req.url = originalApiUrl(req);
  return app(req, res);
}
