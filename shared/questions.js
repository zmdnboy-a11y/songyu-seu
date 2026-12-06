/**
 * 松遇 2.0 核心精简问卷：12 道高区分度黄金题（约 2 分钟完成）。
 * 题号保持与 1.0 兼容（q1, q2, q3, q6, q7, q8, q9, q17, q18, q20, q21, q23, q30 中精选 12 题），
 * 老用户无需重填即可直接报名新活动，同时结合个人主页（简介、理想型、MBTI、照片）供 AI 深度匹配。
 */

export const TRAITS = [
  "真诚",
  "聪明",
  "幽默",
  "温柔",
  "自律",
  "稳定",
  "有野心",
  "有审美",
  "有担当",
  "好奇心强",
  "善于倾听",
  "有自己的热爱",
];

export const HEART_MOMENTS = [
  "被认真倾听",
  "被坚定选择",
  "被温柔照顾",
  "被欣赏和夸奖",
  "一起做成一件事",
  "一起安静待着也不尴尬",
];

export const WEEKEND_OPTIONS = [
  "九龙湖散步或骑行",
  "四牌楼校园闲逛",
  "李文正图书馆自习",
  "梅园或橘园食堂探店",
  "南京城里的咖啡馆或书店",
  "玄武湖或紫金山户外",
  "展览或博物馆",
  "看电影",
  "桌游或剧本杀",
  "球类运动",
  "音乐会或 live",
  "在宿舍好好休息",
];

export const INTERESTS = [
  "阅读",
  "电影剧集",
  "音乐演出",
  "游戏",
  "二次元",
  "健身跑步",
  "球类",
  "户外徒步",
  "摄影",
  "手作绘画",
  "穿搭",
  "展览博物馆",
  "编程科技",
  "学术科研",
  "做饭探店",
  "咖啡甜品",
  "旅行",
  "宠物",
  "写作创作",
];

export const DEALBREAKERS = [
  "不真诚",
  "边界感差",
  "情绪不稳定且拒绝沟通",
  "不忠诚",
  "对未来完全没有规划",
  "价值观冲突过大",
  "不尊重他人",
];

export const SECTIONS = [
  {
    id: "basic",
    title: "硬性门槛与方向",
    epigraph: "知人者智，自知者明。",
    source: "4 题 · 决定基础筛选范围，一次填写长期有效",
    questionIds: ["q1", "q2", "q6", "q7"],
  },
  {
    id: "lifestyle",
    title: "校园日常与兴趣",
    epigraph: "琴瑟在御，莫不静好。",
    source: "4 题 · 决定一周 CP 能否玩到一起",
    questionIds: ["q3", "q17", "q18", "q20"],
  },
  {
    id: "emotion",
    title: "相处节奏与底线",
    epigraph: "言念君子，温其如玉。",
    source: "4 题 · 决定长期相处是否舒服同频",
    questionIds: ["q9", "q21", "q23", "q30"],
  },
];

export const QUESTIONS = [
  {
    id: "q1",
    section: "basic",
    type: "single",
    required: true,
    hardFilter: true,
    text: "我的性别是",
    options: ["男", "女"],
  },
  {
    id: "q2",
    section: "basic",
    type: "single",
    required: true,
    hardFilter: true,
    text: "我希望匹配到的对象性别是",
    options: ["男", "女", "男女均可"],
  },
  {
    id: "q6",
    section: "basic",
    type: "number",
    required: true,
    hardFilter: true,
    text: "我的年龄是",
    hint: "须年满 18 岁。填写周岁。",
    min: 18,
    max: 40,
    unit: "岁",
  },
  {
    id: "q7",
    section: "basic",
    type: "range",
    required: true,
    hardFilter: true,
    text: "我能接受的对方年龄范围",
    hint: "可勾选「不限」。",
    min: 18,
    max: 40,
    unit: "岁",
    allowUnlimited: true,
  },
  {
    id: "q3",
    section: "lifestyle",
    type: "single",
    required: true,
    text: "我参加活动最主要是想",
    options: ["寻找认真恋爱对象", "先认真认识，再决定是否发展关系", "寻找高质量新朋友"],
  },
  {
    id: "q17",
    section: "lifestyle",
    type: "multi",
    required: true,
    text: "如果匹配成功，在东大或南京最想一起做的事",
    options: WEEKEND_OPTIONS,
    minSelect: 1,
    maxSelect: 4,
  },
  {
    id: "q18",
    section: "lifestyle",
    type: "single",
    required: true,
    text: "舒服的线下见面与互动频率是",
    options: ["几乎每天", "一周两三次", "一周一次", "两周或更久一次"],
  },
  {
    id: "q20",
    section: "lifestyle",
    type: "multi",
    required: true,
    text: "我最稳定、最真实的兴趣爱好是",
    options: INTERESTS,
    minSelect: 2,
    maxSelect: 6,
  },
  {
    id: "q9",
    section: "emotion",
    type: "likert",
    required: true,
    text: "在社交与刚认识的阶段，我更像",
    left: "主动热情，容易破冰找话题",
    right: "偏慢热内敛，熟了之后话很多",
  },
  {
    id: "q21",
    section: "emotion",
    type: "single",
    required: true,
    text: "关于吸烟习惯，我的态度是",
    options: [
      "自己从不吸烟，也更希望对方不吸",
      "自己不吸，但可以接受对方偶尔吸",
      "自己偶尔吸，也能理解对方",
      "对此比较随和",
    ],
  },
  {
    id: "q23",
    section: "emotion",
    type: "likert",
    required: true,
    text: "遇到分歧或情绪低落时，我更倾向",
    left: "先自己安静冷静一会儿再聊",
    right: "希望当天温和把话说开，不隔夜",
  },
  {
    id: "q30",
    section: "emotion",
    type: "multi",
    required: true,
    text: "亲密关系里最不能妥协的底线是",
    options: DEALBREAKERS,
    minSelect: 1,
    maxSelect: 3,
  },
];

export const QUESTION_MAP = Object.fromEntries(QUESTIONS.map((q) => [q.id, q]));

export function emptyAnswer(question) {
  if (question.type === "multi") return [];
  if (question.type === "range") {
    return { min: question.min, max: question.max, unlimited: false };
  }
  if (question.type === "number" || question.type === "likert") return null;
  return "";
}

export function validateAnswer(question, value) {
  if (question.type === "single") {
    if (!question.options.includes(value)) return "请选择其中一个选项";
    return null;
  }
  if (question.type === "multi") {
    if (!Array.isArray(value)) return "请选择选项";
    const uniq = [...new Set(value)];
    if (uniq.some((v) => !question.options.includes(v))) return "包含无效选项";
    if (uniq.length < question.minSelect) return `请至少选择 ${question.minSelect} 项`;
    if (uniq.length > question.maxSelect) return `最多选择 ${question.maxSelect} 项`;
    return null;
  }
  if (question.type === "likert") {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1 || n > 7) return "请在 1 到 7 之间选择";
    return null;
  }
  if (question.type === "number") {
    const n = Number(value);
    if (!Number.isInteger(n)) return "请填写整数";
    if (n < question.min || n > question.max) return `请填写 ${question.min}–${question.max} 之间的数字`;
    return null;
  }
  if (question.type === "range") {
    if (!value || typeof value !== "object") return "请设置范围";
    if (value.unlimited) return null;
    const min = Number(value.min);
    const max = Number(value.max);
    if (!Number.isInteger(min) || !Number.isInteger(max)) return "请填写整数范围";
    if (min < question.min || max > question.max || min > max) return "年龄范围不完整或超出允许区间";
    return null;
  }
  return "未知题型";
}

export function isSurveyComplete(answers) {
  return QUESTIONS.every((q) => {
    const rec = answers?.[q.id];
    if (!rec || rec.value === undefined || rec.value === null || rec.value === "") return false;
    return !validateAnswer(q, rec.value);
  });
}

export function completionCount(answers) {
  return QUESTIONS.filter((q) => {
    const rec = answers?.[q.id];
    if (!rec || rec.value === undefined || rec.value === null || rec.value === "") return false;
    return !validateAnswer(q, rec.value);
  }).length;
}
