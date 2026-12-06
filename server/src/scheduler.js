import { getDb, nowIso } from "./db.js";
import { runSessionMatch } from "./run-session.js";
import { aiConfigured } from "./ai.js";

let ticking = false;

export async function maybeAdvanceSessions() {
  if (ticking) return { skipped: true };
  ticking = true;
  const summary = { closed: 0, revealed: 0, errors: 0 };
  try {
    const db = await getDb();
    const nowMs = Date.now();
    const sessions = await db.prepare(`SELECT * FROM sessions WHERE status IN ('open', 'closed')`).all();
    for (const s of sessions) {
      if (s.status === "open" && new Date(s.signup_closes_at).getTime() <= nowMs) {
        await db.prepare(`UPDATE sessions SET status = 'closed', updated_at = ? WHERE id = ?`).run(nowIso(), s.id);
        s.status = "closed";
        summary.closed += 1;
      }
      if (s.status === "closed" && new Date(s.reveal_starts_at).getTime() <= nowMs) {
        await runSessionMatch(s.id, {
          actorId: null,
          auto: true,
          mode: aiConfigured() ? "ai_assisted" : "deterministic",
        });
        summary.revealed += 1;
      }
    }
  } catch (err) {
    summary.errors += 1;
    console.error("scheduler error", err);
  } finally {
    ticking = false;
  }
  return summary;
}

export function startScheduler(intervalMs = 15_000) {
  maybeAdvanceSessions().catch((err) => console.error("scheduler error", err));
  return setInterval(() => {
    maybeAdvanceSessions().catch((err) => console.error("scheduler error", err));
  }, intervalMs);
}
