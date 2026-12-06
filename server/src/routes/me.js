import { Router } from "express";
import { getDb, nowIso } from "../db.js";
import { hashPassword, verifyPassword } from "../crypto.js";
import { requireAuth, clearAuthCookie, asyncHandler } from "../middleware.js";
import { surveyStatus, sanitizeAvatar, sanitizePhotos, parseJsonSafe } from "../helpers.js";
import { consumeUserCode, publicUser } from "./auth.js";
import {
  GRADE_OPTIONS,
  CAMPUS_OPTIONS,
  CAMPUS_PREF_OPTIONS,
  CONTACT_TYPES,
  passwordValid,
} from "../../../shared/constants.js";

const router = Router();

router.get("/", requireAuth, asyncHandler(async (req, res) => {
  const status = await surveyStatus(req.user.id);
  res.json({
    user: await publicUser(req.user.id),
    survey: { complete: status.complete, completed: status.completed, total: status.total },
  });
}));

router.patch("/", requireAuth, asyncHandler(async (req, res) => {
  const nickname = String(req.body?.nickname ?? req.user.nickname).trim();
  const major = String(req.body?.major ?? req.user.major).trim();
  const grade = String(req.body?.grade ?? req.user.grade).trim();
  const campus = String(req.body?.campus ?? req.user.campus).trim();
  const campusPref = String(req.body?.campusPref ?? req.user.campus_pref ?? "any").trim();
  const contactType = String(req.body?.contactType ?? req.user.contact_type).trim();
  const contactValue = String(req.body?.contactValue ?? req.user.contact_value).trim();

  const avatarUrl =
    req.body?.avatarUrl !== undefined ? sanitizeAvatar(req.body.avatarUrl) : req.user.avatar_url || "";
  const existingPhotos = parseJsonSafe(req.user.photos_json, []);
  const photos =
    req.body?.photos !== undefined ? sanitizePhotos(req.body.photos) : Array.isArray(existingPhotos) ? existingPhotos : [];
  const bio = req.body?.bio !== undefined ? String(req.body.bio || "").trim().slice(0, 300) : req.user.bio || "";
  const idealType =
    req.body?.idealType !== undefined ? String(req.body.idealType || "").trim().slice(0, 200) : req.user.ideal_type || "";
  const mbti = req.body?.mbti !== undefined ? String(req.body.mbti || "").trim().slice(0, 12) : req.user.mbti || "";

  let heightCm = req.user.height_cm ?? null;
  if (req.body?.heightCm !== undefined) {
    if (req.body.heightCm === "" || req.body.heightCm === null) {
      heightCm = null;
    } else {
      const h = Math.round(Number(req.body.heightCm));
      if (!Number.isFinite(h) || h < 140 || h > 220) {
        return res.status(400).json({ error: "身高请填写 140–220 cm 之间的整数，或留空" });
      }
      heightCm = h;
    }
  }
  const hometown =
    req.body?.hometown !== undefined ? String(req.body.hometown || "").trim().slice(0, 30) : req.user.hometown || "";

  if (!nickname || nickname.length > 20) return res.status(400).json({ error: "请填写 1–20 字昵称" });
  if (!major || major.length < 1 || major.length > 20) return res.status(400).json({ error: "专业介绍须为 1–20 字" });
  if (!GRADE_OPTIONS.includes(grade)) return res.status(400).json({ error: "请选择年级" });
  if (!CAMPUS_OPTIONS.includes(campus)) return res.status(400).json({ error: "请选择校区" });
  if (!CAMPUS_PREF_OPTIONS.some((o) => o.value === campusPref)) {
    return res.status(400).json({ error: "请选择有效的跨校区偏好" });
  }
  if (!CONTACT_TYPES.some((c) => c.value === contactType)) return res.status(400).json({ error: "请选择联系方式类型" });
  if (contactValue.length > 80) return res.status(400).json({ error: "联系方式过长" });

  const db = await getDb();
  await db
    .prepare(
      `UPDATE users
       SET nickname=?, major=?, grade=?, campus=?, campus_pref=?, avatar_url=?, photos_json=?, bio=?, ideal_type=?, mbti=?, height_cm=?, hometown=?, contact_type=?, contact_value=?, updated_at=?
       WHERE id=?`,
    )
    .run(
      nickname,
      major,
      grade,
      campus,
      campusPref,
      avatarUrl,
      JSON.stringify(photos),
      bio,
      idealType,
      mbti,
      heightCm,
      hometown,
      contactType,
      contactValue,
      nowIso(),
      req.user.id,
    );
  res.json({ ok: true, user: await publicUser(req.user.id) });
}));

router.post("/password", requireAuth, asyncHandler(async (req, res) => {
  const code = String(req.body?.code || "");
  const password = String(req.body?.password || "");
  if (!passwordValid(password)) return res.status(400).json({ error: "密码至少 8 位，且须同时包含字母和数字" });
  const check = await consumeUserCode(req.user.email, "password", code);
  if (!check.ok) return res.status(400).json({ error: check.error });
  const db = await getDb();
  await db.prepare(`UPDATE users SET password_hash=?, updated_at=? WHERE id=?`).run(hashPassword(password), nowIso(), req.user.id);
  res.json({ ok: true, message: "密码已更新" });
}));

router.post("/delete", requireAuth, asyncHandler(async (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const code = String(req.body?.code || "");
  if (email !== req.user.email) return res.status(400).json({ error: "请输入当前账号邮箱以确认注销" });
  const check = await consumeUserCode(req.user.email, "delete", code);
  if (!check.ok) return res.status(400).json({ error: check.error });
  const ts = nowIso();
  const db = await getDb();
  const anon = `deleted-${req.user.id}@deleted.local`;
  await db.prepare(
    `UPDATE users SET email=?, nickname='已注销用户', major='', avatar_url='', photos_json='[]', bio='', ideal_type='', contact_value='', password_hash=?, deleted_at=?, updated_at=? WHERE id=?`,
  ).run(anon, hashPassword(`deleted-${Date.now()}`), ts, ts, req.user.id);
  clearAuthCookie(res);
  res.json({ ok: true, message: "账号已注销，不可恢复。匹配统计仅保留匿名数据。" });
}));

router.post("/feedback", requireAuth, asyncHandler(async (req, res) => {
  const content = String(req.body?.content || "").trim();
  if (content.length < 4) return res.status(400).json({ error: "请写下至少几个字的意见" });
  if (content.length > 2000) return res.status(400).json({ error: "内容过长" });
  const db = await getDb();
  await db.prepare(`INSERT INTO feedback (user_id, content, created_at) VALUES (?, ?, ?)`).run(req.user.id, content, nowIso());
  res.json({ ok: true, message: "已收到，谢谢你愿意告诉我们。" });
}));

export default router;
export { verifyPassword };
