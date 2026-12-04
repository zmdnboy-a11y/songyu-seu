import { Router } from "express";
import { getDb, nowIso } from "../db.js";
import { requireOrganizer, asyncHandler } from "../middleware.js";
import { serializeSession, activeSignupCount } from "../helpers.js";
import { runSessionMatch } from "../run-session.js";
import { maybeAdvanceSessions } from "../scheduler.js";

const router = Router();
router.use(requireOrganizer);

function parseIso(v, label) {
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) throw Object.assign(new Error(`${label}时间格式不正确`), { status: 400 });
  return d.toISOString();
}

function readSessionBody(body) {
  const title = String(body?.title || "").trim();
  const description = String(body?.description || "").trim();
  if (!title) throw Object.assign(new Error("请填写场次标题"), { status: 400 });
  const signupOpensAt = parseIso(body.signupOpensAt, "报名开始");
  const signupClosesAt = parseIso(body.signupClosesAt, "报名截止");
  const revealStartsAt = parseIso(body.revealStartsAt, "揭晓开始");
  const revealEndsAt = body.revealEndsAt ? parseIso(body.revealEndsAt, "揭晓结束") : null;
  if (new Date(signupClosesAt) <= new Date(signupOpensAt)) throw Object.assign(new Error("报名截止须晚于开始时间"), { status: 400 });
  if (new Date(revealStartsAt) < new Date(signupClosesAt)) throw Object.assign(new Error("揭晓时间须不早于报名截止"), { status: 400 });
  const maxParticipants = body.maxParticipants ? Number(body.maxParticipants) : null;
  if (maxParticipants != null && (!Number.isInteger(maxParticipants) || maxParticipants < 2)) {
    throw Object.assign(new Error("人数上限至少为 2"), { status: 400 });
  }
  return {
    title,
    description,
    signupOpensAt,
    signupClosesAt,
    revealStartsAt,
    revealEndsAt,
    maxParticipants,
    campusFilter: body.campusFilter ? String(body.campusFilter) : null,
    gradeFilter: body.gradeFilter ? String(body.gradeFilter) : null,
  };
}

router.get("/sessions", asyncHandler(async (_req, res) => {
  await maybeAdvanceSessions();
  const db = await getDb();
  const rows = await db.prepare(`SELECT * FROM sessions ORDER BY id DESC`).all();
  const sessions = [];
  for (const r of rows) sessions.push(await serializeSession(r));
  res.json({ sessions });
}));

router.post("/sessions", asyncHandler(async (req, res) => {
  try {
    const data = readSessionBody(req.body);
    const ts = nowIso();
    const now = Date.now();
    let status = "open";
    if (req.body?.status === "cancelled") status = "cancelled";
    else if (new Date(data.signupClosesAt).getTime() <= now) status = "closed";
    const db = await getDb();
    const info = await db
      .prepare(
        `INSERT INTO sessions (title, description, signup_opens_at, signup_closes_at, reveal_starts_at, reveal_ends_at, max_participants, campus_filter, grade_filter, status, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        data.title,
        data.description,
        data.signupOpensAt,
        data.signupClosesAt,
        data.revealStartsAt,
        data.revealEndsAt,
        data.maxParticipants,
        data.campusFilter,
        data.gradeFilter,
        status,
        req.user.id,
        ts,
        ts,
      );
    const row = await db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(info.lastInsertRowid);
    res.json({ ok: true, session: await serializeSession(row) });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
}));

router.get("/sessions/:id", asyncHandler(async (req, res) => {
  await maybeAdvanceSessions();
  const id = Number(req.params.id);
  const db = await getDb();
  const row = await db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(id);
  if (!row) return res.status(404).json({ error: "场次不存在" });

  const signups = await db
    .prepare(
      `SELECT u.id, u.nickname, u.grade, u.campus, u.major, s.joined_at
       FROM session_signups s JOIN users u ON u.id = s.user_id
       WHERE s.session_id = ? AND s.left_at IS NULL AND u.deleted_at IS NULL
       ORDER BY s.joined_at`,
    )
    .all(id);

  let overview = null;
  if (row.status === "published") {
    const pairs = await db
      .prepare(
        `SELECT pair_key, MAX(score) AS score
         FROM match_results WHERE session_id = ? AND pair_key IS NOT NULL
         GROUP BY pair_key`,
      )
      .all(id);
    const unmatched = (await db
      .prepare(`SELECT COUNT(*) AS n FROM match_results WHERE session_id = ? AND partner_id IS NULL`)
      .get(id)).n;
    const pairList = await db
      .prepare(
        `SELECT r.pair_key, r.score, u.nickname
         FROM match_results r JOIN users u ON u.id = r.user_id
         WHERE r.session_id = ? AND r.pair_key IS NOT NULL
         ORDER BY r.pair_key, u.id`,
      )
      .all(id);
    const grouped = {};
    for (const p of pairList) {
      grouped[p.pair_key] ??= { score: p.score, nicknames: [] };
      grouped[p.pair_key].nicknames.push(p.nickname);
    }
    overview = {
      pairCount: pairs.length,
      unmatchedCount: unmatched,
      pairs: Object.values(grouped).map((g) => ({
        nicknames: g.nicknames,
        score: g.score,
      })),
    };
  }

  res.json({
    session: await serializeSession(row),
    signupCount: await activeSignupCount(id),
    signups: signups.map((s) => ({
      nickname: s.nickname,
      grade: s.grade,
      campus: s.campus,
      major: s.major,
      joinedAt: s.joined_at,
    })),
    overview,
  });
}));

router.patch("/sessions/:id", asyncHandler(async (req, res) => {
  try {
    const id = Number(req.params.id);
    const db = await getDb();
    const row = await db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(id);
    if (!row) return res.status(404).json({ error: "场次不存在" });
    if (row.status === "published") {
      const description = String(req.body?.description ?? row.description);
      await db.prepare(`UPDATE sessions SET description = ?, updated_at = ? WHERE id = ?`).run(description, nowIso(), id);
      return res.json({ ok: true, session: await serializeSession(await db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(id)) });
    }
    if (req.body?.status === "cancelled" && row.status !== "published") {
      await db.prepare(`UPDATE sessions SET status = 'cancelled', updated_at = ? WHERE id = ?`).run(nowIso(), id);
      return res.json({ ok: true, session: await serializeSession(await db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(id)) });
    }
    const data = readSessionBody({
      title: req.body.title ?? row.title,
      description: req.body.description ?? row.description,
      signupOpensAt: req.body.signupOpensAt ?? row.signup_opens_at,
      signupClosesAt: req.body.signupClosesAt ?? row.signup_closes_at,
      revealStartsAt: req.body.revealStartsAt ?? row.reveal_starts_at,
      revealEndsAt: req.body.revealEndsAt ?? row.reveal_ends_at,
      maxParticipants: req.body.maxParticipants ?? row.max_participants,
      campusFilter: req.body.campusFilter ?? row.campus_filter,
      gradeFilter: req.body.gradeFilter ?? row.grade_filter,
    });
    const now = Date.now();
    let status = row.status;
    if (status !== "cancelled") {
      status = new Date(data.signupClosesAt).getTime() <= now ? "closed" : "open";
    }
    await db
      .prepare(
        `UPDATE sessions SET title=?, description=?, signup_opens_at=?, signup_closes_at=?, reveal_starts_at=?, reveal_ends_at=?, max_participants=?, campus_filter=?, grade_filter=?, status=?, updated_at=? WHERE id=?`,
      )
      .run(
        data.title,
        data.description,
        data.signupOpensAt,
        data.signupClosesAt,
        data.revealStartsAt,
        data.revealEndsAt,
        data.maxParticipants,
        data.campusFilter,
        data.gradeFilter,
        status,
        nowIso(),
        id,
      );
    res.json({ ok: true, session: await serializeSession(await db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(id)) });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
}));

router.post("/sessions/:id/match", asyncHandler(async (req, res) => {
  try {
    await maybeAdvanceSessions();
    const id = Number(req.params.id);
    const out = await runSessionMatch(id, { actorId: req.user.id, auto: false });
    res.json({ ok: true, ...out, message: "匹配已完成并揭晓。参与者可查看结果信。" });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
}));

router.get("/reports", asyncHandler(async (_req, res) => {
  const db = await getDb();
  const rows = await db
    .prepare(
      `SELECT r.*, ru.nickname AS reporter_nickname, tu.nickname AS target_nickname
       FROM reports r
       JOIN users ru ON ru.id = r.reporter_id
       LEFT JOIN users tu ON tu.id = r.target_user_id
       ORDER BY r.id DESC`,
    )
    .all();
  res.json({
    reports: rows.map((r) => ({
      id: r.id,
      reason: r.reason,
      detail: r.detail,
      status: r.status,
      createdAt: r.created_at,
      handledAt: r.handled_at,
      note: r.note,
      reporterNickname: r.reporter_nickname,
      targetNickname: r.target_nickname,
      targetUserId: r.target_user_id,
      sessionId: r.session_id,
    })),
  });
}));

router.patch("/reports/:id", asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  const row = await db.prepare(`SELECT * FROM reports WHERE id = ?`).get(id);
  if (!row) return res.status(404).json({ error: "举报不存在" });
  const status = String(req.body?.status || "handled");
  const note = String(req.body?.note || "");
  const ban = Boolean(req.body?.ban);
  await db.prepare(`UPDATE reports SET status=?, handled_by=?, handled_at=?, note=? WHERE id=?`).run(
    status,
    req.user.id,
    nowIso(),
    note,
    id,
  );
  if (ban && row.target_user_id) {
    await db.prepare(`UPDATE users SET is_banned = 1, updated_at = ? WHERE id = ?`).run(nowIso(), row.target_user_id);
  }
  res.json({ ok: true });
}));

router.get("/feedback", asyncHandler(async (_req, res) => {
  const db = await getDb();
  const rows = await db
    .prepare(
      `SELECT f.id, f.content, f.created_at, u.nickname
       FROM feedback f LEFT JOIN users u ON u.id = f.user_id
       ORDER BY f.id DESC LIMIT 100`,
    )
    .all();
  res.json({ feedback: rows });
}));

router.post("/announcements", asyncHandler(async (req, res) => {
  const title = String(req.body?.title || "").trim();
  const body = String(req.body?.body || "").trim();
  if (!title || !body) return res.status(400).json({ error: "请填写公告标题和内容" });
  const db = await getDb();
  const info = await db
    .prepare(`INSERT INTO announcements (title, body, created_by, created_at) VALUES (?, ?, ?, ?)`)
    .run(title, body, req.user.id, nowIso());
  res.json({ ok: true, id: Number(info.lastInsertRowid) });
}));

export default router;
