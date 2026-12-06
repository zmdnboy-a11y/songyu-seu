import { Router } from "express";
import { getDb, nowIso, withTransaction } from "../db.js";
import { requireAuth, asyncHandler } from "../middleware.js";
import { loadAnswers, publicProfile, hasActiveSignup } from "../helpers.js";
import { pairwiseScore } from "../match.js";
import { maybeAdvanceSessions } from "../scheduler.js";
import { sendMail } from "../mail.js";
import { emitMetric } from "../metrics.js";

const router = Router();

function genderCompatible(meAnswers, otherAnswers) {
  const gA = meAnswers?.q1?.value;
  const wantA = meAnswers?.q2?.value;
  const gB = otherAnswers?.q1?.value;
  const wantB = otherAnswers?.q2?.value;
  if (!gA || !wantA || !gB || !wantB) return true;
  const accept = (want, g) => want === "男女均可" || want === g;
  return accept(wantA, gB) && accept(wantB, gA);
}

/**
 * 获取当前用户所有已揭晓且报名过的场次互选池概览。
 */
router.get("/sessions", requireAuth, asyncHandler(async (req, res) => {
  await maybeAdvanceSessions();
  const db = await getDb();
  const rows = await db
    .prepare(
      `SELECT s.*
       FROM sessions s
       JOIN session_signups su ON su.session_id = s.id
       WHERE su.user_id = ? AND su.left_at IS NULL AND s.status = 'published'
       ORDER BY s.reveal_starts_at DESC`,
    )
    .all(req.user.id);

  const sessions = [];
  for (const s of rows) {
    const entry = await db
      .prepare(`SELECT * FROM pool_entries WHERE session_id = ? AND user_id = ?`)
      .get(s.id, req.user.id);
    const r1 = await db
      .prepare(`SELECT pair_status, my_decision FROM match_results WHERE session_id = ? AND user_id = ?`)
      .get(s.id, req.user.id);
    const activeCountRow = await db
      .prepare(`SELECT COUNT(*) AS n FROM pool_entries WHERE session_id = ? AND matched_partner_id IS NULL`)
      .get(s.id);

    let userStage = "not_in_pool";
    if (entry?.matched_partner_id) userStage = "pool_matched";
    else if (entry) userStage = "in_pool";
    else if (r1?.pair_status === "pending") userStage = "round1_pending";
    else if (r1?.pair_status === "confirmed") userStage = "round1_confirmed";

    sessions.push({
      id: s.id,
      title: s.title,
      revealStartsAt: s.reveal_starts_at,
      revealEndsAt: s.reveal_ends_at,
      activePoolCount: Number(activeCountRow?.n || 0),
      userStage,
      myRound1Decision: r1?.my_decision || null,
    });
  }

  res.json({ sessions });
}));

/**
 * 获取指定场次的「公共心动互选池」实时候选人列表、谁对我心动、以及是否已互选成功。
 * 候选人资料每次实时读取 users 表最新头像、照片、简介与标签，用户修改个人主页立即同步生效！
 */
router.get("/:sessionId", requireAuth, asyncHandler(async (req, res) => {
  await maybeAdvanceSessions();
  const sessionId = Number(req.params.sessionId);
  const db = await getDb();

  const session = await db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(sessionId);
  if (!session || session.status !== "published") {
    return res.status(404).json({ error: "该场次尚未开启心动互选池" });
  }
  if (!(await hasActiveSignup(sessionId, req.user.id))) {
    return res.status(403).json({ error: "仅报名参加本场活动的同学可进入本场心动互选池" });
  }

  const myEntry = await db
    .prepare(`SELECT * FROM pool_entries WHERE session_id = ? AND user_id = ?`)
    .get(sessionId, req.user.id);

  if (!myEntry) {
    const r1 = await db
      .prepare(`SELECT pair_status, my_decision FROM match_results WHERE session_id = ? AND user_id = ?`)
      .get(sessionId, req.user.id);
    if (r1?.pair_status === "pending") {
      return res.json({
        session: { id: session.id, title: session.title },
        inPool: false,
        stage: "round1_pending",
        message: "你有一位第一轮 AI 匹配对象正在等待确认！请先前往「结果信」查看对方信息：若选择「同意」且对方也同意即可直接解锁微信号；若选择「不太合适（否）」，你将自动进入本公共互选池。",
        candidates: [],
        incomingLikes: [],
        mutualMatch: null,
      });
    }
    if (r1?.pair_status === "confirmed") {
      return res.json({
        session: { id: session.id, title: session.title },
        inPool: false,
        stage: "round1_confirmed",
        message: "恭喜！你已在第一轮与匹配对象完成双向确认并解锁联系方式，无需再进入公共互选池。",
        candidates: [],
        incomingLikes: [],
        mutualMatch: null,
      });
    }
  }

  // If user already locked a mutual match in the pool, return their unlocked partner card!
  if (myEntry?.matched_partner_id) {
    const partnerRow = await db.prepare(`SELECT * FROM users WHERE id = ?`).get(myEntry.matched_partner_id);
    const partnerAnswers = partnerRow ? await loadAnswers(partnerRow.id) : null;
    const theirChoice = await db
      .prepare(`SELECT greeting FROM pool_choices WHERE session_id = ? AND from_user_id = ? AND to_user_id = ?`)
      .get(sessionId, myEntry.matched_partner_id, req.user.id);
    return res.json({
      session: { id: session.id, title: session.title },
      inPool: true,
      stage: "pool_matched",
      mutualMatch: {
        matchedAt: myEntry.matched_at,
        greeting: theirChoice?.greeting || "",
        partner: publicProfile(partnerRow, { withContact: true, answers: partnerAnswers }),
      },
      candidates: [],
      incomingLikes: [],
    });
  }

  const meAnswers = await loadAnswers(req.user.id);
  const meParticipant = { ...req.user, answers: meAnswers };

  const poolUsers = await db
    .prepare(
      `SELECT u.*, pe.entered_at, pe.source
       FROM pool_entries pe
       JOIN users u ON u.id = pe.user_id
       WHERE pe.session_id = ?
         AND pe.user_id != ?
         AND pe.matched_partner_id IS NULL
         AND u.deleted_at IS NULL
         AND u.is_banned = 0
       ORDER BY pe.entered_at DESC`,
    )
    .all(sessionId, req.user.id);

  const myChoicesRows = await db
    .prepare(`SELECT to_user_id, action, greeting FROM pool_choices WHERE session_id = ? AND from_user_id = ?`)
    .all(sessionId, req.user.id);
  const myChoiceMap = new Map(myChoicesRows.map((c) => [c.to_user_id, c]));

  const incomingRows = await db
    .prepare(`SELECT from_user_id, greeting, updated_at FROM pool_choices WHERE session_id = ? AND to_user_id = ? AND action = 'like'`)
    .all(sessionId, req.user.id);
  const incomingMap = new Map(incomingRows.map((c) => [c.from_user_id, c]));

  const candidates = [];
  for (const u of poolUsers) {
    const uAnswers = await loadAnswers(u.id);
    if (!genderCompatible(meAnswers, uAnswers)) continue;

    const otherParticipant = { ...u, answers: uAnswers };
    const scored = pairwiseScore(meParticipant, otherParticipant);
    // Even if strict age range didn't match in Round 1, in the public pool we still allow viewing compatible-gender peers with a soft score
    const compatScore = scored.eligible ? scored.score : 60;
    const myChoice = myChoiceMap.get(u.id);
    const incoming = incomingMap.get(u.id);

    candidates.push({
      ...publicProfile(u, { withContact: false, answers: uAnswers }),
      compatibilityScore: compatScore,
      myAction: myChoice?.action || null,
      myGreeting: myChoice?.greeting || "",
      likedMe: Boolean(incoming),
      theirGreeting: incoming?.greeting || "",
    });
  }

  // Sort: people who liked me first, then unviewed by score desc, then already liked/passed
  candidates.sort((a, b) => {
    if (a.likedMe !== b.likedMe) return a.likedMe ? -1 : 1;
    const aUnseen = !a.myAction ? 1 : 0;
    const bUnseen = !b.myAction ? 1 : 0;
    if (aUnseen !== bUnseen) return bUnseen - aUnseen;
    return (b.compatibilityScore || 0) - (a.compatibilityScore || 0);
  });

  const incomingLikes = candidates.filter((c) => c.likedMe);

  res.json({
    session: { id: session.id, title: session.title },
    inPool: true,
    stage: "in_pool",
    mutualMatch: null,
    incomingLikes,
    candidates,
    stats: {
      totalCandidates: candidates.length,
      unseenCount: candidates.filter((c) => !c.myAction).length,
      myLikesCount: candidates.filter((c) => c.myAction === "like").length,
      likedMeCount: incomingLikes.length,
    },
  });
}));

/**
 * 在心动互选池对某位候选人发起「心动（like）」或「跳过（pass）」：
 * 若双方均点了 like，立即达成双向互选并向彼此解锁微信号/联系方式！
 */
router.post("/:sessionId/choice", requireAuth, asyncHandler(async (req, res) => {
  const sessionId = Number(req.params.sessionId);
  const targetUserId = Number(req.body?.targetUserId);
  const action = String(req.body?.action || "").trim();
  const greeting = String(req.body?.greeting || "").trim().slice(0, 50);

  if (!Number.isInteger(targetUserId) || targetUserId === req.user.id) {
    return res.status(400).json({ error: "目标用户无效" });
  }
  if (!["like", "pass"].includes(action)) {
    return res.status(400).json({ error: "操作类型须为 like 或 pass" });
  }

  const db = await getDb();
  const session = await db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(sessionId);
  if (!session || session.status !== "published") {
    return res.status(404).json({ error: "本场心动互选池尚未开启" });
  }

  const myEntry = await db
    .prepare(`SELECT * FROM pool_entries WHERE session_id = ? AND user_id = ?`)
    .get(sessionId, req.user.id);
  if (!myEntry) {
    return res.status(403).json({ error: "你当前不在本场公共心动互选池中" });
  }
  if (myEntry.matched_partner_id) {
    return res.status(400).json({ error: "你已在本场互选池配对成功，无法继续发起新选择" });
  }

  const targetEntry = await db
    .prepare(`SELECT * FROM pool_entries WHERE session_id = ? AND user_id = ?`)
    .get(sessionId, targetUserId);
  if (!targetEntry || targetEntry.matched_partner_id) {
    return res.status(400).json({ error: "对方刚与其他同学完成互选或不在互选池中，请刷新看看其他同学" });
  }

  const ts = nowIso();
  let isMutual = false;

  await withTransaction(db, async (tx) => {
    await tx
      .prepare(
        `INSERT INTO pool_choices (session_id, from_user_id, to_user_id, action, greeting, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(session_id, from_user_id, to_user_id) DO UPDATE SET
           action = excluded.action,
           greeting = excluded.greeting,
           updated_at = excluded.updated_at`,
      )
      .run(sessionId, req.user.id, targetUserId, action, greeting, ts, ts);

    if (action === "like") {
      const reverse = await tx
        .prepare(
          `SELECT * FROM pool_choices WHERE session_id = ? AND from_user_id = ? AND to_user_id = ? AND action = 'like'`,
        )
        .get(sessionId, targetUserId, req.user.id);
      if (reverse) {
        isMutual = true;
        await tx
          .prepare(`UPDATE pool_entries SET matched_partner_id = ?, matched_at = ? WHERE session_id = ? AND user_id = ?`)
          .run(targetUserId, ts, sessionId, req.user.id);
        await tx
          .prepare(`UPDATE pool_entries SET matched_partner_id = ?, matched_at = ? WHERE session_id = ? AND user_id = ?`)
          .run(req.user.id, ts, sessionId, targetUserId);
      }
    }
  });

  emitMetric("songyu.pool.choice", 1, { action, mutual: isMutual ? "true" : "false" });

  if (isMutual) {
    const targetUser = await db.prepare(`SELECT * FROM users WHERE id = ?`).get(targetUserId);
    const targetAnswers = targetUser ? await loadAnswers(targetUser.id) : null;
    for (const u of [req.user, targetUser].filter(Boolean)) {
      sendMail({
        to: u.email,
        subject: `【松遇】${session.title} 心动互选成功，微信号已解锁！`,
        body: `你好，${u.nickname}。\n\n恭喜！你在「${session.title}」公共心动互选池中达成了双向互选，对方的联系方式现已解锁，请登录松遇查看。\n\n松遇是独立校园项目，并非东南大学官方服务。`,
      }).catch(() => {});
    }
    return res.json({
      ok: true,
      mutual: true,
      partner: publicProfile(targetUser, { withContact: true, answers: targetAnswers }),
      message: "🎉 双向心动互选成功！已立即为你们解锁彼此的微信号/联系方式！",
    });
  }

  res.json({
    ok: true,
    mutual: false,
    message: action === "like" ? "💗 心动信号已送达！对方若也选择你，将立即双向解锁微信号。" : "已跳过，继续看看下一位同学吧。",
  });
}));

export default router;
