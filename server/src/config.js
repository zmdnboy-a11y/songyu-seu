import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { DEFAULT_EMAIL_DOMAINS, DEFAULT_TEST_DOMAINS } from "../../shared/constants.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, "../..");

dotenv.config({ path: path.join(ROOT, ".env") });
if (!process.env.VERCEL) {
  dotenv.config({ path: path.join(ROOT, ".env.example"), override: false });
}

function bool(v, fallback = false) {
  if (v === undefined || v === "") return fallback;
  return ["1", "true", "yes", "on"].includes(String(v).toLowerCase());
}

function list(v, fallback) {
  if (!v || !String(v).trim()) return fallback;
  return String(v)
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

const isVercel = Boolean(process.env.VERCEL);
const port = Number(process.env.PORT || 8787);
const databaseUrl = process.env.DATABASE_URL || "";
const databasePath = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : isVercel && !databaseUrl
    ? "/tmp/songyu.db"
    : path.resolve(ROOT, "./data/songyu.db");
const publicUrl =
  process.env.PUBLIC_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : `http://127.0.0.1:${port}`);

export const config = {
  port,
  isVercel,
  isHttps: publicUrl.startsWith("https://") || isVercel,
  jwtSecret: process.env.JWT_SECRET || (isVercel ? "" : "dev-only-insecure-secret"),
  databaseUrl,
  databasePath,
  allowedEmailDomains: list(process.env.ALLOWED_EMAIL_DOMAINS, DEFAULT_EMAIL_DOMAINS),
  devMode: bool(process.env.DEV_MODE, !isVercel),
  devAllowTestEmails: bool(process.env.DEV_ALLOW_TEST_EMAILS, !isVercel),
  devTestEmailDomains: list(process.env.DEV_TEST_EMAIL_DOMAINS, DEFAULT_TEST_DOMAINS),
  cronSecret: process.env.CRON_SECRET || "",
  smtp: {
    host: process.env.SMTP_HOST || "",
    port: Number(process.env.SMTP_PORT || 587),
    secure: bool(process.env.SMTP_SECURE, false),
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: process.env.SMTP_FROM || "松遇 <noreply@localhost>",
  },
  publicUrl,
  demo: {
    organizerEmail: process.env.DEMO_ORGANIZER_EMAIL || "organizer@seu.edu.cn",
    organizerPassword: process.env.DEMO_ORGANIZER_PASSWORD || "",
    userPassword: process.env.DEMO_USER_PASSWORD || "",
  },
  ai: {
    // OpenAI-compatible Chat Completions. Never hardcode secrets.
    apiKey: process.env.OPENAI_API_KEY || "",
    baseUrl: (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, ""),
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
  },
  clientDist: path.join(ROOT, "client/dist"),
};

export function ensureDataDir(dbPath = config.databasePath) {
  const dir = path.dirname(path.resolve(dbPath));
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function smtpConfigured() {
  return Boolean(config.smtp.host && config.smtp.from);
}
