/** 松遇 v1 问卷：30 道必答题，五段结构。 */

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

export const SECURITY_NEEDS = [
  "稳定回复和出现",
  "明确表达喜欢和在意",
  "主动规划见面",
  "冲突时不失联",
  "愿意介绍自己的朋友和生活",
  "尊重我的边界",
];

export const LOVE_EXPRESSIONS = [
  "主动找话题聊天",
  "记住细节并回应",
  "安排见面",
  "直接表达欣赏",
  "默默付出和帮忙",
  "分享我的真实生活",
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
    title: "基本信息",
    epigraph: "知人者智，自知者明。",
    source: "《道德经》",
    questionIds: ["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8"],
  },
  {
    id: "attraction",
    title: "吸引力与预期",
    epigraph: "有美一人，清扬婉兮。",
    source: "《诗经·野有蔓草》",
    questionIds: ["q9", "q10", "q11", "q12", "q13", "q14"],
  },
  {
    id: "lifestyle",
    title: "生活方式",
    epigraph: "琴瑟在御，莫不静好。",
    source: "《诗经·女曰鸡鸣》",
    questionIds: ["q15", "q16", "q17", "q18", "q19", "q20", "q21"],
  },
  {
    id: "emotion",
    title: "情感风格",
    epigraph: "言念君子，温其如玉。",
    source: "《诗经·小戎》",
    questionIds: ["q22", "q23", "q24", "q25", "q26"],
  },
  {
    id: "future",
    title: "未来规划",
    epigraph: "执子之手，与子偕老。",
    source: "《诗经·击鼓》",
    questionIds: ["q27", "q28", "q29", "q30"],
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
    id: "q3",
    section: "basic",
    type: "single",
    required: true,
    text: "我来这里最主要是想",
    options: ["寻找认真恋爱对象", "先认真认识，再决定是否发展关系", "寻找高质量新朋友"],
  },
  {
    id: "q4",
    section: "basic",
    type: "single",
    required: true,
    text: "我现在的身份是",
    options: ["本科生", "硕士生", "博士生", "已毕业校友", "教职工或研究人员"],
  },
  {
    id: "q5",
    section: "basic",
    type: "single",
    required: true,
    text: "我主要活动的校区是",
    options: ["九龙湖", "四牌楼", "丁家桥", "多个校区往返"],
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
    id: "q8",
    section: "basic",
    type: "single",
    required: true,
    text: "未来一到三年，我更可能",
    options: [
      "大概率留在南京",
      "可能去长三角其他城市",
      "可能去北上广深",
      "可能回家乡或其他城市",
      "可能出国或出境",
      "暂时不确定",
    ],
  },
  {
    id: "q9",
    section: "attraction",
    type: "likert",
    required: true,
    text: "在社交场合里，我更像",
    left: "很外向，容易主动",
    right: "偏内向，更习惯慢慢熟",
  },
  {
    id: "q10",
    section: "attraction",
    type: "likert",
    required: true,
    text: "哪种气质更容易吸引我",
    left: "温和亲近",
    right: "清冷克制",
  },
  {
    id: "q11",
    section: "attraction",
    type: "multi",
    required: true,
    text: "最吸引我的特质是",
    options: TRAITS,
    minSelect: 2,
    maxSelect: 5,
  },
  {
    id: "q12",
    section: "attraction",
    type: "multi",
    required: true,
    text: "我希望别人先感受到我的",
    options: TRAITS,
    minSelect: 2,
    maxSelect: 5,
  },
  {
    id: "q13",
    section: "attraction",
    type: "multi",
    required: true,
    text: "最让我心动的瞬间通常是",
    options: HEART_MOMENTS,
    minSelect: 1,
    maxSelect: 3,
  },
  {
    id: "q14",
    section: "attraction",
    type: "likert",
    required: true,
    text: "日常审美和打理程度会影响我的愉悦感",
    left: "极度不认同",
    right: "极度认同",
  },
  {
    id: "q15",
    section: "lifestyle",
    type: "likert",
    required: true,
    text: "我的作息更接近",
    left: "夜猫子",
    right: "早起型",
  },
  {
    id: "q16",
    section: "lifestyle",
    type: "likert",
    required: true,
    text: "我的生活节奏更接近",
    left: "松弛随性",
    right: "计划明确、效率优先",
  },
  {
    id: "q17",
    section: "lifestyle",
    type: "multi",
    required: true,
    text: "在东大或南京，周末更想怎么过",
    options: WEEKEND_OPTIONS,
    minSelect: 1,
    maxSelect: 4,
  },
  {
    id: "q18",
    section: "lifestyle",
    type: "single",
    required: true,
    text: "希望恋爱中的见面频率是",
    options: ["几乎每天", "一周两三次", "一周一次", "两周或更久一次"],
  },
  {
    id: "q19",
    section: "lifestyle",
    type: "likert",
    required: true,
    text: "关系里「各自有空间」对我来说",
    left: "非常重要",
    right: "更想高频陪伴",
  },
  {
    id: "q20",
    section: "lifestyle",
    type: "multi",
    required: true,
    text: "我最稳定、最真实的兴趣是",
    options: INTERESTS,
    minSelect: 3,
    maxSelect: 6,
  },
  {
    id: "q21",
    section: "lifestyle",
    type: "single",
    required: true,
    text: "关于吸烟，我更接近",
    options: [
      "自己从不吸烟，也更希望对方不吸",
      "自己不吸，但可以接受对方偶尔吸",
      "自己偶尔吸，也能理解对方",
      "对此比较随和",
    ],
  },
  {
    id: "q22",
    section: "emotion",
    type: "likert",
    required: true,
    text: "对方几小时没回消息时，我通常",
    left: "完全不受影响",
    right: "会明显在意",
  },
  {
    id: "q23",
    section: "emotion",
    type: "likert",
    required: true,
    text: "感到不安或发生矛盾时，我更倾向",
    left: "先自己冷静消化",
    right: "希望马上和对方说清楚",
  },
  {
    id: "q24",
    section: "emotion",
    type: "multi",
    required: true,
    text: "更有安全感的表达方式是",
    options: SECURITY_NEEDS,
    minSelect: 1,
    maxSelect: 3,
  },
  {
    id: "q25",
    section: "emotion",
    type: "likert",
    required: true,
    text: "对方有关系很好的异性朋友时，我更接近",
    left: "比较介意",
    right: "比较信任",
  },
  {
    id: "q26",
    section: "emotion",
    type: "multi",
    required: true,
    text: "喜欢一个人时，我更可能怎样表达",
    options: LOVE_EXPRESSIONS,
    minSelect: 1,
    maxSelect: 3,
  },
  {
    id: "q27",
    section: "future",
    type: "likert",
    required: true,
    text: "现在的我更偏向",
    left: "更重视生活平衡",
    right: "更追求极致投入和结果",
  },
  {
    id: "q28",
    section: "future",
    type: "likert",
    required: true,
    text: "关于婚姻的态度，我更接近",
    left: "暂时不考虑婚姻",
    right: "是重要人生目标",
  },
  {
    id: "q29",
    section: "future",
    type: "single",
    required: true,
    text: "希望亲密关系更像",
    options: ["两个独立的人并肩同行", "可以互相依赖、深度绑定", "视具体阶段动态调整"],
  },
  {
    id: "q30",
    section: "future",
    type: "multi",
    required: true,
    text: "最不能妥协的长期关系底线是",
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
