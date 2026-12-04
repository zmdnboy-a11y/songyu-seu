import { getDb, nowIso, withTransaction } from "./db.js";
import { QUESTIONS, isSurveyComplete, completionCount } from "../../shared/questions.js";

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

export function publicProfile(user, { withContact = false } = {}) {
  if (!user) return null;
  const contactValue = user.contact_value?.trim() ? user.contact_value.trim() : user.email;
  const contactType = user.contact_value?.trim() ? user.contact_type : "email";
  return {
    id: user.id,
    nickname: user.nickname,
    major: user.major,
    grade: user.grade,
    campus: user.campus,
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

export async function serializeSession(row, { userId = null } = {}) {
  const signupCount = await activeSignupCount(row.id);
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
    joined: userId ? await hasActiveSignup(row.id, userId) : false,
    createdAt: row.created_at,
  };
}
