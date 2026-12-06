import { chatCompletion, aiConfigured } from "./ai.js";
import { pairKey } from "./match.js";

function anonymizeParticipant(p) {
  return {
    id: p.id,
    nickname: p.nickname,
    grade: p.grade,
    campus: p.campus,
    major: (p.major || "").slice(0, 30),
    mbti: p.mbti || "",
    heightCm: p.height_cm || null,
    hometown: (p.hometown || "").slice(0, 20),
    bio: (p.bio || "").slice(0, 160),
    idealType: (p.ideal_type || "").slice(0, 140),
    gender: p.answers?.q1?.value || null,
    intent: p.answers?.q3?.value || null,
    socialPace: p.answers?.q9?.value || null,
    interests: (Array.isArray(p.answers?.q20?.value) ? p.answers.q20.value : []).slice(0, 6),
    weekend: (Array.isArray(p.answers?.q17?.value) ? p.answers.q17.value : []).slice(0, 4),
    dealbreakers: (Array.isArray(p.answers?.q30?.value) ? p.answers.q30.value : []).slice(0, 3),
  };
}

/**
 * 调用国产大模型（DeepSeek / Kimi / 豆包 / 通义千问等）对候选配对进行深度语义评估：
 * 1. 分析双方个人简介（bio）与理想型描述（idealType）的潜在共鸣与互补性；
 * 2. 给出优先配对建议、语义加减分（aiBonus: -10 ~ +12）及专属推荐理由与东大校园破冰话题。
 * 绝不发送任何邮箱、微信号或隐私联系方式。
 */
export async function suggestPreferredPairs(participants, eligiblePairs, { sessionId, actorId, sessionTitle } = {}) {
  if (!aiConfigured()) return { preferredPairs: null, aiNotesByPair: {}, fallbackReason: "AI 未配置", usedAi: false };
  if (!eligiblePairs.length) return { preferredPairs: [], aiNotesByPair: {}, fallbackReason: null, usedAi: false };

  const byId = new Map(participants.map((p) => [p.id, p]));
  // Cap candidate pairs sent to LLM at top 60 to keep latency fast and token cost tiny
  const candidateSlice = eligiblePairs.slice(0, 60);
  const activeIds = new Set();
  for (const pr of candidateSlice) {
    activeIds.add(pr.a);
    activeIds.add(pr.b);
  }
  const peoplePayload = participants.filter((p) => activeIds.has(p.id)).map(anonymizeParticipant);
  const pairPayload = candidateSlice.map((p, index) => ({
    index,
    a: p.a,
    b: p.b,
    baseScore: p.score,
    aNickname: byId.get(p.a)?.nickname,
    bNickname: byId.get(p.b)?.nickname,
  }));

  const system = `你是东南大学校园交友项目「松遇」的首席 AI 匹配红娘。
你的任务是在已通过硬门槛过滤的「合格候选配对（eligiblePairs）」中，结合双方填写的个人简介（bio）、理想型描述（idealType）、MBTI、校区年级、周末偏好与性格慢热度，给出全局最优的配对建议与走心推荐语。

规则：
1. 只能从给定的 eligiblePairs 中选择配对，不可编造名单外的组合。
2. 请综合考虑「共同爱好共鸣」「性格冷热互补（避免两个极度慢热无话可说）」「本硕博年级与校区顺滑度」以及「一方简介恰好命中另一方理想型」。
3. 为你推荐的配对生成温暖真诚、不油腻的中文推荐理由 aiReason（50-100字，点出具体共鸣细节）和 2 条适合东大同学的破冰话题 aiTopics（25字内）。
4. aiBonus 为语义微调分（整数 -10 到 +12）。
5. 严格输出纯 JSON 对象，格式如下：
{"pairs":[{"a":1,"b":2,"aiBonus":6,"aiReason":"...","aiTopics":["...","..."]}]}`;

  const user = JSON.stringify(
    {
      sessionTitle: sessionTitle || "东南大学一周CP匹配",
      people: peoplePayload,
      eligiblePairs: pairPayload,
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
      temperature: 0.25,
      responseFormat: { type: "json_object" },
      sessionId,
      actorId,
      purpose: "match",
    });
    let parsed;
    try {
      parsed = JSON.parse(result.content);
    } catch {
      return { preferredPairs: null, aiNotesByPair: {}, fallbackReason: "AI 返回 JSON 无法解析，已回退确定性全局最优匹配", usedAi: true };
    }
    const allowed = new Set(eligiblePairs.map((p) => pairKey(p.a, p.b)));
    const preferred = [];
    const aiNotesByPair = {};
    const seen = new Set();

    for (const item of Array.isArray(parsed?.pairs) ? parsed.pairs : []) {
      const a = Number(item?.a);
      const b = Number(item?.b);
      if (!Number.isFinite(a) || !Number.isFinite(b) || a === b) continue;
      const k = pairKey(a, b);
      if (!allowed.has(k) || seen.has(k)) continue;
      seen.add(k);
      const aiBonus = Number.isFinite(Number(item?.aiBonus)) ? Number(item.aiBonus) : 0;
      preferred.push({ a, b, aiBonus });
      if (item?.aiReason || Array.isArray(item?.aiTopics)) {
        aiNotesByPair[k] = {
          reason: typeof item.aiReason === "string" ? item.aiReason.trim() : "",
          topics: Array.isArray(item.aiTopics) ? item.aiTopics.map((t) => String(t).trim()).filter(Boolean).slice(0, 3) : [],
        };
      }
    }
    return { preferredPairs: preferred, aiNotesByPair, fallbackReason: null, usedAi: true, model: result.model };
  } catch (err) {
    return {
      preferredPairs: null,
      aiNotesByPair: {},
      fallbackReason: err.message || "AI 调用失败",
      usedAi: true,
    };
  }
}
