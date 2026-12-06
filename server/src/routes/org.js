import { Router } from "express";
import { getDb, nowIso, withTransaction } from "../db.js";
import { requireOrganizer, asyncHandler } from "../middleware.js";
import { serializeSession, activeSignupCount } from "../helpers.js";
import { runSessionMatch } from "../run-session.js";
import { maybeAdvanceSessions } from "../scheduler.js";
import { aiPublicStatus, aiConfigured } from "../ai.js";
import { QUESTIONS } from "../../../shared/questions.js";

const router = Router();
router.use(requireOrganizer);

const ACTIVE_Q_LIST = QUESTIONS.map((q) => `'${q.id}'`).join(",");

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

router.get("/ai-status", asyncHandler(async (_req, res) => {
  res.json(aiPublicStatus());
}));

router.get("/stats", asyncHandler(async (_req, res) => {
  await maybeAdvanceSessions();
  const db = await getDb();
  const users = await db.prepare(`SELECT COUNT(*) AS n FROM users WHERE deleted_at IS NULL AND role = 'user'`).get();
  const organizers = await db.prepare(`SELECT COUNT(*) AS n FROM users WHERE deleted_at IS NULL AND role = 'organizer'`).get();
  const signups = await db.prepare(`SELECT COUNT(*) AS n FROM session_signups WHERE left_at IS NULL`).get();
  const openSessions = await db.prepare(`SELECT COUNT(*) AS n FROM sessions WHERE status = 'open'`).get();
  const published = await db.prepare(`SELECT COUNT(*) AS n FROM sessions WHERE status = 'published'`).get();
  const pairs = await db
    .prepare(`SELECT COUNT(DISTINCT pair_key) AS n FROM match_results WHERE pair_key IS NOT NULL`)
    .get();
  const openReports = await db.prepare(`SELECT COUNT(*) AS n FROM reports WHERE status = 'open'`).get();
  let poolMatches = { n: 0 };
  try {
    poolMatches = await db.prepare(`SELECT COUNT(*) AS n FROM pool_entries WHERE matched_partner_id IS NOT NULL`).get();
  } catch {}
  let aiCalls = { n: 0 };
  let aiCost = { n: 0 };
  try {
    aiCalls = await db.prepare(`SELECT COUNT(*) AS n FROM ai_usage`).get();
    aiCost = await db.prepare(`SELECT COALESCE(SUM(estimated_cost_usd), 0) AS n FROM ai_usage`).get();
  } catch (err) {
    console.warn("org stats ai_usage skipped:", err?.message || err);
  }
  res.json({
    counts: {
      users: Number(users?.n || 0),
      organizers: Number(organizers?.n || 0),
      activeSignups: Number(signups?.n || 0),
      openSessions: Number(openSessions?.n || 0),
      publishedSessions: Number(published?.n || 0),
      matchedPairs: Number(pairs?.n || 0) + Math.floor(Number(poolMatches?.n || 0) / 2),
      poolMatchedPairs: Math.floor(Number(poolMatches?.n || 0) / 2),
      openReports: Number(openReports?.n || 0),
      aiCalls: Number(aiCalls?.n || 0),
      aiEstimatedCostUsd: Number(aiCost?.n || 0),
    },
    ai: aiPublicStatus(),
  });
}));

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

router.get("/registrations", asyncHandler(async (req, res) => {
  await maybeAdvanceSessions();
  const db = await getDb();
  const sessionId = req.query.sessionId ? Number(req.query.sessionId) : null;
  const q = String(req.query.q || "").trim().toLowerCase();
  const campus = String(req.query.campus || "").trim();
  const grade = String(req.query.grade || "").trim();
  const survey = String(req.query.survey || "").trim();

  let sql = `
    SELECT s.session_id, s.joined_at, s.left_at,
           u.id AS user_id, u.nickname, u.grade, u.campus, u.major, u.mbti,
           sess.title AS session_title, sess.status AS session_status,
           (SELECT COUNT(*) FROM survey_answers sa WHERE sa.user_id = u.id AND sa.question_id IN (${ACTIVE_Q_LIST})) AS answer_count
    FROM session_signups s
    JOIN users u ON u.id = s.user_id
    JOIN sessions sess ON sess.id = s.session_id
    WHERE s.left_at IS NULL AND u.deleted_at IS NULL
  `;
  const params = [];
  if (sessionId) {
    sql += ` AND s.session_id = ?`;
    params.push(sessionId);
  }
  if (campus) {
    sql += ` AND u.campus = ?`;
    params.push(campus);
  }
  if (grade) {
    sql += ` AND u.grade = ?`;
    params.push(grade);
  }
  sql += ` ORDER BY s.joined_at DESC LIMIT 500`;
  const rows = await db.prepare(sql).all(...params);

  const totalQuestions = QUESTIONS.length;
  let registrations = rows.map((r) => {
    const answerCount = Number(r.answer_count || 0);
    const surveyComplete = answerCount >= totalQuestions;
    return {
      sessionId: r.session_id,
      sessionTitle: r.session_title,
      sessionStatus: r.session_status,
      nickname: r.nickname,
      grade: r.grade,
      campus: r.campus,
      major: r.major,
      mbti: r.mbti || "",
      joinedAt: r.joined_at,
      answerCount,
      surveyComplete,
      surveyLabel: surveyComplete ? "问卷已完成" : `问卷未完成（${answerCount}/${totalQuestions}）`,
    };
  });

  if (q) {
    registrations = registrations.filter((r) =>
      [r.nickname, r.major, r.campus, r.grade, r.mbti, r.sessionTitle].join(" ").toLowerCase().includes(q),
    );
  }
  if (survey === "complete") registrations = registrations.filter((r) => r.surveyComplete);
  if (survey === "incomplete") registrations = registrations.filter((r) => !r.surveyComplete);

  const counts = {
    total: registrations.length,
    surveyComplete: registrations.filter((r) => r.surveyComplete).length,
    surveyIncomplete: registrations.filter((r) => !r.surveyComplete).length,
    byCampus: {},
    byGrade: {},
  };
  for (const r of registrations) {
    counts.byCampus[r.campus] = (counts.byCampus[r.campus] || 0) + 1;
    counts.byGrade[r.grade] = (counts.byGrade[r.grade] || 0) + 1;
  }

  res.json({
    registrations,
    counts,
    note: "组织者可见昵称、年级、校区、专业介绍与问卷完成状态；不含邮箱、微信号或问卷答案明细。",
  });
}));

router.get("/sessions/:id", asyncHandler(async (req, res) => {
  await maybeAdvanceSessions();
  const id = Number(req.params.id);
  const db = await getDb();
  const row = await db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(id);
  if (!row) return res.status(404).json({ error: "场次不存在" });

  const signups = await db
    .prepare(
      `SELECT u.id, u.nickname, u.grade, u.campus, u.major, u.mbti, s.joined_at,
              (SELECT COUNT(*) FROM survey_answers sa WHERE sa.user_id = u.id AND sa.question_id IN (${ACTIVE_Q_LIST})) AS answer_count
       FROM session_signups s JOIN users u ON u.id = s.user_id
       WHERE s.session_id = ? AND s.left_at IS NULL AND u.deleted_at IS NULL
       ORDER BY s.joined_at`,
    )
    .all(id);

  const totalQuestions = QUESTIONS.length;
  const mappedSignups = signups.map((s) => {
    const answerCount = Number(s.answer_count || 0);
    const surveyComplete = answerCount >= totalQuestions;
    return {
      nickname: s.nickname,
      grade: s.grade,
      campus: s.campus,
      major: s.major,
      mbti: s.mbti || "",
      joinedAt: s.joined_at,
      answerCount,
      surveyComplete,
      surveyLabel: surveyComplete ? "问卷已完成" : `问卷未完成（${answerCount}/${totalQuestions}）`,
    };
  });

  let overview = null;
  if (row.status === "published") {
    const pairs = await db
      .prepare(
        `SELECT pair_key, MAX(score) AS score, MAX(pair_status) AS pair_status
         FROM match_results WHERE session_id = ? AND pair_key IS NOT NULL
         GROUP BY pair_key`,
      )
      .all(id);
    const unmatched = (await db
      .prepare(`SELECT COUNT(*) AS n FROM match_results WHERE session_id = ? AND partner_id IS NULL`)
      .get(id)).n;
    const pairList = await db
      .prepare(
        `SELECT r.pair_key, r.score, r.pair_status, u.nickname
         FROM match_results r JOIN users u ON u.id = r.user_id
         WHERE r.session_id = ? AND r.pair_key IS NOT NULL
         ORDER BY r.pair_key, u.id`,
      )
      .all(id);
    const grouped = {};
    for (const p of pairList) {
      grouped[p.pair_key] ??= { score: p.score, pairStatus: p.pair_status || "confirmed", nicknames: [] };
      grouped[p.pair_key].nicknames.push(p.nickname);
    }

    let inPoolActive = 0;
    let poolMatchedUsers = 0;
    try {
      inPoolActive = Number(
        (await db.prepare(`SELECT COUNT(*) AS n FROM pool_entries WHERE session_id = ? AND matched_partner_id IS NULL`).get(id))?.n || 0,
      );
      poolMatchedUsers = Number(
        (await db.prepare(`SELECT COUNT(*) AS n FROM pool_entries WHERE session_id = ? AND matched_partner_id IS NOT NULL`).get(id))?.n || 0,
      );
    } catch {}

    const allPairs = Object.values(grouped);
    overview = {
      pairCount: pairs.length,
      unmatchedCount: unmatched,
      confirmedPairCount: allPairs.filter((g) => g.pairStatus === "confirmed").length,
      pendingPairCount: allPairs.filter((g) => g.pairStatus === "pending").length,
      declinedPairCount: allPairs.filter((g) => g.pairStatus === "declined").length,
      inPoolActiveCount: inPoolActive,
      poolMatchedPairCount: Math.floor(poolMatchedUsers / 2),
      pairs: allPairs.map((g) => ({
        nicknames: g.nicknames,
        score: g.score,
        pairStatus: g.pairStatus,
      })),
    };
  }

  let usageRows = [];
  try {
    usageRows = await db
      .prepare(
        `SELECT id, created_at, purpose, model, prompt_tokens, completion_tokens, total_tokens,
                estimated_cost_usd, success, error_message
         FROM ai_usage WHERE session_id = ? ORDER BY id DESC LIMIT 20`,
      )
      .all(id);
  } catch (err) {
    console.warn("org session ai_usage skipped:", err?.message || err);
  }

  res.json({
    session: await serializeSession(row),
    signupCount: await activeSignupCount(id),
    signupStats: {
      total: mappedSignups.length,
      surveyComplete: mappedSignups.filter((s) => s.surveyComplete).length,
      surveyIncomplete: mappedSignups.filter((s) => !s.surveyComplete).length,
    },
    signups: mappedSignups,
    overview,
    aiStatus: aiPublicStatus(),
    recentAiUsage: usageRows.map((u) => ({
      id: u.id,
      createdAt: u.created_at,
      purpose: u.purpose,
      model: u.model,
      promptTokens: u.prompt_tokens,
      completionTokens: u.completion_tokens,
      totalTokens: u.total_tokens,
      estimatedCostUsd: u.estimated_cost_usd,
      success: Boolean(u.success),
      statusLabel: u.success ? "成功" : "失败",
      errorMessage: u.error_message,
    })),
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
    const defaultMode = aiConfigured() && req.body?.mode === undefined ? "ai_assisted" : "deterministic";
    const mode = req.body?.mode === "ai_assisted" ? "ai_assisted" : req.body?.mode === "deterministic" ? "deterministic" : defaultMode;
    const out = await runSessionMatch(id, { actorId: req.user.id, auto: false, mode });
    const modeLabel = out.mode === "ai_assisted" ? "AI 深度语义辅助匹配" : "全局最大权确定性匹配";
    let message = `第一轮匹配已发布（${modeLabel}）！配对者可查看主页双向确认，未配对者已自动进入公共心动互选池。`;
    if (out.ai?.fallbackReason) message += ` 说明：${out.ai.fallbackReason}`;
    res.json({ ok: true, ...out, message });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
}));

/**
 * 截止第一轮确认：将超时仍处于 pending 未双向确认的组合自动转入公共心动互选池，防止一方失联耽误另一方。
 */
router.post("/sessions/:id/close-round1", asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const db = await getDb();
  const row = await db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(id);
  if (!row || row.status !== "published") {
    return res.status(400).json({ error: "仅已发布第一轮的场次可执行此操作" });
  }

  const pendingRows = await db
    .prepare(`SELECT user_id FROM match_results WHERE session_id = ? AND pair_status = 'pending'`)
    .all(id);
  const ts = nowIso();

  await withTransaction(db, async (tx) => {
    await tx
      .prepare(`UPDATE match_results SET pair_status = 'declined', decided_at = ? WHERE session_id = ? AND pair_status = 'pending'`)
      .run(ts, id);
    const ins = tx.prepare(
      `INSERT INTO pool_entries (session_id, user_id, source, entered_at)
       VALUES (?, ?, 'declined', ?)
       ON CONFLICT(session_id, user_id) DO NOTHING`,
    );
    for (const r of pendingRows) {
      await ins.run(id, r.user_id, ts);
    }
  });

  res.json({
    ok: true,
    movedUsers: pendingRows.length,
    message: `已将 ${pendingRows.length} 位超时未完成第一轮确认的同学自动转入本场「公共心动互选池」。`,
  });
}));

router.get("/usage", asyncHandler(async (req, res) => {
  const db = await getDb();
  const sessionId = req.query.sessionId ? Number(req.query.sessionId) : null;
  const params = [];
  let where = "";
  if (sessionId) {
    where = "WHERE session_id = ?";
    params.push(sessionId);
  }

  let rows = [];
  try {
    rows = await db
      .prepare(
        `SELECT id, created_at, session_id, actor_id, purpose, provider, model,
                prompt_tokens, completion_tokens, total_tokens, estimated_cost_usd,
                success, error_message, request_id
         FROM ai_usage ${where}
         ORDER BY id DESC LIMIT 200`,
      )
      .all(...params);
  } catch (err) {
    console.warn("org usage ai_usage skipped:", err?.message || err);
    return res.json({
      ai: aiPublicStatus(),
      costNote: "费用为按公开价目估算（美元），仅供参考，以服务商账单为准。",
      tableReady: false,
      note: "用量表尚未在数据库中创建（或当前数据库角色无建表权限）。匹配功能不受影响。",
      totals: { calls: 0, success: 0, failed: 0, totalTokens: 0, estimatedCostUsd: 0 },
      byDay: [],
      bySession: [],
      calls: [],
    });
  }

  const byDayMap = {};
  const bySessionMap = {};
  let totalCost = 0;
  let totalTokens = 0;
  let successCount = 0;
  let failCount = 0;

  for (const r of rows) {
    const day = String(r.created_at || "").slice(0, 10) || "unknown";
    byDayMap[day] ??= { day, calls: 0, success: 0, failed: 0, promptTokens: 0, completionTokens: 0, estimatedCostUsd: 0 };
    byDayMap[day].calls += 1;
    byDayMap[day].promptTokens += Number(r.prompt_tokens || 0);
    byDayMap[day].completionTokens += Number(r.completion_tokens || 0);
    byDayMap[day].estimatedCostUsd += Number(r.estimated_cost_usd || 0);
    if (r.success) byDayMap[day].success += 1;
    else byDayMap[day].failed += 1;

    const sid = r.session_id == null ? "none" : String(r.session_id);
    bySessionMap[sid] ??= { sessionId: r.session_id, calls: 0, success: 0, failed: 0, estimatedCostUsd: 0, totalTokens: 0 };
    bySessionMap[sid].calls += 1;
    bySessionMap[sid].estimatedCostUsd += Number(r.estimated_cost_usd || 0);
    bySessionMap[sid].totalTokens += Number(r.total_tokens || 0);
    if (r.success) bySessionMap[sid].success += 1;
    else bySessionMap[sid].failed += 1;

    totalCost += Number(r.estimated_cost_usd || 0);
    totalTokens += Number(r.total_tokens || 0);
    if (r.success) successCount += 1;
    else failCount += 1;
  }

  const sessionIds = [...new Set(rows.map((r) => r.session_id).filter(Boolean))];
  const titleMap = {};
  for (const sid of sessionIds) {
    const s = await db.prepare(`SELECT id, title FROM sessions WHERE id = ?`).get(sid);
    if (s) titleMap[s.id] = s.title;
  }

  const bySession = Object.values(bySessionMap).map((s) => ({
    ...s,
    sessionTitle: s.sessionId ? titleMap[s.sessionId] || `场次 #${s.sessionId}` : "未关联场次",
    estimatedCostUsd: Math.round(s.estimatedCostUsd * 1e8) / 1e8,
  }));

  const byDay = Object.values(byDayMap)
    .map((d) => ({ ...d, estimatedCostUsd: Math.round(d.estimatedCostUsd * 1e8) / 1e8 }))
    .sort((a, b) => (a.day < b.day ? 1 : -1));

  res.json({
    ai: aiPublicStatus(),
    costNote: "费用为按公开价目估算（美元），DeepSeek 等国产模型单场百人匹配通常不足 $0.05（约 ¥0.3 元）。",
    totals: {
      calls: rows.length,
      success: successCount,
      failed: failCount,
      totalTokens,
      estimatedCostUsd: Math.round(totalCost * 1e8) / 1e8,
    },
    byDay,
    bySession,
    calls: rows.map((r) => ({
      id: r.id,
      createdAt: r.created_at,
      sessionId: r.session_id,
      sessionTitle: r.session_id ? titleMap[r.session_id] || null : null,
      purpose: r.purpose,
      provider: r.provider,
      model: r.model,
      promptTokens: r.prompt_tokens,
      completionTokens: r.completion_tokens,
      totalTokens: r.total_tokens,
      estimatedCostUsd: r.estimated_cost_usd,
      success: Boolean(r.success),
      statusLabel: r.success ? "成功" : "失败",
      errorMessage: r.error_message,
      requestId: r.request_id,
    })),
  });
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
