import { Router } from "express";
import { getDb, nowIso, withTransaction } from "../db.js";
import { requireAuth, asyncHandler } from "../middleware.js";
import { publicProfile, loadAnswers } from "../helpers.js";
import { maybeAdvanceSessions } from "../scheduler.js";
import { sendMail } from "../mail.js";
import { emitMetric } from "../metrics.js";

const router = Router();

function parseJson(s, fallback) {
  try {
    return JSON.parse(s);
  } catch {
    return fallback;
  }
}

async function serializeResult(row, viewerId) {
  const db = await getDb();
  const pairStatus = row.pair_status || (row.partner_id ? "confirmed" : "unmatched");
  const myDecision = row.my_decision || (row.partner_id ? "accepted" : "none");

  const poolEntry = await db
    .prepare(`SELECT * FROM pool_entries WHERE session_id = ? AND user_id = ?`)
    .get(row.session_id, viewerId);

  // Case 1: User already matched with someone in the Mutual Crush Pool!
  if (poolEntry?.matched_partner_id) {
    const poolPartner = await db.prepare(`SELECT * FROM users WHERE id = ?`).get(poolEntry.matched_partner_id);
    const partnerAnswers = poolPartner ? await loadAnswers(poolPartner.id) : null;
    return {
      id: row.id,
      sessionId: row.session_id,
      sessionTitle: row.title,
      publishedAt: poolEntry.matched_at || row.published_at,
      revealStartsAt: row.reveal_starts_at,
      status: "matched",
      roundStatus: "pool_matched",
      myDecision: "accepted",
      contactUnlocked: true,
      inPool: true,
      statusLabel: "心动互选成功 · 已解锁联系方式",
      score: null,
      reasonText: "你们在本场「公共心动互选池」中彼此选择了对方！双向奔赴最为难得，快复制下方联系方式打个招呼吧。",
      topics: ["聊聊刚才是对方主页里的哪句话或哪个标签吸引了你", "约一次轻松的东大食堂晚餐或校园散步"],
      cautions: ["若决定线下见面，请选人多的校园或公共场所，并把行程告诉信任的朋友。"],
      partner: publicProfile(poolPartner, { withContact: true, answers: partnerAnswers }),
      viewerId,
    };
  }

  // Case 2: Round 1 paired and confirmed by BOTH!
  if (row.partner_id && pairStatus === "confirmed") {
    const u = await db.prepare(`SELECT * FROM users WHERE id = ?`).get(row.partner_id);
    const partnerAnswers = u ? await loadAnswers(u.id) : null;
    return {
      id: row.id,
      sessionId: row.session_id,
      sessionTitle: row.title,
      publishedAt: row.published_at,
      revealStartsAt: row.reveal_starts_at,
      status: "matched",
      roundStatus: "confirmed",
      myDecision: "accepted",
      contactUnlocked: true,
      inPool: false,
      statusLabel: "匹配成功 · 双方已确认解锁联系方式",
      score: row.score,
      reasonText: row.reason_text,
      topics: parseJson(row.topics_json, []),
      cautions: parseJson(row.cautions_json, []),
      partner: publicProfile(u, { withContact: true, answers: partnerAnswers }),
      viewerId,
    };
  }

  // Case 3: Round 1 paired, waiting for mutual confirmation (hide contactValue!)
  if (row.partner_id && pairStatus === "pending") {
    const u = await db.prepare(`SELECT * FROM users WHERE id = ?`).get(row.partner_id);
    const partnerAnswers = u ? await loadAnswers(u.id) : null;
    return {
      id: row.id,
      sessionId: row.session_id,
      sessionTitle: row.title,
      publishedAt: row.published_at,
      revealStartsAt: row.reveal_starts_at,
      status: "matched",
      roundStatus: "pending",
      myDecision,
      contactUnlocked: false,
      inPool: false,
      statusLabel:
        myDecision === "accepted"
          ? "你已同意 · 等待对方确认后解锁微信号"
          : "第一轮匹配待确认 · 双方同意后解锁联系方式",
      score: row.score,
      reasonText: row.reason_text,
      topics: parseJson(row.topics_json, []),
      cautions: parseJson(row.cautions_json, []),
      partner: publicProfile(u, { withContact: false, answers: partnerAnswers }),
      viewerId,
    };
  }

  // Case 4: Either Round 1 unmatched OR Round 1 declined -> User is in the Public Mutual Crush Pool!
  return {
    id: row.id,
    sessionId: row.session_id,
    sessionTitle: row.title,
    publishedAt: row.published_at,
    revealStartsAt: row.reveal_starts_at,
    status: "unmatched",
    roundStatus: pairStatus === "declined" ? "declined" : "unmatched",
    myDecision,
    contactUnlocked: false,
    inPool: Boolean(poolEntry),
    statusLabel:
      pairStatus === "declined"
        ? "第一轮未达成双向确认 · 已进入公共心动互选池"
        : "已自动进入公共心动互选池",
    score: null,
    reasonText:
      pairStatus === "declined"
        ? "第一轮未能达成双向确认，不用遗憾——系统已为你自动开启本场「公共心动互选池」！现在即可前往互选池随机滑卡或点击头像查看同场单身同学主页。"
        : row.reason_text,
    topics: parseJson(row.topics_json, []),
    cautions: parseJson(row.cautions_json, []),
    partner: null,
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

/**
 * 第一轮双向确认接口：
 * decision = 'accept' -> 若对方也已 accept，则双方立即解锁微信号/联系方式！
 * decision = 'reject' -> 选择「否/不太合适」，双方第一轮配对解除并自动双双转入本场「公共心动互选池」！
 */
router.post("/:sessionId/respond", requireAuth, asyncHandler(async (req, res) => {
  const sessionId = Number(req.params.sessionId);
  const decision = String(req.body?.decision || "").trim();
  if (decision !== "accept" && decision !== "reject") {
    return res.status(400).json({ error: "请选择「同意匹配」或「不太合适（进入互选池）」" });
  }

  const db = await getDb();
  const session = await db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(sessionId);
  if (!session || session.status !== "published") {
    return res.status(404).json({ error: "场次不存在或尚未发布第一轮结果" });
  }

  const myRow = await db
    .prepare(`SELECT * FROM match_results WHERE session_id = ? AND user_id = ?`)
    .get(sessionId, req.user.id);
  if (!myRow || !myRow.partner_id) {
    return res.status(400).json({ error: "你当前没有待确认的第一轮匹配对象，可直接前往心动互选池" });
  }
  if (myRow.pair_status === "confirmed") {
    return res.status(400).json({ error: "你们已经完成双向确认并解锁联系方式啦" });
  }
  if (myRow.pair_status === "declined") {
    return res.status(400).json({ error: "第一轮配对已结束，请直接前往公共心动互选池" });
  }

  const partnerId = myRow.partner_id;
  const ts = nowIso();
  let finalPairStatus = "pending";

  await withTransaction(db, async (tx) => {
    const partnerRow = await tx
      .prepare(`SELECT * FROM match_results WHERE session_id = ? AND user_id = ?`)
      .get(sessionId, partnerId);

    if (decision === "accept") {
      const bothAccepted = partnerRow?.my_decision === "accepted";
      finalPairStatus = bothAccepted ? "confirmed" : "pending";
      await tx
        .prepare(`UPDATE match_results SET my_decision = 'accepted', pair_status = ?, decided_at = ? WHERE session_id = ? AND user_id = ?`)
        .run(finalPairStatus, ts, sessionId, req.user.id);
      if (bothAccepted) {
        await tx
          .prepare(`UPDATE match_results SET pair_status = 'confirmed' WHERE session_id = ? AND user_id = ?`)
          .run(sessionId, partnerId);
      }
    } else {
      // User chose 'reject' -> move BOTH users into the Public Mutual Crush Pool seamlessly
      finalPairStatus = "declined";
      await tx
        .prepare(`UPDATE match_results SET my_decision = 'rejected', pair_status = 'declined', decided_at = ? WHERE session_id = ? AND user_id = ?`)
        .run(ts, sessionId, req.user.id);
      await tx
        .prepare(`UPDATE match_results SET pair_status = 'declined' WHERE session_id = ? AND user_id = ?`)
        .run(sessionId, partnerId);

      const insPool = tx.prepare(
        `INSERT INTO pool_entries (session_id, user_id, source, entered_at)
         VALUES (?, ?, 'declined', ?)
         ON CONFLICT(session_id, user_id) DO NOTHING`,
      );
      await insPool.run(sessionId, req.user.id, ts);
      await insPool.run(sessionId, partnerId, ts);
    }
  });

  emitMetric("songyu.round1.decision", 1, { decision, pairStatus: finalPairStatus });

  if (finalPairStatus === "confirmed") {
    const partnerUser = await db.prepare(`SELECT * FROM users WHERE id = ?`).get(partnerId);
    for (const u of [req.user, partnerUser].filter(Boolean)) {
      sendMail({
        to: u.email,
        subject: `【松遇】${session.title} 双向确认成功，微信号已解锁！`,
        body: `你好，${u.nickname}。\n\n你们在「${session.title}」第一轮匹配中均选择了「同意」！对方的微信号/联系方式现已解锁，请登录松遇结果信页面查看。\n\n松遇是独立校园项目，并非东南大学官方服务。`,
      }).catch(() => {});
    }
  }

  const updatedRow = await db
    .prepare(
      `SELECT r.*, s.title, s.reveal_starts_at
       FROM match_results r JOIN sessions s ON s.id = r.session_id
       WHERE r.session_id = ? AND r.user_id = ?`,
    )
    .get(sessionId, req.user.id);

  res.json({
    ok: true,
    pairStatus: finalPairStatus,
    enteredPool: finalPairStatus === "declined",
    message:
      finalPairStatus === "confirmed"
        ? "🎉 双方均已确认同意！对方的联系方式已为你解锁！"
        : finalPairStatus === "declined"
          ? "已为你转入本场「公共心动互选池」，现在即可去浏览并选择心仪对象！"
          : "已记录你的同意意向！等待对方确认后，将自动解锁彼此的微信号。",
    result: await serializeResult(updatedRow, req.user.id),
  });
}));

export default router;
