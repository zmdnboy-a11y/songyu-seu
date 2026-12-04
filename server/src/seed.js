import fs from "node:fs";
import { config } from "./config.js";
import { getDb, nowIso, closeDb, isPostgres } from "./db.js";
import { hashPassword } from "./crypto.js";
import { runSessionMatch } from "./run-session.js";
import { QUESTIONS } from "../../shared/questions.js";

function a(value, important = false) {
  return { value, is_important: important };
}

/** 口令互补：林疏影 × 顾承川（九龙湖，硕士，留南京，认真恋爱） */
const LIN = {
  email: "linshuying@seu.edu.cn",
  nickname: "林疏影",
  major: "建筑学",
  grade: "硕士二年级",
  campus: "九龙湖",
  contact_type: "wechat",
  contact_value: "lin_shuying_demo",
  answers: {
    q1: a("女"),
    q2: a("男"),
    q3: a("寻找认真恋爱对象", true),
    q4: a("硕士生"),
    q5: a("九龙湖"),
    q6: a(22),
    q7: a({ min: 20, max: 26, unlimited: false }),
    q8: a("大概率留在南京", true),
    q9: a(5),
    q10: a(3),
    q11: a(["真诚", "温柔", "善于倾听", "有自己的热爱"], true),
    q12: a(["真诚", "温柔", "有审美"]),
    q13: a(["被认真倾听", "一起安静待着也不尴尬"]),
    q14: a(5),
    q15: a(4),
    q16: a(4),
    q17: a(["九龙湖散步或骑行", "南京城里的咖啡馆或书店", "展览或博物馆"]),
    q18: a("一周两三次"),
    q19: a(3),
    q20: a(["阅读", "展览博物馆", "咖啡甜品", "写作创作", "旅行"]),
    q21: a("自己从不吸烟，也更希望对方不吸"),
    q22: a(4),
    q23: a(5),
    q24: a(["稳定回复和出现", "明确表达喜欢和在意"]),
    q25: a(5),
    q26: a(["记住细节并回应", "分享我的真实生活"]),
    q27: a(3),
    q28: a(5, true),
    q29: a("可以互相依赖、深度绑定"),
    q30: a(["不真诚", "不忠诚"]),
  },
};

const GU = {
  email: "guchengchuan@seu.edu.cn",
  nickname: "顾承川",
  major: "土木工程",
  grade: "硕士二年级",
  campus: "九龙湖",
  contact_type: "wechat",
  contact_value: "gu_chengchuan_demo",
  answers: {
    q1: a("男"),
    q2: a("女"),
    q3: a("寻找认真恋爱对象", true),
    q4: a("硕士生"),
    q5: a("九龙湖"),
    q6: a(23),
    q7: a({ min: 20, max: 26, unlimited: false }),
    q8: a("大概率留在南京", true),
    q9: a(4),
    q10: a(3),
    q11: a(["真诚", "温柔", "有审美", "善于倾听"], true),
    q12: a(["真诚", "有担当", "善于倾听"]),
    q13: a(["被认真倾听", "一起做成一件事", "一起安静待着也不尴尬"]),
    q14: a(4),
    q15: a(5),
    q16: a(5),
    q17: a(["九龙湖散步或骑行", "李文正图书馆自习", "南京城里的咖啡馆或书店"]),
    q18: a("一周两三次"),
    q19: a(4),
    q20: a(["阅读", "摄影", "咖啡甜品", "学术科研", "旅行"]),
    q21: a("自己从不吸烟，也更希望对方不吸"),
    q22: a(3),
    q23: a(4),
    q24: a(["稳定回复和出现", "愿意介绍自己的朋友和生活"]),
    q25: a(6),
    q26: a(["记住细节并回应", "安排见面"]),
    q27: a(4),
    q28: a(5, true),
    q29: a("可以互相依赖、深度绑定"),
    q30: a(["不真诚", "不忠诚", "不尊重他人"]),
  },
};

/** 陈晚宁 × 周予安（四牌楼，本科，长三角，先认识） */
const CHEN = {
  email: "chenwanning@seu.edu.cn",
  nickname: "陈晚宁",
  major: "外国语",
  grade: "本科三年级",
  campus: "四牌楼",
  contact_type: "qq",
  contact_value: "20480001",
  answers: {
    q1: a("女"),
    q2: a("男"),
    q3: a("先认真认识，再决定是否发展关系"),
    q4: a("本科生"),
    q5: a("四牌楼"),
    q6: a(20),
    q7: a({ min: 19, max: 24, unlimited: false }),
    q8: a("可能去长三角其他城市"),
    q9: a(3),
    q10: a(5),
    q11: a(["幽默", "聪明", "有自己的热爱", "真诚"]),
    q12: a(["幽默", "有审美", "好奇心强"]),
    q13: a(["被欣赏和夸奖", "一起做成一件事"]),
    q14: a(6),
    q15: a(3),
    q16: a(3),
    q17: a(["四牌楼校园闲逛", "看电影", "音乐会或 live"]),
    q18: a("一周一次"),
    q19: a(3, true),
    q20: a(["电影剧集", "音乐演出", "穿搭", "咖啡甜品", "写作创作"]),
    q21: a("自己从不吸烟，也更希望对方不吸"),
    q22: a(5),
    q23: a(6),
    q24: a(["明确表达喜欢和在意", "主动规划见面"]),
    q25: a(4),
    q26: a(["主动找话题聊天", "直接表达欣赏"]),
    q27: a(4),
    q28: a(3),
    q29: a("两个独立的人并肩同行"),
    q30: a(["边界感差", "不真诚"]),
  },
};

const ZHOU = {
  email: "zhouyuan@seu.edu.cn",
  nickname: "周予安",
  major: "电子科学",
  grade: "本科四年级",
  campus: "四牌楼",
  contact_type: "wechat",
  contact_value: "zhouyuan_demo",
  answers: {
    q1: a("男"),
    q2: a("女"),
    q3: a("先认真认识，再决定是否发展关系"),
    q4: a("本科生"),
    q5: a("四牌楼"),
    q6: a(21),
    q7: a({ min: 18, max: 24, unlimited: false }),
    q8: a("可能去长三角其他城市"),
    q9: a(2),
    q10: a(4),
    q11: a(["幽默", "真诚", "好奇心强", "有审美"]),
    q12: a(["幽默", "聪明", "有自己的热爱"]),
    q13: a(["被欣赏和夸奖", "一起做成一件事"]),
    q14: a(5),
    q15: a(2),
    q16: a(4),
    q17: a(["四牌楼校园闲逛", "看电影", "桌游或剧本杀"]),
    q18: a("一周一次"),
    q19: a(4, true),
    q20: a(["电影剧集", "音乐演出", "游戏", "编程科技", "咖啡甜品"]),
    q21: a("自己不吸，但可以接受对方偶尔吸"),
    q22: a(4),
    q23: a(5),
    q24: a(["明确表达喜欢和在意", "尊重我的边界"]),
    q25: a(5),
    q26: a(["主动找话题聊天", "安排见面"]),
    q27: a(5),
    q28: a(3),
    q29: a("视具体阶段动态调整"),
    q30: a(["边界感差", "不忠诚"]),
  },
};

/** 沈清和：希望匹配女性，演示场内无合适对象 */
const SHEN = {
  email: "shenqinghe@seu.edu.cn",
  nickname: "沈清和",
  major: "生物医学",
  grade: "博士一年级",
  campus: "丁家桥",
  contact_type: "email",
  contact_value: "",
  answers: {
    q1: a("女"),
    q2: a("女", true),
    q3: a("寻找认真恋爱对象"),
    q4: a("博士生"),
    q5: a("丁家桥"),
    q6: a(26),
    q7: a({ min: 22, max: 32, unlimited: false }),
    q8: a("大概率留在南京"),
    q9: a(6),
    q10: a(2),
    q11: a(["稳定", "温柔", "真诚", "善于倾听"]),
    q12: a(["稳定", "自律", "真诚"]),
    q13: a(["被温柔照顾", "一起安静待着也不尴尬"]),
    q14: a(4),
    q15: a(6),
    q16: a(6),
    q17: a(["李文正图书馆自习", "展览或博物馆", "在宿舍好好休息"]),
    q18: a("一周一次"),
    q19: a(2),
    q20: a(["阅读", "学术科研", "展览博物馆", "宠物", "手作绘画"]),
    q21: a("自己从不吸烟，也更希望对方不吸"),
    q22: a(3),
    q23: a(3),
    q24: a(["尊重我的边界", "稳定回复和出现"]),
    q25: a(6),
    q26: a(["默默付出和帮忙", "分享我的真实生活"]),
    q27: a(5),
    q28: a(4),
    q29: a("两个独立的人并肩同行"),
    q30: a(["不真诚", "情绪不稳定且拒绝沟通"]),
  },
};

/** 江行远：年龄范围 27–30，演示场内无符合年龄的对象 */
const JIANG = {
  email: "jiangxingyuan@seu.edu.cn",
  nickname: "江行远",
  major: "仪器科学",
  grade: "已毕业（硕士）",
  campus: "九龙湖",
  contact_type: "phone",
  contact_value: "13800000000",
  answers: {
    q1: a("男"),
    q2: a("女"),
    q3: a("寻找高质量新朋友"),
    q4: a("已毕业校友"),
    q5: a("九龙湖"),
    q6: a(28),
    q7: a({ min: 27, max: 30, unlimited: false }, true),
    q8: a("可能去北上广深"),
    q9: a(2),
    q10: a(6),
    q11: a(["有野心", "自律", "聪明"]),
    q12: a(["有野心", "自律", "有担当"]),
    q13: a(["一起做成一件事", "被坚定选择"]),
    q14: a(3),
    q15: a(2),
    q16: a(7),
    q17: a(["球类运动", "玄武湖或紫金山户外"]),
    q18: a("两周或更久一次"),
    q19: a(6),
    q20: a(["健身跑步", "球类", "编程科技", "旅行", "游戏"]),
    q21: a("自己偶尔吸，也能理解对方"),
    q22: a(2),
    q23: a(2),
    q24: a(["尊重我的边界"]),
    q25: a(6),
    q26: a(["默默付出和帮忙"]),
    q27: a(7),
    q28: a(2),
    q29: a("两个独立的人并肩同行"),
    q30: a(["对未来完全没有规划"]),
  },
};

const DEMO_USERS = [LIN, GU, CHEN, ZHOU, SHEN, JIANG];

async function insertAnswers(db, userId, answers) {
  const ts = nowIso();
  const stmt = db.prepare(
    `INSERT INTO survey_answers (user_id, question_id, value_json, is_important, updated_at) VALUES (?, ?, ?, ?, ?)`,
  );
  for (const q of QUESTIONS) {
    const rec = answers[q.id];
    if (!rec) throw new Error(`种子用户 ${userId} 缺题 ${q.id}`);
    await stmt.run(userId, q.id, JSON.stringify(rec.value), rec.is_important ? 1 : 0, ts);
  }
}

function requireDemoPasswords() {
  if (!config.demo.organizerPassword || !config.demo.userPassword) {
    throw new Error("缺少 DEMO_ORGANIZER_PASSWORD 或 DEMO_USER_PASSWORD，无法写入演示账号。请在环境变量或本地 .env 中配置。");
  }
}

const CLEAR_SQL = [
  "DELETE FROM match_results",
  "DELETE FROM session_signups",
  "DELETE FROM sessions",
  "DELETE FROM survey_answers",
  "DELETE FROM verification_codes",
  "DELETE FROM reports",
  "DELETE FROM announcements",
  "DELETE FROM feedback",
  "DELETE FROM dev_inbox",
  "DELETE FROM users",
];

export async function seed(dbPath = config.databasePath, { reset = true } = {}) {
  requireDemoPasswords();
  const postgres = isPostgres();
  if (reset && !postgres && dbPath !== ":memory:" && fs.existsSync(dbPath)) {
    fs.unlinkSync(dbPath);
    for (const extra of [`${dbPath}-wal`, `${dbPath}-shm`]) {
      if (fs.existsSync(extra)) fs.unlinkSync(extra);
    }
  }
  await closeDb();
  const db = await getDb(postgres ? undefined : dbPath);
  if (reset && postgres) {
    for (const sql of CLEAR_SQL) await db.exec(sql);
  }
  const ts = nowIso();
  const orgPass = hashPassword(config.demo.organizerPassword);
  const userPass = hashPassword(config.demo.userPassword);

  const org = await db
    .prepare(
      `INSERT INTO users (email, password_hash, nickname, major, grade, campus, contact_type, contact_value, role, created_at, updated_at)
       VALUES (?, ?, '组织者', '学生团队', '不方便透露', '九龙湖', 'email', '', 'organizer', ?, ?)`,
    )
    .run(config.demo.organizerEmail, orgPass, ts, ts);
  const organizerId = Number(org.lastInsertRowid);

  const ids = {};
  for (const u of DEMO_USERS) {
    const info = await db
      .prepare(
        `INSERT INTO users (email, password_hash, nickname, major, grade, campus, contact_type, contact_value, role, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'user', ?, ?)`,
      )
      .run(u.email, userPass, u.nickname, u.major, u.grade, u.campus, u.contact_type, u.contact_value, ts, ts);
    ids[u.nickname] = Number(info.lastInsertRowid);
    await insertAnswers(db, ids[u.nickname], u.answers);
  }

  await db.prepare(`INSERT INTO announcements (title, body, created_by, created_at) VALUES (?, ?, ?, ?)`).run(
    "欢迎来到松遇 1.0",
    "这是东南大学校园匹配的第一版。填完 30 道问卷后，可以报名某一场；截止后由组织者统一揭晓结果信。不保证每场都能遇到合适的人。松遇由学生团队运营，并非东南大学官方项目，也不使用校标。若决定见面，请选择公共场所，并把行程告诉信任的朋友。",
    organizerId,
    ts,
  );

  // 已揭晓的试运行场
  const pastOpen = new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString();
  const pastClose = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const pastReveal = new Date(Date.now() - 7 * 24 * 3600 * 1000 + 6 * 3600 * 1000).toISOString();
  const trial = await db
    .prepare(
      `INSERT INTO sessions (title, description, signup_opens_at, signup_closes_at, reveal_starts_at, reveal_ends_at, status, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'closed', ?, ?, ?)`,
    )
    .run(
      "松遇 · 试运行场",
      "用于演示结果信的历史场次。六位测试参与者均已报名，其中两对比配成功，两位因条件或意向未能匹配。",
      pastOpen,
      pastClose,
      pastReveal,
      pastReveal,
      organizerId,
      ts,
      ts,
    );
  const trialId = Number(trial.lastInsertRowid);
  const join = db.prepare(`INSERT INTO session_signups (session_id, user_id, joined_at) VALUES (?, ?, ?)`);
  for (const name of Object.keys(ids)) await join.run(trialId, ids[name], pastOpen);

  // 当前可报名的演示场（同样预置报名，方便组织者立即触发；新注册用户也可加入）
  const openAt = new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString();
  const closeAt = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
  const revealAt = new Date(Date.now() + 7 * 24 * 3600 * 1000 + 6 * 3600 * 1000).toISOString();
  const live = await db
    .prepare(
      `INSERT INTO sessions (title, description, signup_opens_at, signup_closes_at, reveal_starts_at, reveal_ends_at, status, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?, ?)`,
    )
    .run(
      "松遇 · 第一场冬季小聚",
      "当前开放报名的演示场次。测试参与者已报名；你也可以用新账号填完问卷后加入。组织者可在截止前手动揭晓，或等到揭晓时间自动运算。不保证每人都有配对。",
      openAt,
      closeAt,
      revealAt,
      revealAt,
      organizerId,
      ts,
      ts,
    );
  const liveId = Number(live.lastInsertRowid);
  for (const name of Object.keys(ids)) await join.run(liveId, ids[name], openAt);

  // 跑历史场匹配（会把状态改为 published）
  await runSessionMatch(trialId, { actorId: organizerId, auto: false });

  return { organizerId, trialId, liveId, ids };
}

export async function seedIfEmpty() {
  const db = await getDb();
  const row = await db.prepare(`SELECT COUNT(*) AS n FROM users`).get();
  if (Number(row?.n || 0) > 0) return { skipped: true };
  if (!config.demo.organizerPassword || !config.demo.userPassword) {
    console.warn("数据库为空，但未配置演示口令，跳过自动播种。");
    return { skipped: true, reason: "missing-demo-passwords" };
  }
  return seed(config.databasePath, { reset: false });
}

const isMain = process.argv[1] && process.argv[1].endsWith("seed.js");
if (isMain) {
  const out = await seed();
  console.log("种子数据已写入", isPostgres() ? "Postgres" : config.databasePath);
  console.log("组织者", config.demo.organizerEmail);
  console.log("场次", { trialId: out.trialId, liveId: out.liveId, users: out.ids });
  await closeDb();
}

export { DEMO_USERS, LIN, GU, CHEN, ZHOU, SHEN, JIANG };
