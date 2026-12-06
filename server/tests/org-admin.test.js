import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createApp } from "../src/app.js";
import { seed } from "../src/seed.js";
import { closeDb, getDb } from "../src/db.js";
import { config } from "../src/config.js";
import { estimateCostUsd, recordAiUsage, aiConfigured } from "../src/ai.js";
import { reorderPairs, collectEligiblePairs, runMatching } from "../src/match.js";
import { LIN, GU, CHEN, ZHOU, SHEN, JIANG } from "../src/seed.js";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "songyu-admin-"));
const dbPath = path.join(tmpDir, "test.db");
config.databasePath = dbPath;
config.devMode = true;
config.devAllowTestEmails = true;
config.ai.apiKey = "";

let server;
let base;
const cookies = new Map();

before(async () => {
  await seed(dbPath, { reset: true });
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  const addr = server.address();
  base = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await closeDb();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

async function api(pathname, { method = "GET", body, email } = {}) {
  const headers = { "Content-Type": "application/json" };
  const c = cookies.get(email) || "";
  if (c) headers.Cookie = c;
  const res = await fetch(base + pathname, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const set = res.headers.getSetCookie?.() || [];
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  return { status: res.status, data, setCookie: set };
}

function rememberCookie(email, setCookie) {
  const line = setCookie.find((c) => c.startsWith("songyu_token="));
  if (line) cookies.set(email, line.split(";")[0]);
}

function person(id, fixture) {
  return {
    id,
    nickname: fixture.nickname,
    major: fixture.major,
    grade: fixture.grade,
    campus: fixture.campus,
    contact_type: fixture.contact_type,
    contact_value: fixture.contact_value,
    answers: fixture.answers,
  };
}

test("费用估算为正且随 token 增长", () => {
  const a = estimateCostUsd("gpt-4o-mini", 1000, 500);
  const b = estimateCostUsd("gpt-4o-mini", 2000, 1000);
  assert.ok(a > 0);
  assert.ok(b > a);
});

test("未配置密钥时 aiConfigured 为 false", () => {
  assert.equal(aiConfigured(), false);
});

test("reorderPairs 优先锁定指定合格对", () => {
  const people = [person(1, LIN), person(2, GU), person(3, CHEN), person(4, ZHOU)];
  const { pairs } = collectEligiblePairs(people, { threshold: 50 });
  const preferred = [{ a: 3, b: 4 }];
  const ordered = reorderPairs(pairs, preferred);
  assert.equal(ordered[0].a, 3);
  assert.equal(ordered[0].b, 4);
  const result = runMatching(people, { preferredPairs: preferred });
  assert.equal(result.pairCount, 2);
});

test("组织者可查看报名数据与空用量；参与者被拒绝", async () => {
  const login = await api("/api/auth/login", {
    method: "POST",
    body: { email: "organizer@seu.edu.cn", password: "SongyuOrg2026", agreed: true },
  });
  assert.equal(login.status, 200);
  rememberCookie("organizer@seu.edu.cn", login.setCookie);

  const regs = await api("/api/org/registrations", { email: "organizer@seu.edu.cn" });
  assert.equal(regs.status, 200, JSON.stringify(regs.data));
  assert.ok(regs.data.registrations.length >= 1);
  assert.ok(regs.data.counts.total >= 1);
  assert.equal(JSON.stringify(regs.data).includes("@seu.edu.cn"), false);
  assert.equal(JSON.stringify(regs.data).includes("contact"), false);

  const usage = await api("/api/org/usage", { email: "organizer@seu.edu.cn" });
  assert.equal(usage.status, 200);
  assert.equal(usage.data.ai.enabled, false);
  assert.equal(usage.data.totals.calls, 0);

  const status = await api("/api/org/ai-status", { email: "organizer@seu.edu.cn" });
  assert.equal(status.data.enabled, false);

  const userLogin = await api("/api/auth/login", {
    method: "POST",
    body: { email: "linshuying@seu.edu.cn", password: "SongyuDemo2026", agreed: true },
  });
  rememberCookie("linshuying@seu.edu.cn", userLogin.setCookie);
  const denied = await api("/api/org/registrations", { email: "linshuying@seu.edu.cn" });
  assert.equal(denied.status, 403);
  const deniedUsage = await api("/api/org/usage", { email: "linshuying@seu.edu.cn" });
  assert.equal(deniedUsage.status, 403);
});

test("可写入用量记录并在汇总中看到", async () => {
  await recordAiUsage({
    sessionId: 1,
    actorId: 1,
    purpose: "match",
    model: "gpt-4o-mini",
    promptTokens: 100,
    completionTokens: 50,
    totalTokens: 150,
    estimatedCostUsd: estimateCostUsd("gpt-4o-mini", 100, 50),
    success: true,
  });
  const usage = await api("/api/org/usage", { email: "organizer@seu.edu.cn" });
  assert.equal(usage.status, 200);
  assert.equal(usage.data.totals.calls, 1);
  assert.ok(usage.data.totals.estimatedCostUsd > 0);
  assert.equal(usage.data.calls[0].statusLabel, "成功");
});

test("无密钥时 AI 辅助请求仍揭晓并回退确定性", async () => {
  // create a fresh open session via organizer
  const opens = new Date(Date.now() - 3600_000).toISOString();
  const closes = new Date(Date.now() + 3600_000).toISOString();
  const reveal = new Date(Date.now() + 7200_000).toISOString();
  const created = await api("/api/org/sessions", {
    method: "POST",
    email: "organizer@seu.edu.cn",
    body: {
      title: "用量测试场",
      description: "测试 AI 回退",
      signupOpensAt: opens,
      signupClosesAt: closes,
      revealStartsAt: reveal,
    },
  });
  assert.equal(created.status, 200, JSON.stringify(created.data));
  const sid = created.data.session.id;

  // join two demo users who already have surveys from seed - they may already be in live session
  // Instead match the still-open winter session if any, or use created empty session
  const sessions = await api("/api/org/sessions", { email: "organizer@seu.edu.cn" });
  const live = sessions.data.sessions.find((s) => s.status === "open" && s.signupCount >= 2);
  assert.ok(live, "需要有报名中的场次");
  const run = await api(`/api/org/sessions/${live.id}/match`, {
    method: "POST",
    email: "organizer@seu.edu.cn",
    body: { mode: "ai_assisted" },
  });
  assert.equal(run.status, 200, JSON.stringify(run.data));
  assert.equal(run.data.mode, "deterministic");
  assert.ok(run.data.ai.fallbackReason);
  assert.ok(run.data.pairCount >= 1);
});
