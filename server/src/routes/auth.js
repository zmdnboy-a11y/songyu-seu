import { Router } from "express";
import { config } from "../config.js";
import { getDb, nowIso } from "../db.js";
import { hashPassword, verifyPassword, hashCode, randomCode, signToken } from "../crypto.js";
import { sendCodeEmail } from "../mail.js";
import { setAuthCookie, clearAuthCookie, publicConfigPayload, asyncHandler } from "../middleware.js";
import { parseJsonSafe, sanitizeAvatar, sanitizePhotos } from "../helpers.js";
import { emitMetric } from "../metrics.js";
import {
  GRADE_OPTIONS,
  CAMPUS_OPTIONS,
  CAMPUS_PREF_OPTIONS,
  CONTACT_TYPES,
  passwordValid,
  isAllowedEmail,
} from "../../../shared/constants.js";

const router = Router();
const PURPOSES = new Set(["register", "reset", "password", "delete"]);

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function emailAllowed(email) {
  return isAllowedEmail(email, config.allowedEmailDomains, {
    devMode: config.devMode && config.devAllowTestEmails,
    testDomains: config.devTestEmailDomains,
  });
}

router.get("/config", (_req, res) => {
  res.json(publicConfigPayload());
});

router.post("/send-code", asyncHandler(async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const purpose = String(req.body?.purpose || "");
    if (!PURPOSES.has(purpose)) return res.status(400).json({ error: "验证码用途无效" });
    if (!email || !email.includes("@")) return res.status(400).json({ error: "请填写有效邮箱" });
    if (!emailAllowed(email)) {
      return res.status(400).json({
        error: `请使用东南大学校园邮箱。当前允许：${config.allowedEmailDomains.map((d) => "@" + d).join("、")}${
          config.devMode && config.devAllowTestEmails
            ? `。开发模式也允许：${config.devTestEmailDomains.map((d) => "@" + d).join("、")}`
            : ""
        }`,
      });
    }

    const db = await getDb();
    const existing = await db.prepare(`SELECT id, deleted_at FROM users WHERE email = ?`).get(email);

    if (purpose === "register") {
      if (existing && !existing.deleted_at) return res.status(400).json({ error: "该邮箱已注册，请直接登录" });
    } else if (!existing || existing.deleted_at) {
      return res.status(400).json({ error: "该邮箱尚未注册" });
    }

    const last = await db
      .prepare(`SELECT created_at FROM verification_codes WHERE email = ? AND purpose = ? ORDER BY id DESC LIMIT 1`)
      .get(email, purpose);
    if (last && Date.now() - new Date(last.created_at).getTime() < 60_000) {
      return res.status(429).json({ error: "验证码刚发送过，请 60 秒后再试" });
    }

    const code = randomCode();
    const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    await db.prepare(
      `INSERT INTO verification_codes (email, code_hash, purpose, expires_at, created_at) VALUES (?, ?, ?, ?, ?)`,
    ).run(email, hashCode(code), purpose, expires, nowIso());
    const sent = await sendCodeEmail(email, code, purpose);
    res.json({
      ok: true,
      devInbox: sent.channel === "dev-inbox",
      message: sent.channel === "dev-inbox" ? "开发模式：验证码已写入开发收件箱，并未发送真实邮件。" : "验证码已发送到邮箱。",
    });
  } catch (err) {
    console.error(err);
    const status = err.status || 500;
    res.status(status).json({ error: err.status ? err.message : "发送验证码失败" });
  }
}));

async function consumeCode(email, purpose, code) {
  if (!code || String(code).length !== 6) return { ok: false, error: "请填写 6 位验证码" };
  const db = await getDb();
  const row = await db
    .prepare(
      `SELECT * FROM verification_codes WHERE email = ? AND purpose = ? AND used_at IS NULL ORDER BY id DESC LIMIT 1`,
    )
    .get(email, purpose);
  if (!row) return { ok: false, error: "请先获取验证码" };
  if (new Date(row.expires_at).getTime() < Date.now()) return { ok: false, error: "验证码已过期，请重新获取" };
  if (row.code_hash !== hashCode(String(code).trim())) return { ok: false, error: "验证码不正确" };
  await db.prepare(`UPDATE verification_codes SET used_at = ? WHERE id = ?`).run(nowIso(), row.id);
  return { ok: true };
}

router.post("/register", asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const code = String(req.body?.code || "");
  const password = String(req.body?.password || "");
  const nickname = String(req.body?.nickname || "").trim();
  const major = String(req.body?.major || "").trim();
  const grade = String(req.body?.grade || "").trim();
  const campus = String(req.body?.campus || "").trim();
  const campusPref = String(req.body?.campusPref || "any").trim();
  const avatarUrl = sanitizeAvatar(req.body?.avatarUrl);
  const photos = sanitizePhotos(req.body?.photos);
  const bio = String(req.body?.bio || "").trim().slice(0, 300);
  const idealType = String(req.body?.idealType || "").trim().slice(0, 200);
  const mbti = String(req.body?.mbti || "").trim().slice(0, 12);
  const rawHeight = req.body?.heightCm;
  const heightCm =
    rawHeight === "" || rawHeight == null ? null : Math.max(140, Math.min(220, Math.round(Number(rawHeight) || 0))) || null;
  const hometown = String(req.body?.hometown || "").trim().slice(0, 30);
  const contactType = CONTACT_TYPES.some((c) => c.value === req.body?.contactType) ? req.body.contactType : "wechat";
  const contactValue = String(req.body?.contactValue || "").trim().slice(0, 80);
  const agreed = Boolean(req.body?.agreed);

  if (!agreed) return res.status(400).json({ error: "请先阅读并同意用户协议与隐私声明" });
  if (!emailAllowed(email)) return res.status(400).json({ error: "请使用允许的学校邮箱" });
  if (!passwordValid(password)) return res.status(400).json({ error: "密码至少 8 位，且须同时包含字母和数字" });
  if (!nickname || nickname.length > 20) return res.status(400).json({ error: "请填写 1–20 字昵称" });
  if (!major || major.length < 1 || major.length > 20) return res.status(400).json({ error: "专业介绍须为 1–20 字" });
  if (!GRADE_OPTIONS.includes(grade)) return res.status(400).json({ error: "请选择年级" });
  if (!CAMPUS_OPTIONS.includes(campus)) return res.status(400).json({ error: "请选择校区" });
  const validPref = CAMPUS_PREF_OPTIONS.some((o) => o.value === campusPref) ? campusPref : "any";

  const check = await consumeCode(email, "register", code);
  if (!check.ok) return res.status(400).json({ error: check.error });

  const db = await getDb();
  const existed = await db.prepare(`SELECT id, deleted_at FROM users WHERE email = ?`).get(email);
  if (existed && !existed.deleted_at) return res.status(400).json({ error: "该邮箱已注册" });

  const ts = nowIso();
  const hash = hashPassword(password);
  let userId;
  if (existed && existed.deleted_at) {
    await db.prepare(
      `UPDATE users SET password_hash=?, nickname=?, major=?, grade=?, campus=?, campus_pref=?, avatar_url=?, photos_json=?, bio=?, ideal_type=?, mbti=?, height_cm=?, hometown=?, contact_type=?, contact_value=?, role='user', is_banned=0, deleted_at=NULL, updated_at=? WHERE id=?`,
    ).run(
      hash,
      nickname,
      major,
      grade,
      campus,
      validPref,
      avatarUrl,
      JSON.stringify(photos),
      bio,
      idealType,
      mbti,
      heightCm,
      hometown,
      contactType,
      contactValue,
      ts,
      existed.id,
    );
    userId = existed.id;
  } else {
    const info = await db
      .prepare(
        `INSERT INTO users (email, password_hash, nickname, major, grade, campus, campus_pref, avatar_url, photos_json, bio, ideal_type, mbti, height_cm, hometown, contact_type, contact_value, role, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'user', ?, ?)`,
      )
      .run(
        email,
        hash,
        nickname,
        major,
        grade,
        campus,
        validPref,
        avatarUrl,
        JSON.stringify(photos),
        bio,
        idealType,
        mbti,
        heightCm,
        hometown,
        contactType,
        contactValue,
        ts,
        ts,
      );
    userId = Number(info.lastInsertRowid);
  }
  emitMetric("songyu.users.registered", 1, { campus });
  const token = signToken({ uid: userId }, config.jwtSecret);
  setAuthCookie(res, token);
  res.json({ ok: true, token, user: await publicUser(userId) });
}));

router.post("/login", asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = String(req.body?.password || "");
  const agreed = Boolean(req.body?.agreed);
  if (!agreed) return res.status(400).json({ error: "请先阅读并同意用户协议与隐私声明" });
  const db = await getDb();
  const user = await db.prepare(`SELECT * FROM users WHERE email = ?`).get(email);
  if (!user || user.deleted_at) return res.status(400).json({ error: "邮箱或密码不正确" });
  if (user.is_banned) return res.status(403).json({ error: "该账号已被限制使用" });
  if (!verifyPassword(password, user.password_hash)) return res.status(400).json({ error: "邮箱或密码不正确" });
  const token = signToken({ uid: user.id }, config.jwtSecret);
  setAuthCookie(res, token);
  res.json({ ok: true, token, user: await publicUser(user.id) });
}));

router.post("/logout", (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.post("/reset", asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const code = String(req.body?.code || "");
  const password = String(req.body?.password || "");
  if (!passwordValid(password)) return res.status(400).json({ error: "密码至少 8 位，且须同时包含字母和数字" });
  const check = await consumeCode(email, "reset", code);
  if (!check.ok) return res.status(400).json({ error: check.error });
  const db = await getDb();
  const user = await db.prepare(`SELECT * FROM users WHERE email = ? AND deleted_at IS NULL`).get(email);
  if (!user) return res.status(400).json({ error: "该邮箱尚未注册" });
  if (user.is_banned) return res.status(403).json({ error: "该账号已被限制使用" });
  await db.prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`).run(hashPassword(password), nowIso(), user.id);
  res.json({ ok: true, message: "密码已重置，请使用新密码登录。" });
}));

export function consumeUserCode(email, purpose, code) {
  return consumeCode(email, purpose, code);
}

export async function publicUser(id) {
  const db = await getDb();
  const u = await db
    .prepare(
      `SELECT id, email, nickname, major, grade, campus, campus_pref, avatar_url, photos_json, bio, ideal_type, mbti, height_cm, hometown, contact_type, contact_value, role, created_at, updated_at FROM users WHERE id = ?`,
    )
    .get(id);
  if (!u) return null;
  const photos = parseJsonSafe(u.photos_json, []);
  return {
    ...u,
    campusPref: u.campus_pref || "any",
    avatarUrl: u.avatar_url || "",
    photos: Array.isArray(photos) ? photos : [],
    bio: u.bio || "",
    idealType: u.ideal_type || "",
    mbti: u.mbti || "",
    heightCm: u.height_cm || null,
    hometown: u.hometown || "",
  };
}

export default router;
export { GRADE_OPTIONS, CAMPUS_OPTIONS, CONTACT_TYPES };
