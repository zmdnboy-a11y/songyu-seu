import { Router } from "express";
import { getDb, nowIso } from "../db.js";
import { requireAuth, asyncHandler } from "../middleware.js";
import { surveyStatus, parseSignupFilters, serializeSession, hasActiveSignup, activeSignupCount } from "../helpers.js";
import { maybeAdvanceSessions } from "../scheduler.js";
import { emitMetric } from "../metrics.js";

const router = Router();

router.get("/", requireAuth, asyncHandler(async (req, res) => {
  await maybeAdvanceSessions();
  const db = await getDb();
  const rows = await db
    .prepare(`SELECT * FROM sessions WHERE status != 'cancelled' ORDER BY signup_closes_at DESC`)
    .all();
  const sessions = [];
  for (const r of rows) sessions.push(await serializeSession(r, { userId: req.user.id }));
  res.json({ sessions });
}));

router.get("/announcements", requireAuth, asyncHandler(async (_req, res) => {
  const db = await getDb();
  const rows = await db.prepare(`SELECT id, title, body, created_at FROM announcements ORDER BY id DESC LIMIT 10`).all();
  res.json({ announcements: rows });
}));

router.post("/:id/join", requireAuth, asyncHandler(async (req, res) => {
  await maybeAdvanceSessions();
  const id = Number(req.params.id);
  const avoidNote = String(req.body?.avoidNote || "").trim().slice(0, 120);
  const db = await getDb();
  const session = await db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(id);
  if (!session || session.status === "cancelled") return res.status(404).json({ error: "场次不存在" });
  const now = Date.now();
  if (new Date(session.signup_opens_at).getTime() > now) return res.status(400).json({ error: "本场尚未开始报名" });
  if (session.status !== "open" || new Date(session.signup_closes_at).getTime() <= now) {
    return res.status(400).json({ error: "本场报名已截止" });
  }
  const survey = await surveyStatus(req.user.id);
  if (!survey.complete) {
    return res.status(400).json({ error: `请先完成全部 ${survey.total} 道核心问卷，之后每次活动即可一键报名。` });
  }
  const filterErr = parseSignupFilters(session, req.user);
  if (filterErr) return res.status(400).json({ error: filterErr });
  if (session.max_participants && (await activeSignupCount(id)) >= session.max_participants && !(await hasActiveSignup(id, req.user.id))) {
    return res.status(400).json({ error: "本场人数已满" });
  }
  const existing = await db.prepare(`SELECT * FROM session_signups WHERE session_id = ? AND user_id = ?`).get(id, req.user.id);
  if (existing && !existing.left_at) {
    await db
      .prepare(`UPDATE session_signups SET avoid_note = ? WHERE session_id = ? AND user_id = ?`)
      .run(avoidNote, id, req.user.id);
    return res.json({ ok: true, joined: true, message: "你已在报名名单中" });
  }
  if (existing) {
    await db
      .prepare(`UPDATE session_signups SET left_at = NULL, avoid_note = ?, joined_at = ? WHERE session_id = ? AND user_id = ?`)
      .run(avoidNote, nowIso(), id, req.user.id);
  } else {
    await db
      .prepare(`INSERT INTO session_signups (session_id, user_id, avoid_note, joined_at) VALUES (?, ?, ?, ?)`)
      .run(id, req.user.id, avoidNote, nowIso());
  }
  emitMetric("songyu.sessions.signup", 1, { outcome: "joined" });
  const updated = await db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(id);
  res.json({ ok: true, joined: true, session: await serializeSession(updated, { userId: req.user.id }) });
}));

router.post("/:id/leave", requireAuth, asyncHandler(async (req, res) => {
  await maybeAdvanceSessions();
  const id = Number(req.params.id);
  const db = await getDb();
  const session = await db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(id);
  if (!session) return res.status(404).json({ error: "场次不存在" });
  if (session.status !== "open" || new Date(session.signup_closes_at).getTime() <= Date.now()) {
    return res.status(400).json({ error: "报名已截止，不能退出" });
  }
  await db
    .prepare(`UPDATE session_signups SET left_at = ? WHERE session_id = ? AND user_id = ? AND left_at IS NULL`)
    .run(nowIso(), id, req.user.id);
  res.json({ ok: true, joined: false, session: await serializeSession(session, { userId: req.user.id }) });
}));

router.post("/reports", requireAuth, asyncHandler(async (req, res) => {
  const reason = String(req.body?.reason || "").trim();
  const detail = String(req.body?.detail || "").trim();
  const targetUserId = req.body?.targetUserId ? Number(req.body.targetUserId) : null;
  const sessionId = req.body?.sessionId ? Number(req.body.sessionId) : null;
  if (!reason) return res.status(400).json({ error: "请选择或填写举报原因" });
  if (detail.length > 2000) return res.status(400).json({ error: "说明过长" });
  const db = await getDb();
  await db
    .prepare(`INSERT INTO reports (reporter_id, target_user_id, session_id, reason, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)`)
    .run(req.user.id, targetUserId, sessionId, reason, detail, nowIso());
  res.json({ ok: true, message: "已收到举报，组织者会尽快查看。若你正处于不安全的环境，请先离开并寻求身边人帮助。" });
}));

export default router;
