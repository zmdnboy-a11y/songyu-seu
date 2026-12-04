import { Router } from "express";
import { getDb, nowIso } from "../db.js";
import { hashPassword, verifyPassword } from "../crypto.js";
import { requireAuth, clearAuthCookie, asyncHandler } from "../middleware.js";
import { surveyStatus } from "../helpers.js";
import { consumeUserCode, publicUser } from "./auth.js";
import { GRADE_OPTIONS, CAMPUS_OPTIONS, CONTACT_TYPES, passwordValid } from "../../../shared/constants.js";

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
  const contactType = String(req.body?.contactType ?? req.user.contact_type).trim();
  const contactValue = String(req.body?.contactValue ?? req.user.contact_value).trim();

  if (!nickname || nickname.length > 20) return res.status(400).json({ error: "请填写 1–20 字昵称" });
  if (!major || major.length < 1 || major.length > 20) return res.status(400).json({ error: "专业介绍须为 1–20 字" });
  if (!GRADE_OPTIONS.includes(grade)) return res.status(400).json({ error: "请选择年级" });
  if (!CAMPUS_OPTIONS.includes(campus)) return res.status(400).json({ error: "请选择校区" });
  if (!CONTACT_TYPES.some((c) => c.value === contactType)) return res.status(400).json({ error: "请选择联系方式类型" });
  if (contactValue.length > 80) return res.status(400).json({ error: "联系方式过长" });

  const db = await getDb();
  await db
    .prepare(
      `UPDATE users SET nickname=?, major=?, grade=?, campus=?, contact_type=?, contact_value=?, updated_at=? WHERE id=?`,
    )
    .run(nickname, major, grade, campus, contactType, contactValue, nowIso(), req.user.id);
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
    `UPDATE users SET email=?, nickname='已注销用户', major='', contact_value='', password_hash=?, deleted_at=?, updated_at=? WHERE id=?`,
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
