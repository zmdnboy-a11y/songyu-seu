import { buildLetter } from "./letters.js";

export const DEFAULT_THRESHOLD = 50;

function asList(v) {
  return Array.isArray(v) ? v : [];
}

function jaccard(a, b) {
  const A = new Set(asList(a));
  const B = new Set(asList(b));
  if (!A.size && !B.size) return 0.5;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter += 1;
  const union = new Set([...A, ...B]).size;
  return union ? inter / union : 0;
}

function overlapList(a, b) {
  const B = new Set(asList(b));
  return asList(a).filter((x) => B.has(x));
}

function likertSim(a, b) {
  const na = Number(a);
  const nb = Number(b);
  if (!Number.isFinite(na) || !Number.isFinite(nb)) return 0.55;
  return 1 - Math.abs(na - nb) / 6;
}

function genderOk(a, b) {
  const wantA = a.answers?.q2?.value;
  const wantB = b.answers?.q2?.value;
  const gA = a.answers?.q1?.value;
  const gB = b.answers?.q1?.value;
  if (!wantA || !wantB || !gA || !gB) return false;
  const accept = (want, gender) => want === "男女均可" || want === gender;
  return accept(wantA, gB) && accept(wantB, gA);
}

function ageOk(a, b) {
  const ageA = Number(a.answers?.q6?.value);
  const ageB = Number(b.answers?.q6?.value);
  if (!Number.isInteger(ageA) || !Number.isInteger(ageB)) return false;
  if (ageA < 18 || ageB < 18) return false;
  const rangeOk = (range, age) => {
    if (!range || range.unlimited) return true;
    const min = Number(range.min);
    const max = Number(range.max);
    if (!Number.isInteger(min) || !Number.isInteger(max)) return true;
    return age >= min && age <= max;
  };
  return rangeOk(a.answers?.q7?.value, ageB) && rangeOk(b.answers?.q7?.value, ageA);
}

function resolveCampus(p) {
  return p.campus || p.answers?.q5?.value || "";
}

function campusHardOk(a, b) {
  const cA = resolveCampus(a);
  const cB = resolveCampus(b);
  if (!cA || !cB) return true;
  if (cA === cB || cA === "多个校区往返" || cB === "多个校区往返") return true;
  if (a.campus_pref === "same_only" || b.campus_pref === "same_only") return false;
  return true;
}

function avoidNoteHit(a, b) {
  const checkOne = (self, other) => {
    const raw = String(self.avoid_note || "").trim();
    if (!raw) return false;
    const tokens = raw.split(/[,，、;\s]+/).map((s) => s.trim()).filter((s) => s.length >= 2);
    for (const t of tokens) {
      if (t === "同专业" && self.major && other.major && self.major === other.major) return true;
      if (other.nickname && other.nickname.includes(t)) return true;
    }
    return false;
  };
  return checkOne(a, b) || checkOne(b, a);
}

export function hardFilter(a, b) {
  if (a.id === b.id) return { ok: false, reason: "不能与自己匹配" };
  if (!genderOk(a, b)) return { ok: false, reason: "性别意向不一致" };
  if (!ageOk(a, b)) return { ok: false, reason: "年龄不在对方可接受范围内" };
  if (!campusHardOk(a, b)) return { ok: false, reason: "一方设置了仅限同校区匹配" };
  if (avoidNoteHit(a, b)) return { ok: false, reason: "命中报名避嫌备注" };
  return { ok: true, reason: null };
}

function importanceFactor(a, b, id) {
  const marked = Boolean(a.answers?.[id]?.is_important || b.answers?.[id]?.is_important);
  return marked ? 1.8 : 1;
}

function intentScore(a, b) {
  const x = a.answers?.q3?.value;
  const y = b.answers?.q3?.value;
  if (!x || !y) return 0.5;
  if (x === y) return 1;
  const set = new Set([x, y]);
  if (set.has("寻找认真恋爱对象") && set.has("先认真认识，再决定是否发展关系")) return 0.82;
  if (set.has("先认真认识，再决定是否发展关系") && set.has("寻找高质量新朋友")) return 0.6;
  return 0.25;
}

function campusScore(a, b) {
  const x = resolveCampus(a);
  const y = resolveCampus(b);
  if (!x || !y) return 0.5;
  if (x === y) return 1;
  if (x === "多个校区往返" || y === "多个校区往返") return 0.72;
  if (a.campus_pref === "same_first" || b.campus_pref === "same_first") return 0.35;
  return 0.5;
}

function gradeRank(grade = "") {
  if (grade.startsWith("本科一")) return 1;
  if (grade.startsWith("本科二")) return 2;
  if (grade.startsWith("本科三")) return 3;
  if (grade.startsWith("本科四") || grade.startsWith("本科五")) return 4;
  if (grade.startsWith("硕士一")) return 5;
  if (grade.startsWith("硕士二") || grade.startsWith("硕士三")) return 6;
  if (grade.startsWith("博士")) return 7;
  if (grade.startsWith("已毕业")) return 7;
  return null;
}

function gradeStageScore(a, b) {
  const rA = gradeRank(a.grade);
  const rB = gradeRank(b.grade);
  if (rA == null || rB == null) return 0.7;
  const diff = Math.abs(rA - rB);
  if (diff <= 1) return 1;
  if (diff === 2) return 0.82;
  if (diff === 3) return 0.6;
  return 0.38;
}

function meetingScore(a, b) {
  const opts = ["几乎每天", "一周两三次", "一周一次", "两周或更久一次"];
  const ia = opts.indexOf(a.answers?.q18?.value);
  const ib = opts.indexOf(b.answers?.q18?.value);
  if (ia < 0 || ib < 0) return 0.55;
  const d = Math.abs(ia - ib);
  if (d === 0) return 1;
  if (d === 1) return 0.75;
  if (d === 2) return 0.4;
  return 0.2;
}

function smokingScore(a, b) {
  const x = a.answers?.q21?.value || "";
  const y = b.answers?.q21?.value || "";
  if (!x || !y) return 0.7;
  const strict = "自己从不吸烟，也更希望对方不吸";
  const smokes = (v) => v.includes("自己偶尔吸");
  if ((x === strict && smokes(y)) || (y === strict && smokes(x))) return 0.08;
  if (x === y) return 1;
  return 0.75;
}

function socialPaceScore(a, b) {
  // q9: 1 = 主动热情, 7 = 慢热内敛. 两个都极度慢热(>=6)破冰稍难，适度相近或温和互补(3-5)最佳
  const x = Number(a.answers?.q9?.value);
  const y = Number(b.answers?.q9?.value);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return 0.65;
  if (x >= 6 && y >= 6) return 0.55;
  const d = Math.abs(x - y);
  if (d <= 2) return 0.92;
  if (d <= 4) return 0.78; // 一主动一慢热互补
  return 0.6;
}

function textKeywordResonance(a, b) {
  const tokenize = (s) => {
    const clean = String(s || "").toLowerCase();
    const words = clean.match(/[\u4e00-\u9fa5]{2,4}|[a-z]{3,10}/g) || [];
    return new Set(words);
  };
  const selfA = tokenize(`${a.bio || ""} ${a.major || ""} ${a.mbti || ""} ${a.hometown || ""}`);
  const selfB = tokenize(`${b.bio || ""} ${b.major || ""} ${b.mbti || ""} ${b.hometown || ""}`);
  const idealA = tokenize(a.ideal_type || "");
  const idealB = tokenize(b.ideal_type || "");

  if (!selfA.size && !selfB.size && !idealA.size && !idealB.size) return 0.65;

  let hits = 0;
  for (const w of idealA) if (selfB.has(w)) hits += 1;
  for (const w of idealB) if (selfA.has(w)) hits += 1;
  for (const w of selfA) if (selfB.has(w)) hits += 0.5;
  if (a.hometown && b.hometown && a.hometown.slice(0, 2) === b.hometown.slice(0, 2)) hits += 1.5;

  return Math.min(1, 0.55 + hits * 0.12);
}

/**
 * 对称评分 0–100（兼容 1.0 历史问卷与 2.0 精简 12 题 + 个人主页文本特征）。
 */
export function pairwiseScore(a, b) {
  const filt = hardFilter(a, b);
  if (!filt.ok) {
    return { eligible: false, reason: filt.reason, score: 0, parts: {}, breakdown: [] };
  }

  const parts = {
    intent: { weight: 14, raw: intentScore(a, b), q: "q3" },
    campus: { weight: 10, raw: campusScore(a, b), q: "q5" },
    gradeStage: { weight: 8, raw: gradeStageScore(a, b), q: "q4" },
    weekend: { weight: 12, raw: jaccard(a.answers?.q17?.value, b.answers?.q17?.value), q: "q17" },
    interests: { weight: 15, raw: jaccard(a.answers?.q20?.value, b.answers?.q20?.value), q: "q20" },
    meeting: { weight: 8, raw: meetingScore(a, b), q: "q18" },
    socialPace: { weight: 8, raw: socialPaceScore(a, b), q: "q9" },
    conflict: { weight: 8, raw: likertSim(a.answers?.q23?.value, b.answers?.q23?.value), q: "q23" },
    smoking: { weight: 7, raw: smokingScore(a, b), q: "q21" },
    dealbreakers: { weight: 5, raw: Math.max(0.5, jaccard(a.answers?.q30?.value, b.answers?.q30?.value)), q: "q30" },
    profileResonance: { weight: 5, raw: textKeywordResonance(a, b), q: "profile" },
  };

  let weighted = 0;
  let denom = 0;
  const breakdown = [];
  for (const [key, part] of Object.entries(parts)) {
    const factor = part.q === "profile" ? 1 : importanceFactor(a, b, part.q);
    const w = part.weight * factor;
    weighted += part.raw * w;
    denom += w;
    breakdown.push({ key, raw: part.raw, weight: w });
  }
  const score = Math.max(0, Math.min(100, Math.round((weighted / denom) * 100)));
  return { eligible: true, reason: null, score, parts, breakdown };
}

function pairInsights(a, b) {
  const sharedInterests = overlapList(a.answers?.q20?.value, b.answers?.q20?.value);
  const sharedWeekend = overlapList(a.answers?.q17?.value, b.answers?.q17?.value);
  const sharedHeart = overlapList(a.answers?.q13?.value, b.answers?.q13?.value);
  const sharedTraitsWanted = overlapList(a.answers?.q11?.value, b.answers?.q11?.value);
  const aSeesInB = overlapList(a.answers?.q11?.value, b.answers?.q12?.value);
  const bSeesInA = overlapList(b.answers?.q11?.value, a.answers?.q12?.value);
  const sharedDeal = overlapList(a.answers?.q30?.value, b.answers?.q30?.value);
  const cA = resolveCampus(a);
  const cB = resolveCampus(b);
  return {
    sharedInterests,
    sharedWeekend,
    sharedHeart,
    sharedTraitsWanted,
    aSeesInB,
    bSeesInA,
    sameCampus: Boolean(cA && cA === cB),
    campuses: [cA, cB],
    locations: [a.answers?.q8?.value, b.answers?.q8?.value],
    intents: [a.answers?.q3?.value, b.answers?.q3?.value],
    sleepDiff: Math.abs(Number(a.answers?.q15?.value || 4) - Number(b.answers?.q15?.value || 4)),
    spaceDiff: Math.abs(Number(a.answers?.q19?.value || 4) - Number(b.answers?.q19?.value || 4)),
    messageDiff: Math.abs(Number(a.answers?.q22?.value || 4) - Number(b.answers?.q22?.value || 4)),
    conflictDiff: Math.abs(Number(a.answers?.q23?.value || 4) - Number(b.answers?.q23?.value || 4)),
    marriageDiff: Math.abs(Number(a.answers?.q28?.value || 4) - Number(b.answers?.q28?.value || 4)),
    meeting: [a.answers?.q18?.value, b.answers?.q18?.value],
    smoking: [a.answers?.q21?.value, b.answers?.q21?.value],
    sharedDeal,
  };
}

/** Collect eligible pairs (hard filter + score >= threshold), sorted by score desc. */
export function collectEligiblePairs(participants, { threshold = DEFAULT_THRESHOLD } = {}) {
  const people = participants.filter((p) => p && p.id != null);
  const pairs = [];
  for (let i = 0; i < people.length; i += 1) {
    for (let j = i + 1; j < people.length; j += 1) {
      const res = pairwiseScore(people[i], people[j]);
      if (!res.eligible || res.score < threshold) continue;
      pairs.push({
        a: people[i].id,
        b: people[j].id,
        score: res.score,
        parts: res.parts,
        insights: pairInsights(people[i], people[j]),
      });
    }
  }
  pairs.sort((x, y) => y.score - x.score || String(x.a).localeCompare(String(y.a)));
  return { people, pairs };
}

/**
 * 全局最大权匹配优化器（替代纯贪心算法）：
 * 1. 先按权重降序构建初始解；
 * 2. 通过增广路径（free1 - u == v - free2）消除“前排抢位导致后排无辜轮空”；
 * 3. 通过四角交换（u1 == v1, u2 == v2 -> u1-u2 + v1-v2）提升全场总契合度之和。
 */
export function lockPairsFromOrdered(orderedPairs, people) {
  const edgeMap = new Map();
  const adj = new Map();
  const n = orderedPairs.length;

  orderedPairs.forEach((p, idx) => {
    const k = pairKey(p.a, p.b);
    // Preserve explicit preferredPairs ordering priority while optimizing total welfare
    const priorityBoost = Math.max(0, (n - idx) * 0.01);
    const weight = 200 + Number(p.score || 0) + priorityBoost;
    const item = { ...p, _weight: weight };
    edgeMap.set(k, item);
    if (!adj.has(p.a)) adj.set(p.a, []);
    if (!adj.has(p.b)) adj.set(p.b, []);
    adj.get(p.a).push(p.b);
    adj.get(p.b).push(p.a);
  });

  // Step 1: Greedy seed
  const partnerOf = new Map();
  for (const p of orderedPairs) {
    if (partnerOf.has(p.a) || partnerOf.has(p.b)) continue;
    partnerOf.set(p.a, p.b);
    partnerOf.set(p.b, p.a);
  }

  // Step 2: Augmenting path (length 3: freeX - u == v - freeY) + 2-pair swap optimization
  let improved = true;
  let guard = 0;
  while (improved && guard < 40) {
    improved = false;
    guard += 1;

    // 2a: Try 3-edge augmenting paths to rescue unmatched people and boost total welfare
    const currentPairs = [];
    for (const [u, v] of partnerOf.entries()) {
      if (u < v) currentPairs.push([u, v]);
    }

    for (const [u, v] of currentPairs) {
      if (partnerOf.get(u) !== v) continue;
      const curEdge = edgeMap.get(pairKey(u, v));
      if (!curEdge) continue;

      const freeForU = (adj.get(u) || []).filter((x) => !partnerOf.has(x));
      const freeForV = (adj.get(v) || []).filter((y) => !partnerOf.has(y));
      let bestGain = 0;
      let bestChoice = null;

      for (const x of freeForU) {
        for (const y of freeForV) {
          if (x === y) continue;
          const e1 = edgeMap.get(pairKey(u, x));
          const e2 = edgeMap.get(pairKey(v, y));
          if (!e1 || !e2) continue;
          const gain = e1._weight + e2._weight - curEdge._weight;
          if (gain > bestGain) {
            bestGain = gain;
            bestChoice = [x, y];
          }
        }
      }

      if (bestChoice) {
        const [x, y] = bestChoice;
        partnerOf.set(u, x);
        partnerOf.set(x, u);
        partnerOf.set(v, y);
        partnerOf.set(y, v);
        improved = true;
      }
    }

    // 2b: Try 2-pair partner swaps if total compatibility score increases
    const pairsNow = [];
    for (const [u, v] of partnerOf.entries()) {
      if (u < v) pairsNow.push([u, v]);
    }
    for (let i = 0; i < pairsNow.length; i += 1) {
      for (let j = i + 1; j < pairsNow.length; j += 1) {
        const [u1, v1] = pairsNow[i];
        const [u2, v2] = pairsNow[j];
        if (partnerOf.get(u1) !== v1 || partnerOf.get(u2) !== v2) continue;
        const baseW =
          (edgeMap.get(pairKey(u1, v1))?._weight || 0) + (edgeMap.get(pairKey(u2, v2))?._weight || 0);

        const alt1A = edgeMap.get(pairKey(u1, u2));
        const alt1B = edgeMap.get(pairKey(v1, v2));
        if (alt1A && alt1B && alt1A._weight + alt1B._weight > baseW + 0.5) {
          partnerOf.set(u1, u2);
          partnerOf.set(u2, u1);
          partnerOf.set(v1, v2);
          partnerOf.set(v2, v1);
          improved = true;
          continue;
        }

        const alt2A = edgeMap.get(pairKey(u1, v2));
        const alt2B = edgeMap.get(pairKey(v1, u2));
        if (alt2A && alt2B && alt2A._weight + alt2B._weight > baseW + 0.5) {
          partnerOf.set(u1, v2);
          partnerOf.set(v2, u1);
          partnerOf.set(v1, u2);
          partnerOf.set(u2, v1);
          improved = true;
        }
      }
    }
  }

  const matched = [];
  const taken = new Set();
  for (const [u, v] of partnerOf.entries()) {
    if (taken.has(u) || taken.has(v)) continue;
    const edge = edgeMap.get(pairKey(u, v));
    if (!edge) continue;
    const { _weight, ...cleanEdge } = edge;
    void _weight;
    matched.push(cleanEdge);
    taken.add(u);
    taken.add(v);
  }
  matched.sort((x, y) => y.score - x.score || String(x.a).localeCompare(String(y.a)));
  const unmatched = people.filter((p) => !taken.has(p.id)).map((p) => p.id);
  return { matched, unmatched, taken };
}

export function buildMatchLetters(people, matched, unmatched, threshold, { aiNotesByPair = {} } = {}) {
  const byId = new Map(people.map((p) => [p.id, p]));
  const letters = [];
  for (const p of matched) {
    const pk = pairKey(p.a, p.b);
    const aiNote = aiNotesByPair[pk] || null;
    const letter = buildLetter({
      kind: "matched",
      self: byId.get(p.a),
      partner: byId.get(p.b),
      score: p.score,
      insights: p.insights,
      aiNote,
    });
    const letterRev = buildLetter({
      kind: "matched",
      self: byId.get(p.b),
      partner: byId.get(p.a),
      score: p.score,
      insights: {
        ...p.insights,
        aSeesInB: p.insights.bSeesInA,
        bSeesInA: p.insights.aSeesInB,
      },
      aiNote,
    });
    letters.push({ userId: p.a, partnerId: p.b, pairKey: pk, score: p.score, ...letter });
    letters.push({ userId: p.b, partnerId: p.a, pairKey: pk, score: p.score, ...letterRev });
  }
  for (const id of unmatched) {
    const person = byId.get(id);
    const eligibleCount = people.filter((o) => o.id !== id && hardFilter(person, o).ok).length;
    const letter = buildLetter({ kind: "unmatched", self: person, eligibleCount, poolSize: people.length });
    letters.push({ userId: id, partnerId: null, pairKey: null, score: null, ...letter });
  }
  return {
    threshold,
    pairCount: matched.length,
    unmatchedCount: unmatched.length,
    matched,
    unmatched,
    letters,
  };
}

export function reorderPairs(eligiblePairs, preferred = []) {
  const keyOf = (a, b) => pairKey(a, b);
  const map = new Map(eligiblePairs.map((p) => [keyOf(p.a, p.b), p]));
  const used = new Set();
  const ordered = [];
  for (const pref of preferred) {
    const k = keyOf(pref.a, pref.b);
    const hit = map.get(k);
    if (!hit || used.has(k)) continue;
    const bonus = Number.isFinite(Number(pref.aiBonus)) ? Math.max(-10, Math.min(12, Number(pref.aiBonus))) : 0;
    const adjustedScore = Math.max(0, Math.min(100, Math.round(hit.score + bonus)));
    ordered.push({ ...hit, score: adjustedScore });
    used.add(k);
  }
  for (const p of eligiblePairs) {
    const k = keyOf(p.a, p.b);
    if (used.has(k)) continue;
    ordered.push(p);
  }
  return ordered;
}

export function runMatching(
  participants,
  { threshold = DEFAULT_THRESHOLD, preferredPairs = null, aiNotesByPair = {} } = {},
) {
  const { people, pairs } = collectEligiblePairs(participants, { threshold });
  const ordered = preferredPairs ? reorderPairs(pairs, preferredPairs) : pairs;
  const { matched, unmatched } = lockPairsFromOrdered(ordered, people);
  return buildMatchLetters(people, matched, unmatched, threshold, { aiNotesByPair });
}

export function pairKey(a, b) {
  return [a, b].map(Number).sort((x, y) => x - y).join("-");
}

export { pairInsights, overlapList };
