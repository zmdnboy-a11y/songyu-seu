import { config } from "./config.js";
import { getDb } from "./db.js";
import { verifyToken } from "./crypto.js";

export function publicConfigPayload() {
  return {
    product: "松遇",
    unofficial: true,
    devMode: config.devMode,
    devAllowTestEmails: config.devMode && config.devAllowTestEmails,
    allowedEmailDomains: config.allowedEmailDomains,
    devTestEmailDomains: config.devMode && config.devAllowTestEmails ? config.devTestEmailDomains : [],
    smtpEnabled: Boolean(config.smtp.host) && !config.devMode,
  };
}

export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export async function attachUser(req, _res, next) {
  try {
    const header = req.headers.authorization || "";
    const bearer = header.startsWith("Bearer ") ? header.slice(7) : null;
    const token = bearer || req.cookies?.songyu_token;
    const payload = token && config.jwtSecret ? verifyToken(token, config.jwtSecret) : null;
    req.user = null;
    if (payload?.uid) {
      const db = await getDb();
      const row = await db
        .prepare(
          `SELECT id, email, nickname, major, grade, campus, contact_type, contact_value, role, is_banned, deleted_at, created_at, updated_at
           FROM users WHERE id = ?`,
        )
        .get(payload.uid);
      if (row && !row.deleted_at && !row.is_banned) req.user = row;
      if (row?.is_banned) req.banned = true;
    }
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req, res, next) {
  if (req.banned) return res.status(403).json({ error: "该账号已被限制使用。如有疑问，请通过举报处理说明或稍后联系组织者。" });
  if (!req.user) return res.status(401).json({ error: "请先登录" });
  next();
}

export function requireOrganizer(req, res, next) {
  if (!req.user) return res.status(401).json({ error: "请先登录" });
  if (req.user.role !== "organizer") return res.status(403).json({ error: "需要组织者权限" });
  next();
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: Boolean(config.isHttps),
    path: "/",
    maxAge: 7 * 24 * 3600 * 1000,
  };
}

export function setAuthCookie(res, token) {
  res.cookie("songyu_token", token, cookieOptions());
}

export function clearAuthCookie(res) {
  res.clearCookie("songyu_token", { path: "/", sameSite: "lax", secure: Boolean(config.isHttps) });
}
