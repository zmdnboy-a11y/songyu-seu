import { Router } from "express";
import { QUESTIONS, SECTIONS, validateAnswer } from "../../../shared/questions.js";
import { requireAuth, asyncHandler } from "../middleware.js";
import { loadAnswers, saveAnswers, surveyStatus } from "../helpers.js";

const router = Router();

router.get("/", requireAuth, asyncHandler(async (req, res) => {
  const status = await surveyStatus(req.user.id);
  res.json({
    sections: SECTIONS,
    questions: QUESTIONS,
    answers: status.answers,
    complete: status.complete,
    completed: status.completed,
    total: status.total,
  });
}));

router.put("/", requireAuth, asyncHandler(async (req, res) => {
  const incoming = req.body?.answers || {};
  const submit = Boolean(req.body?.submit);
  const errors = {};
  for (const q of QUESTIONS) {
    const rec = incoming[q.id];
    if (!rec || rec.value === undefined || rec.value === null || rec.value === "" || (Array.isArray(rec.value) && rec.value.length === 0)) {
      if (submit) errors[q.id] = "请完成本题";
      continue;
    }
    const err = validateAnswer(q, rec.value);
    if (err) errors[q.id] = err;
  }
  if (submit && Object.keys(errors).length) {
    return res.status(400).json({ error: "还有题目未完成或不符合要求，已为你保存已填写的部分。", errors, ...(await saveAnswers(req.user.id, incoming)) });
  }
  const saved = await saveAnswers(req.user.id, incoming);
  res.json({ ok: true, ...saved });
}));

export default router;
export { loadAnswers };
