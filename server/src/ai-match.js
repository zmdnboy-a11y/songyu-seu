import { chatCompletion, aiConfigured } from "./ai.js";
import { pairKey } from "./match.js";

function anonymizeParticipant(p) {
  return {
    id: p.id,
    nickname: p.nickname,
    grade: p.grade,
    campus: p.campus,
    major: (p.major || "").slice(0, 40),
    gender: p.answers?.q1?.value || null,
    intent: p.answers?.q3?.value || null,
    location: p.answers?.q8?.value || null,
    interests: (Array.isArray(p.answers?.q20?.value) ? p.answers.q20.value : []).slice(0, 6),
    weekend: (Array.isArray(p.answers?.q17?.value) ? p.answers.q17.value : []).slice(0, 4),
  };
}

/**
 * Ask an OpenAI-compatible model to suggest a pairing order among already-eligible pairs.
 * Returns preferredPairs [{a,b}] or null on failure / disabled.
 * Never sends emails or contact details.
 */
export async function suggestPreferredPairs(participants, eligiblePairs, { sessionId, actorId, sessionTitle } = {}) {
  if (!aiConfigured()) return { preferredPairs: null, fallbackReason: "AI 未配置", usedAi: false };
  if (!eligiblePairs.length) return { preferredPairs: [], fallbackReason: null, usedAi: false };

  const byId = new Map(participants.map((p) => [p.id, p]));
  const peoplePayload = participants.map(anonymizeParticipant);
  const pairPayload = eligiblePairs.map((p, index) => ({
    index,
    a: p.a,
    b: p.b,
    score: p.score,
    aNickname: byId.get(p.a)?.nickname,
    bNickname: byId.get(p.b)?.nickname,
  }));

  const system = `你是校园活动匹配助手。只能在给定的「合格候选配对」里做排序建议，不能发明新配对，不能降低硬条件。
输出严格 JSON：{"pairs":[{"a":number,"b":number},...]}。
pairs 按你认为应优先锁定的顺序排列；不必列出全部候选；未列出的将按分数补齐。
不要输出联系方式、邮箱或问卷原文。`;

  const user = JSON.stringify(
    {
      sessionTitle: sessionTitle || "",
      people: peoplePayload,
      eligiblePairs: pairPayload,
      instruction: "在合格候选中给出优先锁定顺序，兼顾分数与互补。",
    },
    null,
    0,
  );

  try {
    const result = await chatCompletion({
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature: 0.1,
      responseFormat: { type: "json_object" },
      sessionId,
      actorId,
      purpose: "match",
    });
    let parsed;
    try {
      parsed = JSON.parse(result.content);
    } catch {
      return { preferredPairs: null, fallbackReason: "AI 返回无法解析", usedAi: true };
    }
    const allowed = new Set(eligiblePairs.map((p) => pairKey(p.a, p.b)));
    const preferred = [];
    const seen = new Set();
    for (const item of Array.isArray(parsed?.pairs) ? parsed.pairs : []) {
      const a = Number(item?.a);
      const b = Number(item?.b);
      if (!Number.isFinite(a) || !Number.isFinite(b) || a === b) continue;
      const k = pairKey(a, b);
      if (!allowed.has(k) || seen.has(k)) continue;
      seen.add(k);
      preferred.push({ a, b });
    }
    return { preferredPairs: preferred, fallbackReason: null, usedAi: true, model: result.model };
  } catch (err) {
    return {
      preferredPairs: null,
      fallbackReason: err.message || "AI 调用失败",
      usedAi: true,
    };
  }
}
