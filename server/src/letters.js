function joinZh(list, empty = "") {
  const items = (list || []).filter(Boolean);
  if (!items.length) return empty;
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]}和${items[1]}`;
  return `${items.slice(0, -1).join("、")}和${items[items.length - 1]}`;
}

function clampSentences(parts, max = 4) {
  return parts.filter(Boolean).slice(0, max);
}

export function buildLetter({ kind, self, partner, score, insights, eligibleCount = 0, poolSize = 0, aiNote = null }) {
  if (kind === "unmatched") {
    let extra = "第一轮算法没有为你锁定单一配对，但你的活动才刚刚开始——系统已为你自动开启本场「公共心动互选池」。";
    if (poolSize <= 1) {
      extra = "本场目前报名人数较少，第一轮暂未锁定配对；你已自动进入本场「心动互选池」。";
    } else if (eligibleCount === 0) {
      extra = "第一轮按严格年龄与意向条件暂未直接命中，系统已将你自动转入本场「公共心动互选池」，你可以自由浏览池内同学主页并发起心动互选。";
    }
    return {
      reasonText: `${extra}你可以随时点击导航栏「心动互选」随机滑卡或点击头像查看池内同学主页，一旦双向心动即可立即解锁微信号！`,
      topics: ["前往「心动互选池」看看同场单身同学的实时主页", "在「个人资料」补充几句有趣的自我介绍或照片，能大幅提升被回选率"],
      cautions: ["未达成双向确认前，你的微信号与联系方式绝对保密，不会对任何人公开。"],
    };
  }

  const campus = partner.campus || partner.answers?.q5?.value || "";
  const reasons = [];

  if (score >= 80) {
    reasons.push(`这一次的匹配指数是 ${score}。你们在问卷与个人主页上的同频程度很高，是一场非常值得开启的相遇。`);
  } else if (score >= 65) {
    reasons.push(`这一次的匹配指数是 ${score}。你们有着清晰的共同交集，又保留了恰到好处的互补感。`);
  } else {
    reasons.push(`这一次的匹配指数是 ${score}。在满足彼此核心门槛的基础上，你们有不少值得深入聊聊的切面。`);
  }

  if (aiNote?.reason) {
    reasons.push(aiNote.reason);
  } else {
    if (insights.sameCampus && campus) {
      reasons.push(`你们平时都主要在${campus}活动，约顿食堂或者傍晚散步都很顺路。`);
    } else if (insights.campuses?.filter(Boolean).length === 2) {
      reasons.push(`一个常在${insights.campuses[0]}，一个常在${insights.campuses[1]}，周末约在地铁沿线或校园见一面会很有仪式感。`);
    }

    if (insights.intents?.[0] && insights.intents[0] === insights.intents[1]) {
      reasons.push(`你们参加本期活动的心意一致：都希望「${insights.intents[0]}」。`);
    }

    if (insights.sharedInterests?.length) {
      reasons.push(`兴趣上，你们都喜欢${joinZh(insights.sharedInterests.slice(0, 3))}，天然就有聊不完的开场话题。`);
    }
    if (insights.sharedWeekend?.length) {
      reasons.push(`对于周末的打开方式，你们都向往${joinZh(insights.sharedWeekend.slice(0, 2))}。`);
    }
    if (insights.sharedDeal?.length) {
      reasons.push(`在亲密关系底线上，你们都格外看重「${insights.sharedDeal[0]}」。`);
    }
  }

  const topics = [...(aiNote?.topics || [])];
  for (const item of insights.sharedWeekend || []) {
    if (topics.length >= 3) break;
    topics.push(`可以约一次：${item}`);
  }
  for (const item of insights.sharedInterests || []) {
    if (topics.length >= 3) break;
    const t = `聊聊彼此都喜欢的${item}`;
    if (!topics.includes(t)) topics.push(t);
  }
  if (insights.sameCampus && campus && topics.length < 3) {
    topics.push(`聊聊在${campus}最常去的食堂窗口或散步路线`);
  }
  if (topics.length < 3) topics.push("从对方个人主页里写的简介或最近在听的一首歌聊起");

  const cautions = [];
  if (!insights.sameCampus && insights.campuses?.filter(Boolean).length === 2) {
    cautions.push("你们不在同一校区，第一次见面建议选双方都方便的地铁站旁咖啡馆或校园公共区域。");
  }
  if (insights.conflictDiff >= 3) {
    cautions.push("遇到分歧时，一个习惯先安静消化，一个希望当天说开——提前知道这一点，就能给彼此多留一点温柔耐心。");
  }
  if (insights.meeting?.[0] && insights.meeting[1] && insights.meeting[0] !== insights.meeting[1]) {
    cautions.push(`期望见面频率分别是「${insights.meeting[0]}」和「${insights.meeting[1]}」，刚开始可以从轻松无压力的节奏试起。`);
  }
  cautions.push("第一轮需双方均点击「同意匹配」后才会向彼此解锁微信号；若任一方觉得不太合适选择「否」，双方都将自动进入公共心动互选池。");

  return {
    reasonText: clampSentences(reasons, 5).join(""),
    topics: topics.slice(0, 3),
    cautions: [...new Set(cautions)].slice(0, 4),
  };
}

export { joinZh };
