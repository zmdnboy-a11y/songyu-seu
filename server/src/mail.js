import fs from "node:fs";
import path from "node:path";
import nodemailer from "nodemailer";
import { config, smtpConfigured, ensureDataDir } from "./config.js";
import { getDb, nowIso } from "./db.js";

function logPath() {
  return path.join(ensureDataDir(), "dev-mail.log");
}

export async function sendMail({ to, subject, body, code = null }) {
  const useRealSmtp = smtpConfigured() && !config.devMode;
  const created = nowIso();

  if (config.devMode) {
    const db = await getDb();
    await db
      .prepare(`INSERT INTO dev_inbox (to_email, subject, body, code, created_at) VALUES (?, ?, ?, ?, ?)`)
      .run(to, subject, body, code, created);
    try {
      const line = `\n----- ${created} -----\nTo: ${to}\nSubject: ${subject}\n${body}\n`;
      fs.appendFileSync(logPath(), line, "utf8");
    } catch {
      // Vercel 等只读文件系统上忽略本地日志
    }
    return { channel: "dev-inbox" };
  }

  if (useRealSmtp) {
    const transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
    });
    await transporter.sendMail({
      from: config.smtp.from,
      to,
      subject,
      text: body,
    });
    return { channel: "smtp" };
  }

  const err = Object.assign(new Error("邮件服务尚未配置，暂时无法发送验证码。演示账号可直接登录。"), { status: 503 });
  throw err;
}

export async function listInbox(limit = 50) {
  const db = await getDb();
  return db
    .prepare(`SELECT id, to_email, subject, body, code, created_at FROM dev_inbox ORDER BY id DESC LIMIT ?`)
    .all(limit);
}

export async function latestCode(email, purposeHint) {
  const db = await getDb();
  const rows = await db
    .prepare(`SELECT to_email, subject, body, code, created_at FROM dev_inbox WHERE to_email = ? ORDER BY id DESC LIMIT 20`)
    .all(email);
  return rows.find((r) => !purposeHint || r.subject.includes(purposeHint) || r.body.includes(purposeHint)) || rows[0] || null;
}

export async function sendCodeEmail(email, code, purpose) {
  const labels = {
    register: "注册验证码",
    reset: "重置密码验证码",
    password: "修改密码验证码",
    delete: "注销账号验证码",
  };
  const title = labels[purpose] || "验证码";
  const body = [
    `您好，这是松遇的${title}。`,
    "",
    `验证码：${code}`,
    "10 分钟内有效。如非本人操作，请忽略本邮件。",
    "",
    "松遇是独立校园项目，并非东南大学官方服务。",
  ].join("\n");
  return sendMail({ to: email, subject: `【松遇】${title}`, body, code });
}
