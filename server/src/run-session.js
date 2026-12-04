import { getDb, nowIso, withTransaction } from "./db.js";
import { loadAnswers } from "./helpers.js";
import { runMatching } from "./match.js";
import { sendMail } from "./mail.js";

export async function gatherParticipants(sessionId) {
  const db = await getDb();
  const rows = await db
    .prepare(
      `SELECT u.* FROM session_signups s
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
      contact_type: u.contact_type,
      contact_value: u.contact_value,
      answers: await loadAnswers(u.id),
    });
  }
  return participants;
}

export async function runSessionMatch(sessionId, { actorId = null, auto = false, threshold = 50 } = {}) {
  const db = await getDb();
  const session = await db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(sessionId);
  if (!session) throw Object.assign(new Error("场次不存在"), { status: 404 });
  if (session.status === "cancelled") throw Object.assign(new Error("本场已取消"), { status: 400 });
  if (session.status === "published" && session.matched_at) {
    throw Object.assign(new Error("本场已经揭晓，不能重复匹配"), { status: 400 });
  }

  const participants = await gatherParticipants(sessionId);
  const result = runMatching(participants, { threshold });
  const ts = nowIso();

  await withTransaction(db, async (tx) => {
    await tx.prepare(`DELETE FROM match_results WHERE session_id = ?`).run(sessionId);
    const ins = tx.prepare(
      `INSERT INTO match_results (session_id, user_id, partner_id, pair_key, score, reason_text, topics_json, cautions_json, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const letter of result.letters) {
      await ins.run(
        sessionId,
        letter.userId,
        letter.partnerId,
        letter.pairKey,
        letter.score,
        letter.reasonText,
        JSON.stringify(letter.topics || []),
        JSON.stringify(letter.cautions || []),
        ts,
      );
    }
    await tx.prepare(`UPDATE sessions SET status = 'published', matched_at = ?, updated_at = ? WHERE id = ?`).run(ts, ts, sessionId);
  });

  for (const p of participants) {
    const letter = result.letters.find((l) => l.userId === p.id);
    const success = Boolean(letter?.partnerId);
    const body = success
      ? `你好，${p.nickname}。\n\n「${session.title}」已经揭晓。你有一封结果信，请登录松遇查看。\n\n松遇是独立校园项目，并非东南大学官方服务。`
      : `你好，${p.nickname}。\n\n「${session.title}」已经揭晓。这一场没有为你匹配到合适的人，结果信里写了说明。欢迎继续参加下一场。\n\n松遇是独立校园项目，并非东南大学官方服务。`;
    sendMail({
      to: p.email,
      subject: success ? `【松遇】${session.title} 结果已揭晓` : `【松遇】${session.title} 已揭晓`,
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
  };
}
