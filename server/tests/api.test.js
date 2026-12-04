import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createApp } from "../src/app.js";
import { seed } from "../src/seed.js";
import { closeDb, getDb } from "../src/db.js";
import { config } from "../src/config.js";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "songyu-"));
const dbPath = path.join(tmpDir, "test.db");
config.databasePath = dbPath;
config.devMode = true;
config.devAllowTestEmails = true;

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

function cookieFor(email) {
  return cookies.get(email) || "";
}

async function api(pathname, { method = "GET", body, email, rawCookie } = {}) {
  const headers = { "Content-Type": "application/json" };
  const c = rawCookie ?? (email ? cookieFor(email) : "");
  if (c) headers.Cookie = c;
  const res = await fetch(base + pathname, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    redirect: "manual",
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

test("健康检查与公开配置", async () => {
  const res = await api("/api/health");
  assert.equal(res.status, 200);
  assert.equal(res.data.product, "松遇");
  assert.equal(res.data.devMode, true);
  assert.ok(res.data.allowedEmailDomains.includes("seu.edu.cn"));
  assert.ok(res.data.allowedEmailDomains.includes("aa.seu.edu.cn"));
});

test("组织者可以登录并看到后台场次", async () => {
  const res = await api("/api/auth/login", {
    method: "POST",
    body: { email: "organizer@seu.edu.cn", password: "SongyuOrg2026", agreed: true },
  });
  assert.equal(res.status, 200, JSON.stringify(res.data));
  rememberCookie("organizer@seu.edu.cn", res.setCookie);
  const org = await api("/api/org/sessions", { email: "organizer@seu.edu.cn" });
  assert.equal(org.status, 200);
  assert.ok(org.data.sessions.length >= 2);
});

test("登录必须勾选协议", async () => {
  const res = await api("/api/auth/login", {
    method: "POST",
    body: { email: "linshuying@seu.edu.cn", password: "SongyuDemo2026", agreed: false },
  });
  assert.equal(res.status, 400);
});

test("参与者可登录、看到完整问卷与历史结果信", async () => {
  const login = await api("/api/auth/login", {
    method: "POST",
    body: { email: "linshuying@seu.edu.cn", password: "SongyuDemo2026", agreed: true },
  });
  assert.equal(login.status, 200);
  rememberCookie("linshuying@seu.edu.cn", login.setCookie);
  const me = await api("/api/me", { email: "linshuying@seu.edu.cn" });
  assert.equal(me.data.survey.complete, true);
  assert.equal(me.data.survey.total, 30);
  const results = await api("/api/results", { email: "linshuying@seu.edu.cn" });
  assert.equal(results.status, 200);
  const hit = results.data.results.find((r) => r.status === "matched");
  assert.ok(hit, "应能看到试运行场的成功结果信");
  assert.equal(hit.partner.nickname, "顾承川");
  assert.ok(hit.partner.contactValue);
  assert.ok(hit.score >= 70);
  assert.ok(hit.reasonText);
});

test("未匹配成功的参与者也有鼓励信，且看不到他人联系方式", async () => {
  const login = await api("/api/auth/login", {
    method: "POST",
    body: { email: "shenqinghe@seu.edu.cn", password: "SongyuDemo2026", agreed: true },
  });
  rememberCookie("shenqinghe@seu.edu.cn", login.setCookie);
  const results = await api("/api/results", { email: "shenqinghe@seu.edu.cn" });
  const letter = results.data.results.find((r) => r.status === "unmatched");
  assert.ok(letter);
  assert.equal(letter.partner, null);
  assert.ok(letter.reasonText.length > 10);
});

test("非组织者不能触发匹配", async () => {
  const res = await api("/api/org/sessions", { email: "linshuying@seu.edu.cn" });
  assert.equal(res.status, 403);
});

test("拒绝非允许域名注册发码", async () => {
  const res = await api("/api/auth/send-code", {
    method: "POST",
    body: { email: "someone@gmail.com", purpose: "register" },
  });
  assert.equal(res.status, 400);
});

test("开发模式可通过收件箱完成新用户注册、填问卷与报名", async () => {
  const email = "newbie@songyu.test";
  const send = await api("/api/auth/send-code", { method: "POST", body: { email, purpose: "register" } });
  assert.equal(send.status, 200, JSON.stringify(send.data));
  const inbox = await api("/api/dev/inbox");
  const msg = inbox.data.messages.find((m) => m.to_email === email);
  assert.ok(msg?.code);
  const reg = await api("/api/auth/register", {
    method: "POST",
    body: {
      email,
      code: msg.code,
      password: "Hello1234",
      nickname: "新松",
      major: "软件工程",
      grade: "本科一年级",
      campus: "九龙湖",
      agreed: true,
    },
  });
  assert.equal(reg.status, 200, JSON.stringify(reg.data));
  rememberCookie(email, reg.setCookie);

  const survey = await api("/api/survey", { email });
  assert.equal(survey.status, 200);
  const answers = {};
  for (const q of survey.data.questions) {
    if (q.type === "single") answers[q.id] = { value: q.options[0], is_important: false };
    else if (q.type === "multi") answers[q.id] = { value: q.options.slice(0, q.minSelect), is_important: false };
    else if (q.type === "likert") answers[q.id] = { value: 4, is_important: false };
    else if (q.type === "number") answers[q.id] = { value: 19, is_important: false };
    else if (q.type === "range") answers[q.id] = { value: { min: 18, max: 30, unlimited: false }, is_important: false };
  }
  const saved = await api("/api/survey", { method: "PUT", email, body: { answers, submit: true } });
  assert.equal(saved.status, 200, JSON.stringify(saved.data));
  assert.equal(saved.data.complete, true);

  const sessions = await api("/api/sessions", { email });
  const live = sessions.data.sessions.find((s) => s.status === "open");
  assert.ok(live);
  const join = await api(`/api/sessions/${live.id}/join`, { method: "POST", email });
  assert.equal(join.status, 200, JSON.stringify(join.data));
  assert.equal(join.data.joined, true);
});

test("组织者可手动触发开放场次的匹配，新用户能看到结果", async () => {
  const sessions = await api("/api/org/sessions", { email: "organizer@seu.edu.cn" });
  const live = sessions.data.sessions.find((s) => s.status === "open");
  assert.ok(live);
  const run = await api(`/api/org/sessions/${live.id}/match`, { method: "POST", email: "organizer@seu.edu.cn" });
  assert.equal(run.status, 200, JSON.stringify(run.data));
  assert.ok(run.data.pairCount >= 2);
  assert.ok(run.data.unmatchedCount >= 2);

  const overview = await api(`/api/org/sessions/${live.id}`, { email: "organizer@seu.edu.cn" });
  assert.equal(overview.data.overview.pairCount, run.data.pairCount);
  // 概览不含联系方式或问卷答案
  assert.equal(JSON.stringify(overview.data).includes("lin_shuying_demo"), false);

  const newbie = await api("/api/results", { email: "newbie@songyu.test" });
  assert.ok(newbie.data.results.some((r) => r.sessionId === live.id));
});

test("密码规则校验", async () => {
  const res = await api("/api/auth/login", {
    method: "POST",
    body: { email: "linshuying@seu.edu.cn", password: "short", agreed: true },
  });
  assert.equal(res.status, 400);
});
