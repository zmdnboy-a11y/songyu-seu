import { getDb, nowIso, withTransaction } from "./db.js";
import { QUESTIONS, isSurveyComplete, completionCount } from "../../shared/questions.js";

export function parseJsonSafe(raw, fallback) {
  if (!raw) return fallback;
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function sanitizePhotos(input) {
  if (!Array.isArray(input)) return [];
  return input
    .map((x) => (typeof x === "string" ? x.trim() : ""))
    .filter((x) => x && (x.startsWith("data:image/") || x.startsWith("https://") || x.startsWith("http://")))
    .filter((x) => x.length <= 600_000)
    .slice(0, 3);
}

export function sanitizeAvatar(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (s.length > 450_000) return "";
  return s;
}

export async function loadAnswers(userId) {
  const db = await getDb();
  const rows = await db
    .prepare(`SELECT question_id, value_json, is_important FROM survey_answers WHERE user_id = ?`)
    .all(userId);
  const answers = {};
  for (const r of rows) {
    try {
      answers[r.question_id] = { value: JSON.parse(r.value_json), is_important: Boolean(r.is_important) };
    } catch {
      answers[r.question_id] = { value: null, is_important: false };
    }
  }
  return answers;
}

export async function saveAnswers(userId, incoming) {
  const db = await getDb();
  const ts = nowIso();
  const upsert = db.prepare(
    `INSERT INTO survey_answers (user_id, question_id, value_json, is_important, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, question_id) DO UPDATE SET
       value_json = excluded.value_json,
       is_important = excluded.is_important,
       updated_at = excluded.updated_at`,
  );
  await withTransaction(db, async () => {
    for (const q of QUESTIONS) {
      const rec = incoming?.[q.id];
      if (!rec || rec.value === undefined) continue;
      await upsert.run(userId, q.id, JSON.stringify(rec.value), rec.is_important ? 1 : 0, ts);
    }
  });
  const answers = await loadAnswers(userId);
  return { answers, complete: isSurveyComplete(answers), completed: completionCount(answers), total: QUESTIONS.length };
}

export async function surveyStatus(userId) {
  const answers = await loadAnswers(userId);
  return { answers, complete: isSurveyComplete(answers), completed: completionCount(answers), total: QUESTIONS.length };
}

export function publicProfile(user, { withContact = false, answers = null } = {}) {
  if (!user) return null;
  const contactValue = user.contact_value?.trim() ? user.contact_value.trim() : user.email;
  const contactType = user.contact_value?.trim() ? user.contact_type : "email";
  const photos = parseJsonSafe(user.photos_json, []);
  const interests = Array.isArray(answers?.q20?.value) ? answers.q20.value.slice(0, 6) : [];
  const weekend = Array.isArray(answers?.q17?.value) ? answers.q17.value.slice(0, 4) : [];
  const intent = answers?.q3?.value || "";

  return {
    id: user.id,
    nickname: user.nickname,
    major: user.major,
    grade: user.grade,
    campus: user.campus,
    campusPref: user.campus_pref || "any",
    avatarUrl: user.avatar_url || "",
    photos: Array.isArray(photos) ? photos : [],
    bio: user.bio || "",
    idealType: user.ideal_type || "",
    mbti: user.mbti || "",
    heightCm: user.height_cm || null,
    hometown: user.hometown || "",
    interests,
    weekend,
    intent,
    ...(withContact
      ? {
          contactType,
          contactValue,
        }
      : {}),
  };
}

export function parseSignupFilters(session, user) {
  if (session.campus_filter) {
    const allowed = session.campus_filter.split(",").map((s) => s.trim()).filter(Boolean);
    if (allowed.length && !allowed.includes(user.campus)) {
      return `本场限 ${allowed.join("、")} 校区报名`;
    }
  }
  if (session.grade_filter) {
    const allowed = session.grade_filter.split(",").map((s) => s.trim()).filter(Boolean);
    if (allowed.length && !allowed.includes(user.grade)) {
      return `本场对年级有限制`;
    }
  }
  return null;
}

export async function activeSignupCount(sessionId) {
  const db = await getDb();
  const row = await db
    .prepare(`SELECT COUNT(*) AS n FROM session_signups WHERE session_id = ? AND left_at IS NULL`)
    .get(sessionId);
  return Number(row?.n || 0);
}

export async function hasActiveSignup(sessionId, userId) {
  const db = await getDb();
  const row = await db
    .prepare(`SELECT 1 AS n FROM session_signups WHERE session_id = ? AND user_id = ? AND left_at IS NULL`)
    .get(sessionId, userId);
  return Boolean(row);
}

export async function getSignupRecord(sessionId, userId) {
  const db = await getDb();
  return db
    .prepare(`SELECT * FROM session_signups WHERE session_id = ? AND user_id = ? AND left_at IS NULL`)
    .get(sessionId, userId);
}

export async function activePoolCount(sessionId) {
  try {
    const db = await getDb();
    const row = await db
      .prepare(`SELECT COUNT(*) AS n FROM pool_entries WHERE session_id = ? AND matched_partner_id IS NULL`)
      .get(sessionId);
    return Number(row?.n || 0);
  } catch {
    return 0;
  }
}

export async function isUserInPool(sessionId, userId) {
  if (!userId) return false;
  try {
    const db = await getDb();
    const row = await db
      .prepare(`SELECT 1 AS n FROM pool_entries WHERE session_id = ? AND user_id = ?`)
      .get(sessionId, userId);
    return Boolean(row);
  } catch {
    return false;
  }
}

export async function serializeSession(row, { userId = null } = {}) {
  const signupCount = await activeSignupCount(row.id);
  const poolCount = row.status === "published" ? await activePoolCount(row.id) : 0;
  const signupRec = userId ? await getSignupRecord(row.id, userId) : null;
  const inPool = userId && row.status === "published" ? await isUserInPool(row.id, userId) : false;
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    signupOpensAt: row.signup_opens_at,
    signupClosesAt: row.signup_closes_at,
    revealStartsAt: row.reveal_starts_at,
    revealEndsAt: row.reveal_ends_at,
    maxParticipants: row.max_participants,
    campusFilter: row.campus_filter,
    gradeFilter: row.grade_filter,
    status: row.status,
    signupCount,
    poolCount,
    joined: Boolean(signupRec),
    avoidNote: signupRec?.avoid_note || "",
    inPool,
    createdAt: row.created_at,
  };
}
