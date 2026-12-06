import { QUESTIONS, QUESTION_MAP } from "../../shared/questions.js";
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
  if (!Number.isFinite(na) || !Number.isFinite(nb)) return 0.5;
  return 1 - Math.abs(na - nb) / 6;
}

function genderOk(a, b) {
  const wantA = a.answers.q2?.value;
  const wantB = b.answers.q2?.value;
  const gA = a.answers.q1?.value;
  const gB = b.answers.q1?.value;
  if (!wantA || !wantB || !gA || !gB) return false;
  const accept = (want, gender) => want === "男女均可" || want === gender;
  return accept(wantA, gB) && accept(wantB, gA);
}

function ageOk(a, b) {
  const ageA = Number(a.answers.q6?.value);
  const ageB = Number(b.answers.q6?.value);
  if (!Number.isInteger(ageA) || !Number.isInteger(ageB)) return false;
  if (ageA < 18 || ageB < 18) return false;
  const rangeOk = (range, age) => {
    if (!range || range.unlimited) return true;
    const min = Number(range.min);
    const max = Number(range.max);
    if (!Number.isInteger(min) || !Number.isInteger(max)) return true;
    return age >= min && age <= max;
  };
  return rangeOk(a.answers.q7?.value, ageB) && rangeOk(b.answers.q7?.value, ageA);
}

export function hardFilter(a, b) {
  if (a.id === b.id) return { ok: false, reason: "不能与自己匹配" };
  if (!genderOk(a, b)) return { ok: false, reason: "性别意向不一致" };
  if (!ageOk(a, b)) return { ok: false, reason: "年龄不在对方可接受范围内" };
  return { ok: true, reason: null };
}

const LIKERT_IDS = ["q9", "q14", "q15", "q16", "q19", "q22", "q23", "q25", "q27", "q28"];

function importanceFactor(a, b, id) {
  const marked = Boolean(a.answers[id]?.is_important || b.answers[id]?.is_important);
  return marked ? 1.8 : 1;
}

function intentScore(a, b) {
  const x = a.answers.q3?.value;
  const y = b.answers.q3?.value;
  if (!x || !y) return 0.4;
  if (x === y) return 1;
  const set = new Set([x, y]);
  if (set.has("寻找认真恋爱对象") && set.has("先认真认识，再决定是否发展关系")) return 0.8;
  if (set.has("先认真认识，再决定是否发展关系") && set.has("寻找高质量新朋友")) return 0.55;
  return 0.25;
}

function locationScore(a, b) {
  const x = a.answers.q8?.value;
  const y = b.answers.q8?.value;
  if (!x || !y) return 0.4;
  if (x === y) return 1;
  const close = (p, q) =>
    (p === "大概率留在南京" && q === "可能去长三角其他城市") ||
    (q === "大概率留在南京" && p === "可能去长三角其他城市") ||
    p === "暂时不确定" ||
    q === "暂时不确定";
  if (close(x, y)) return 0.7;
  const far = (v) => v === "可能出国或出境" || v === "可能回家乡或其他城市" || v === "可能去北上广深";
  if (far(x) && far(y) && x !== y) return 0.35;
  if ((x === "大概率留在南京" && y === "可能出国或出境") || (y === "大概率留在南京" && x === "可能出国或出境")) {
    return 0.2;
  }
  return 0.4;
}

function campusScore(a, b) {
  const x = a.answers.q5?.value;
  const y = b.answers.q5?.value;
  if (!x || !y) return 0.4;
  if (x === y) return 1;
  if (x === "多个校区往返" || y === "多个校区往返") return 0.65;
  return 0.3;
}

function meetingScore(a, b) {
  const opts = ["几乎每天", "一周两三次", "一周一次", "两周或更久一次"];
  const ia = opts.indexOf(a.answers.q18?.value);
  const ib = opts.indexOf(b.answers.q18?.value);
  if (ia < 0 || ib < 0) return 0.4;
  const d = Math.abs(ia - ib);
  if (d === 0) return 1;
  if (d === 1) return 0.7;
  if (d === 2) return 0.35;
  return 0.15;
}

function relationModelScore(a, b) {
  const x = a.answers.q29?.value;
  const y = b.answers.q29?.value;
  if (!x || !y) return 0.4;
  if (x === y) return 1;
  if (x === "视具体阶段动态调整" || y === "视具体阶段动态调整") return 0.7;
  return 0.35;
}

function smokingScore(a, b) {
  const x = a.answers.q21?.value || "";
  const y = b.answers.q21?.value || "";
  const strict = "自己从不吸烟，也更希望对方不吸";
  const smokes = (v) => v.includes("自己偶尔吸");
  if ((x === strict && smokes(y)) || (y === strict && smokes(x))) return 0.1;
  if (x === y) return 1;
  return 0.7;
}

/**
 * 对称评分 0–100。硬过滤未通过时返回 eligible=false。
 */
export function pairwiseScore(a, b) {
  const filt = hardFilter(a, b);
  if (!filt.ok) {
    return { eligible: false, reason: filt.reason, score: 0, parts: {}, breakdown: [] };
  }

  const parts = {
    intent: { weight: 8, raw: intentScore(a, b), q: "q3" },
    location: { weight: 8, raw: locationScore(a, b), q: "q8" },
    campus: { weight: 4, raw: campusScore(a, b), q: "q5" },
    likert: {
      weight: 28,
      raw:
        LIKERT_IDS.reduce((s, id) => s + likertSim(a.answers[id]?.value, b.answers[id]?.value), 0) /
        LIKERT_IDS.length,
      q: "q9",
    },
    traits: {
      weight: 12,
      raw: (() => {
        const wantAshowB = jaccard(a.answers.q11?.value, b.answers.q12?.value);
        const wantBshowA = jaccard(b.answers.q11?.value, a.answers.q12?.value);
        const wantWant = jaccard(a.answers.q11?.value, b.answers.q11?.value);
        return (wantAshowB + wantBshowA) * 0.4 + wantWant * 0.2;
      })(),
      q: "q11",
    },
    heart: { weight: 6, raw: jaccard(a.answers.q13?.value, b.answers.q13?.value), q: "q13" },
    weekend: { weight: 6, raw: jaccard(a.answers.q17?.value, b.answers.q17?.value), q: "q17" },
    interests: { weight: 10, raw: jaccard(a.answers.q20?.value, b.answers.q20?.value), q: "q20" },
    meeting: { weight: 4, raw: meetingScore(a, b), q: "q18" },
    security: { weight: 4, raw: jaccard(a.answers.q24?.value, b.answers.q24?.value), q: "q24" },
    express: { weight: 3, raw: jaccard(a.answers.q26?.value, b.answers.q26?.value), q: "q26" },
    model: { weight: 3, raw: relationModelScore(a, b), q: "q29" },
    smoking: { weight: 4, raw: smokingScore(a, b), q: "q21" },
  };

  let weighted = 0;
  let denom = 0;
  const breakdown = [];
  for (const [key, part] of Object.entries(parts)) {
    const factor = importanceFactor(a, b, part.q);
    const w = part.weight * factor;
    weighted += part.raw * w;
    denom += w;
    breakdown.push({ key, raw: part.raw, weight: w });
  }
  const score = Math.max(0, Math.min(100, Math.round((weighted / denom) * 100)));
  return { eligible: true, reason: null, score, parts, breakdown };
}

function pairInsights(a, b) {
  const sharedInterests = overlapList(a.answers.q20?.value, b.answers.q20?.value);
  const sharedWeekend = overlapList(a.answers.q17?.value, b.answers.q17?.value);
  const sharedHeart = overlapList(a.answers.q13?.value, b.answers.q13?.value);
  const sharedTraitsWanted = overlapList(a.answers.q11?.value, b.answers.q11?.value);
  const aSeesInB = overlapList(a.answers.q11?.value, b.answers.q12?.value);
  const bSeesInA = overlapList(b.answers.q11?.value, a.answers.q12?.value);
  const sharedDeal = overlapList(a.answers.q30?.value, b.answers.q30?.value);
  return {
    sharedInterests,
    sharedWeekend,
    sharedHeart,
    sharedTraitsWanted,
    aSeesInB,
    bSeesInA,
    sameCampus: a.answers.q5?.value && a.answers.q5?.value === b.answers.q5?.value,
    campuses: [a.answers.q5?.value, b.answers.q5?.value],
    locations: [a.answers.q8?.value, b.answers.q8?.value],
    intents: [a.answers.q3?.value, b.answers.q3?.value],
    sleepDiff: Math.abs(Number(a.answers.q15?.value || 4) - Number(b.answers.q15?.value || 4)),
    spaceDiff: Math.abs(Number(a.answers.q19?.value || 4) - Number(b.answers.q19?.value || 4)),
    messageDiff: Math.abs(Number(a.answers.q22?.value || 4) - Number(b.answers.q22?.value || 4)),
    conflictDiff: Math.abs(Number(a.answers.q23?.value || 4) - Number(b.answers.q23?.value || 4)),
    marriageDiff: Math.abs(Number(a.answers.q28?.value || 4) - Number(b.answers.q28?.value || 4)),
    meeting: [a.answers.q18?.value, b.answers.q18?.value],
    smoking: [a.answers.q21?.value, b.answers.q21?.value],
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

/** Greedy lock from an ordered eligible-pair list. */
export function lockPairsFromOrdered(orderedPairs, people) {
  const taken = new Set();
  const matched = [];
  for (const p of orderedPairs) {
    if (taken.has(p.a) || taken.has(p.b)) continue;
    taken.add(p.a);
    taken.add(p.b);
    matched.push(p);
  }
  const unmatched = people.filter((p) => !taken.has(p.id)).map((p) => p.id);
  return { matched, unmatched, taken };
}

export function buildMatchLetters(people, matched, unmatched, threshold) {
  const byId = new Map(people.map((p) => [p.id, p]));
  const letters = [];
  for (const p of matched) {
    const letter = buildLetter({
      kind: "matched",
      self: byId.get(p.a),
      partner: byId.get(p.b),
      score: p.score,
      insights: p.insights,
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
    });
    letters.push({ userId: p.a, partnerId: p.b, pairKey: pairKey(p.a, p.b), score: p.score, ...letter });
    letters.push({ userId: p.b, partnerId: p.a, pairKey: pairKey(p.a, p.b), score: p.score, ...letterRev });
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

/**
 * Reorder eligible pairs: put preferred (validated) pairs first, then remaining by score.
 * preferred is [{a,b}, ...] with participant ids.
 */
export function reorderPairs(eligiblePairs, preferred = []) {
  const keyOf = (a, b) => pairKey(a, b);
  const map = new Map(eligiblePairs.map((p) => [keyOf(p.a, p.b), p]));
  const used = new Set();
  const ordered = [];
  for (const pref of preferred) {
    const k = keyOf(pref.a, pref.b);
    const hit = map.get(k);
    if (!hit || used.has(k)) continue;
    ordered.push(hit);
    used.add(k);
  }
  for (const p of eligiblePairs) {
    const k = keyOf(p.a, p.b);
    if (used.has(k)) continue;
    ordered.push(p);
  }
  return ordered;
}

/**
 * 贪心双向匹配：在通过硬过滤且分数不低于阈值的配对中，按分数从高到低锁定双方都仍空闲的一对。
 * 不保证人人都能匹上。
 * preferredPairs（可选）：优先锁定的合格配对顺序，常用于 AI 辅助重排。
 */
export function runMatching(participants, { threshold = DEFAULT_THRESHOLD, preferredPairs = null } = {}) {
  const { people, pairs } = collectEligiblePairs(participants, { threshold });
  const ordered = preferredPairs ? reorderPairs(pairs, preferredPairs) : pairs;
  const { matched, unmatched } = lockPairsFromOrdered(ordered, people);
  return buildMatchLetters(people, matched, unmatched, threshold);
}

export function pairKey(a, b) {
  return [a, b].map(Number).sort((x, y) => x - y).join("-");
}

export { pairInsights, overlapList };

