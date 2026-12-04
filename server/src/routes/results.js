import { Router } from "express";
import { getDb } from "../db.js";
import { requireAuth, asyncHandler } from "../middleware.js";
import { publicProfile } from "../helpers.js";
import { maybeAdvanceSessions } from "../scheduler.js";

const router = Router();

function parseJson(s, fallback) {
  try {
    return JSON.parse(s);
  } catch {
    return fallback;
  }
}

async function serializeResult(row, viewerId) {
  const matched = Boolean(row.partner_id);
  let partner = null;
  if (matched) {
    const db = await getDb();
    const u = await db.prepare(`SELECT * FROM users WHERE id = ?`).get(row.partner_id);
    partner = publicProfile(u, { withContact: true });
  }
  return {
    id: row.id,
    sessionId: row.session_id,
    sessionTitle: row.title,
    publishedAt: row.published_at,
    revealStartsAt: row.reveal_starts_at,
    status: matched ? "matched" : "unmatched",
    statusLabel: matched ? "匹配成功" : "本场未匹配成功",
    score: row.score,
    reasonText: row.reason_text,
    topics: parseJson(row.topics_json, []),
    cautions: parseJson(row.cautions_json, []),
    partner,
    viewerId,
  };
}

router.get("/", requireAuth, asyncHandler(async (req, res) => {
  await maybeAdvanceSessions();
  const db = await getDb();
  const rows = await db
    .prepare(
      `SELECT r.*, s.title, s.reveal_starts_at
       FROM match_results r JOIN sessions s ON s.id = r.session_id
       WHERE r.user_id = ? AND s.status = 'published'
       ORDER BY r.published_at DESC`,
    )
    .all(req.user.id);
  const results = [];
  for (const r of rows) results.push(await serializeResult(r, req.user.id));
  res.json({ results });
}));

router.get("/:sessionId", requireAuth, asyncHandler(async (req, res) => {
  await maybeAdvanceSessions();
  const sessionId = Number(req.params.sessionId);
  const db = await getDb();
  const session = await db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(sessionId);
  if (!session) return res.status(404).json({ error: "场次不存在" });
  if (session.status !== "published") {
    return res.status(404).json({ error: "本场结果尚未揭晓" });
  }
  const row = await db
    .prepare(
      `SELECT r.*, s.title, s.reveal_starts_at
       FROM match_results r JOIN sessions s ON s.id = r.session_id
       WHERE r.session_id = ? AND r.user_id = ?`,
    )
    .get(sessionId, req.user.id);
  if (!row) return res.status(404).json({ error: "没有找到你的结果信。若你未报名本场，则不会有信件。" });
  res.json({ result: await serializeResult(row, req.user.id) });
}));

export default router;
