import fs from "node:fs";
import { config } from "./config.js";
import { getDb, nowIso, closeDb, isPostgres } from "./db.js";
import { hashPassword } from "./crypto.js";
import { runSessionMatch } from "./run-session.js";
import { QUESTIONS } from "../../shared/questions.js";

function a(value, important = false) {
  return { value, is_important: important };
}

/** 林疏影 × 顾承川（九龙湖，硕士，留南京，认真恋爱） */
const LIN = {
  email: "linshuying@seu.edu.cn",
  nickname: "林疏影",
  major: "建筑学",
  grade: "硕士二年级",
  campus: "九龙湖",
  campus_pref: "same_first",
  avatar_url: "pine",
  mbti: "INFJ",
  height_cm: 166,
  hometown: "江苏苏州",
  bio: "平时在九龙湖和四牌楼画图看展，周末喜欢找家安静的咖啡馆看书或者傍晚绕湖散步。",
  ideal_type: "希望遇到情绪稳定、真诚温柔、能聊得来也能一起安静待着的同学。",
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
  campus_pref: "same_first",
  avatar_url: "navy",
  mbti: "ENFJ",
  height_cm: 181,
  hometown: "江苏南京",
  bio: "九龙湖常驻选手，业余喜欢街拍和手冲咖啡，性格温和靠谱，做攻略小能手。",
  ideal_type: "喜欢有自己热爱的事物、真诚善良、周末愿意一起出门散步探店的女生。",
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
  campus_pref: "any",
  avatar_url: "gold",
  mbti: "ENFP",
  height_cm: 164,
  hometown: "浙江杭州",
  bio: "四牌楼梧桐树爱好者，喜欢独立音乐演出、老电影和收集各种可爱小店。",
  ideal_type: "幽默接得住梗、有好奇心、不爹味说教的有趣灵魂。",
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
  campus_pref: "any",
  avatar_url: "sage",
  mbti: "INTP",
  height_cm: 178,
  hometown: "上海",
  bio: "平时写代码听后摇，周末爱去电影资料馆或者组局打桌游，冷幽默体质。",
  ideal_type: "活泼真诚、喜欢音乐或电影、相处起来轻松没有压力的同学。",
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

/** 沈清和：第一轮未命中，自动进入公共心动互选池 */
const SHEN = {
  email: "shenqinghe@seu.edu.cn",
  nickname: "沈清和",
  major: "生物医学",
  grade: "博士一年级",
  campus: "丁家桥",
  campus_pref: "any",
  avatar_url: "plum",
  mbti: "ISFJ",
  height_cm: 165,
  hometown: "安徽合肥",
  bio: "实验室之外喜欢养猫、画水彩和逛博物馆，慢热但很真诚。",
  ideal_type: "温柔稳定、尊重彼此独立空间、能一起看展散步的人。",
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

/** 江行远：第一轮因年龄范围未命中，自动进入公共心动互选池 */
const JIANG = {
  email: "jiangxingyuan@seu.edu.cn",
  nickname: "江行远",
  major: "仪器科学",
  grade: "已毕业（硕士）",
  campus: "九龙湖",
  campus_pref: "any",
  avatar_url: "clay",
  mbti: "ENTJ",
  height_cm: 183,
  hometown: "山东青岛",
  bio: "东大硕毕留宁工作，喜欢紫金山徒步、网球和自驾旅行。",
  ideal_type: "自律开朗、热爱运动或户外探索的伙伴。",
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
  "DELETE FROM pool_choices",
  "DELETE FROM pool_entries",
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
        `INSERT INTO users (
          email, password_hash, nickname, major, grade, campus, campus_pref,
          avatar_url, bio, ideal_type, mbti, height_cm, hometown,
          contact_type, contact_value, role, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'user', ?, ?)`,
      )
      .run(
        u.email,
        userPass,
        u.nickname,
        u.major,
        u.grade,
        u.campus,
        u.campus_pref || "any",
        u.avatar_url || "",
        u.bio || "",
        u.ideal_type || "",
        u.mbti || "",
        u.height_cm || null,
        u.hometown || "",
        u.contact_type,
        u.contact_value,
        ts,
        ts,
      );
    ids[u.nickname] = Number(info.lastInsertRowid);
    await insertAnswers(db, ids[u.nickname], u.answers);
  }

  await db.prepare(`INSERT INTO announcements (title, body, created_by, created_at) VALUES (?, ?, ?, ?)`).run(
    "欢迎来到松遇 2.0 · 一周CP与心动互选升级版",
    "一次完善个人主页与 12 道核心问卷，以后每期活动即可一键报名！第一轮由 AI 结合主页与问卷全局最优匹配；若第一轮未配上或任一方选择「不太合适」，将自动进入本场「公共心动互选池」，点击头像查看主页、双向心动立即解锁微信号！",
    organizerId,
    ts,
  );

  // 已揭晓且已完成双向确认的历史试运行场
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
      "历史演示场次：两对已完成第一轮确认解锁联系方式，未配对者自动进入本场公共心动互选池。",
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

  // 当前开放报名的活动场次
  const openAt = new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString();
  const closeAt = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
  const revealAt = new Date(Date.now() + 7 * 24 * 3600 * 1000 + 6 * 3600 * 1000).toISOString();
  const live = await db
    .prepare(
      `INSERT INTO sessions (title, description, signup_opens_at, signup_closes_at, reveal_starts_at, reveal_ends_at, status, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?, ?)`,
    )
    .run(
      "东南集市 · 第一期线上心动一周CP",
      "完善一次个人主页与 12 题核心问卷即可一键报名！第一轮 AI 匹配发布后可双向确认；未匹配或选择「不太合适」的同学自动进入公共心动互选池。",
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

  // 跑历史试运行场匹配（autoConfirm=true 代表历史场双方已完成确认）
  await runSessionMatch(trialId, { actorId: organizerId, auto: false, autoConfirm: true });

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
