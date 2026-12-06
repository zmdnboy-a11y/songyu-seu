import { getDb, nowIso, withTransaction } from "./db.js";
import { loadAnswers } from "./helpers.js";
import { collectEligiblePairs, runMatching } from "./match.js";
import { suggestPreferredPairs } from "./ai-match.js";
import { aiConfigured } from "./ai.js";
import { sendMail } from "./mail.js";
import { emitMetric } from "./metrics.js";

export async function gatherParticipants(sessionId) {
  const db = await getDb();
  const rows = await db
    .prepare(
      `SELECT u.*, s.avoid_note FROM session_signups s
       JOIN users u ON u.id = s.user_id
       WHERE s.session_id = ? AND s.left_at IS NULL AND u.deleted_at IS NULL AND u.is_banned = 0`,
    )
    .all(sessionId);
  const participants = [];
  for (const u of rows) {
    participants.push({
      id: u.id,
      email: u.email,
      nickname: u.nickname,
      major: u.major,
      grade: u.grade,
      campus: u.campus,
      campus_pref: u.campus_pref || "any",
      bio: u.bio || "",
      ideal_type: u.ideal_type || "",
      mbti: u.mbti || "",
      height_cm: u.height_cm || null,
      hometown: u.hometown || "",
      avoid_note: u.avoid_note || "",
      contact_type: u.contact_type,
      contact_value: u.contact_value,
      answers: await loadAnswers(u.id),
    });
  }
  return participants;
}

/**
 * 执行第一轮批量匹配并开启「第一轮双向确认 + 公共心动互选池」：
 * - 第一轮匹配上的双方默认进入 pending 待确认（可查看对方主页简介照片，双方同意后解锁微信号；任一方选否则双双自动转入心动互选池）；
 * - 第一轮未匹配上的参与者立即自动进入本场「公共心动互选池」。
 * @param {number} sessionId
 * @param {{ actorId?: number|null, auto?: boolean, threshold?: number, mode?: 'deterministic'|'ai_assisted', autoConfirm?: boolean }} opts
 */
export async function runSessionMatch(
  sessionId,
  { actorId = null, auto = false, threshold = 50, mode = "deterministic", autoConfirm = false } = {},
) {
  const startedAt = performance.now();
  const db = await getDb();
  const session = await db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(sessionId);
  if (!session) throw Object.assign(new Error("场次不存在"), { status: 404 });
  if (session.status === "cancelled") throw Object.assign(new Error("本场已取消"), { status: 400 });
  if (session.status === "published" && session.matched_at) {
    throw Object.assign(new Error("本场第一轮已经发布，不能重复运算"), { status: 400 });
  }

  const requestedMode = mode === "ai_assisted" ? "ai_assisted" : "deterministic";
  let effectiveMode = "deterministic";
  let aiMeta = { usedAi: false, fallbackReason: null, model: null };

  const participants = await gatherParticipants(sessionId);
  let preferredPairs = null;
  let aiNotesByPair = {};

  if (requestedMode === "ai_assisted") {
    if (!aiConfigured()) {
      aiMeta.fallbackReason = "未配置 AI 密钥，已回退到全局最大权确定性匹配";
    } else {
      const { pairs } = collectEligiblePairs(participants, { threshold });
      const suggestion = await suggestPreferredPairs(participants, pairs, {
        sessionId,
        actorId,
        sessionTitle: session.title,
      });
      aiMeta = {
        usedAi: suggestion.usedAi,
        fallbackReason: suggestion.fallbackReason,
        model: suggestion.model || null,
      };
      if (suggestion.preferredPairs) {
        preferredPairs = suggestion.preferredPairs;
        aiNotesByPair = suggestion.aiNotesByPair || {};
        effectiveMode = "ai_assisted";
      } else if (!suggestion.fallbackReason) {
        effectiveMode = "ai_assisted";
      }
    }
  }

  const result = runMatching(participants, {
    threshold,
    preferredPairs: preferredPairs || undefined,
    aiNotesByPair,
  });
  const ts = nowIso();

  await withTransaction(db, async (tx) => {
    await tx.prepare(`DELETE FROM match_results WHERE session_id = ?`).run(sessionId);
    await tx.prepare(`DELETE FROM pool_entries WHERE session_id = ?`).run(sessionId);
    await tx.prepare(`DELETE FROM pool_choices WHERE session_id = ?`).run(sessionId);

    const insResult = tx.prepare(
      `INSERT INTO match_results (
        session_id, user_id, partner_id, pair_key, score, reason_text, topics_json, cautions_json,
        my_decision, pair_status, decided_at, published_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    const insPool = tx.prepare(
      `INSERT INTO pool_entries (session_id, user_id, source, entered_at)
       VALUES (?, ?, 'unmatched', ?)
       ON CONFLICT(session_id, user_id) DO NOTHING`,
    );

    for (const letter of result.letters) {
      const isMatched = Boolean(letter.partnerId);
      const myDecision = !isMatched ? "none" : autoConfirm ? "accepted" : "pending";
      const pairStatus = !isMatched ? "unmatched" : autoConfirm ? "confirmed" : "pending";
      const decidedAt = autoConfirm && isMatched ? ts : null;

      await insResult.run(
        sessionId,
        letter.userId,
        letter.partnerId,
        letter.pairKey,
        letter.score,
        letter.reasonText,
        JSON.stringify(letter.topics || []),
        JSON.stringify(letter.cautions || []),
        myDecision,
        pairStatus,
        decidedAt,
        ts,
      );

      if (!isMatched) {
        await insPool.run(sessionId, letter.userId, ts);
      }
    }

    await tx
      .prepare(`UPDATE sessions SET status = 'published', matched_at = ?, updated_at = ? WHERE id = ?`)
      .run(ts, ts, sessionId);
  });

  emitMetric("songyu.matching.completed", 1, { mode: effectiveMode, outcome: "success" });
  emitMetric("songyu.matching.pairs_count", result.pairCount, { mode: effectiveMode });
  emitMetric("songyu.matching.duration_ms", Math.round(performance.now() - startedAt), { mode: effectiveMode });

  for (const p of participants) {
    const letter = result.letters.find((l) => l.userId === p.id);
    const success = Boolean(letter?.partnerId);
    const body = success
      ? `你好，${p.nickname}。\n\n「${session.title}」第一轮匹配结果已发布！请登录松遇查看对方主页与匹配理由，并点击「同意匹配」确认解锁彼此微信号；若感觉不太合适选择「否」，你将自动进入本场公共心动互选池。\n\n松遇是独立校园项目，并非东南大学官方服务。`
      : `你好，${p.nickname}。\n\n「${session.title}」第一轮结果已发布，系统已为你自动开启本场「公共心动互选池」！现在登录即可浏览池内同学主页、随机滑卡并发起心动互选，双向心动立即解锁微信号。\n\n松遇是独立校园项目，并非东南大学官方服务。`;
    sendMail({
      to: p.email,
      subject: success ? `【松遇】${session.title} 第一轮匹配待你确认` : `【松遇】${session.title} 心动互选池已为你开启`,
      body,
    }).catch((err) => console.error("notify failed", err));
  }

  return {
    sessionId,
    auto,
    actorId,
    participantCount: participants.length,
    pairCount: result.pairCount,
    unmatchedCount: result.unmatchedCount,
    threshold: result.threshold,
    requestedMode,
    mode: effectiveMode,
    ai: aiMeta,
  };
}
