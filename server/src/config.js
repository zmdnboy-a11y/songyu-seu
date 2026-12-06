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

const AI_PRESETS = {
  deepseek: {
    provider: "deepseek",
    label: "DeepSeek",
    baseUrl: "https://api.deepseek.com",
    model: "deepseek-chat",
  },
  kimi: {
    provider: "kimi",
    label: "Kimi (Moonshot)",
    baseUrl: "https://api.moonshot.cn/v1",
    model: "moonshot-v1-32k",
  },
  doubao: {
    provider: "doubao",
    label: "豆包 (火山方舟)",
    baseUrl: "https://ark.cn-beijing.volces.com/api/v3",
    model: "doubao-1-5-pro-32k-250115",
  },
  qwen: {
    provider: "qwen",
    label: "通义千问 (DashScope)",
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model: "qwen-plus",
  },
  openai: {
    provider: "openai",
    label: "OpenAI Compatible",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
  },
};

function resolveAiConfig() {
  const explicitProvider = String(process.env.AI_PROVIDER || "").trim().toLowerCase();
  const deepseekKey = process.env.DEEPSEEK_API_KEY || "";
  const kimiKey = process.env.KIMI_API_KEY || process.env.MOONSHOT_API_KEY || "";
  const doubaoKey = process.env.DOUBAO_API_KEY || process.env.ARK_API_KEY || "";
  const qwenKey = process.env.DASHSCOPE_API_KEY || "";
  const openaiKey = process.env.OPENAI_API_KEY || "";

  let preset = AI_PRESETS.openai;
  let apiKey = openaiKey;

  if (explicitProvider && AI_PRESETS[explicitProvider]) {
    preset = AI_PRESETS[explicitProvider];
    apiKey = openaiKey || deepseekKey || kimiKey || doubaoKey || qwenKey;
  } else if (deepseekKey) {
    preset = AI_PRESETS.deepseek;
    apiKey = deepseekKey;
  } else if (kimiKey) {
    preset = AI_PRESETS.kimi;
    apiKey = kimiKey;
  } else if (doubaoKey) {
    preset = AI_PRESETS.doubao;
    apiKey = doubaoKey;
  } else if (qwenKey) {
    preset = AI_PRESETS.qwen;
    apiKey = qwenKey;
  } else if (process.env.OPENAI_BASE_URL) {
    const b = process.env.OPENAI_BASE_URL.toLowerCase();
    if (b.includes("deepseek")) preset = AI_PRESETS.deepseek;
    else if (b.includes("moonshot")) preset = AI_PRESETS.kimi;
    else if (b.includes("volces")) preset = AI_PRESETS.doubao;
    else if (b.includes("aliyuncs")) preset = AI_PRESETS.qwen;
  }

  return {
    provider: preset.provider,
    providerLabel: preset.label,
    apiKey,
    baseUrl: (process.env.OPENAI_BASE_URL || preset.baseUrl).replace(/\/$/, ""),
    model: process.env.OPENAI_MODEL || preset.model,
  };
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
  ai: resolveAiConfig(),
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
