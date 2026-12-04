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

export function buildLetter({ kind, self, partner, score, insights, eligibleCount = 0, poolSize = 0 }) {
  if (kind === "unmatched") {
    let extra = "这一场没有遇见合适的人，并不代表你不值得被认真对待。";
    if (poolSize <= 1) {
      extra = "这一场报名的人还很少，系统没有足够的对象可以比较。下一场人多一些时，机会也会更从容。";
    } else if (eligibleCount === 0) {
      extra = "这一场里，符合你性别意向和年龄范围的报名者很少或没有。你可以在下一场前看看问卷里的期望是否过窄，也可以按自己的节奏继续等。";
    } else {
      extra = "这一场有人报名，但系统没有为你找到足够契合、且双方都合适的配对。不保证每场都有结果，这是机制本身，不是对你的评价。";
    }
    return {
      reasonText: `${extra}问卷可以随时改，下一场也欢迎再来。松遇会继续认真看你写下的那些选择。`,
      topics: ["把问卷再看一眼，改一改最近变化的想法", "下一场开始报名时，给自己留一点时间"],
      cautions: ["结果只对你本人可见，不必向任何人解释这一场的去向。"],
    };
  }

  const name = partner.nickname || "这位同学";
  const campus = partner.campus || partner.answers?.q5?.value || "";
  const reasons = [];

  if (insights.sameCampus && campus) {
    reasons.push(`你们眼下都常在${campus}活动，以后若见面，空间上会少一层奔波。`);
  } else if (insights.campuses?.filter(Boolean).length === 2) {
    reasons.push(`一个多在${insights.campuses[0]}，一个多在${insights.campuses[1]}，若要见面，可能要特意约一次过江或跨校区。`);
  }

  if (insights.intents?.[0] && insights.intents[0] === insights.intents[1]) {
    reasons.push(`这一次，你们来这里的心意相近：都更想${insights.intents[0]}。`);
  } else if (insights.intents?.filter(Boolean).length === 2) {
    reasons.push(`你们来这里的节奏不完全一样（${insights.intents[0]} / ${insights.intents[1]}），值得把期待先说清楚。`);
  }

  if (insights.locations?.[0] && insights.locations[0] === insights.locations[1]) {
    reasons.push(`谈到未来一到三年，你们的方向也比较接近：${insights.locations[0]}。`);
  }

  if (insights.aSeesInB?.length) {
    reasons.push(`你看重的${joinZh(insights.aSeesInB)}，正好是对方希望被看见的一面。`);
  }
  if (insights.sharedTraitsWanted?.length && !insights.aSeesInB?.length) {
    reasons.push(`你们都容易被${joinZh(insights.sharedTraitsWanted)}打动，审美上有重叠。`);
  }
  if (insights.sharedHeart?.length) {
    reasons.push(`让你们心动的瞬间也有交集，例如「${insights.sharedHeart[0]}」。`);
  }
  if (insights.sharedInterests?.length) {
    reasons.push(`兴趣上，你们都喜欢${joinZh(insights.sharedInterests.slice(0, 3))}，这会是很好的开场。`);
  }
  if (insights.sharedWeekend?.length) {
    reasons.push(`周末的想象也有重合：${joinZh(insights.sharedWeekend.slice(0, 2))}。`);
  }
  if (insights.sharedDeal?.length) {
    reasons.push(`在长期关系的底线上，你们都把「${insights.sharedDeal[0]}」看得很重。`);
  }
  if (!reasons.length) {
    reasons.push(`综合问卷里的生活方式、情感节奏和未来打算，系统认为你们值得认真认识一下。`);
  }
  if (score >= 80) {
    reasons.unshift(`这一次的匹配指数是 ${score}。问卷里重叠的部分比较多，是一场值得认真打开的相遇。`);
  } else if (score >= 65) {
    reasons.unshift(`这一次的匹配指数是 ${score}。你们有明显的相近处，也保留了一些不同。`);
  } else {
    reasons.unshift(`这一次的匹配指数是 ${score}。不算完美重合，但在硬条件之外，仍有值得聊聊的地方。`);
  }

  const topics = [];
  for (const item of insights.sharedWeekend || []) {
    topics.push(`可以约一次：${item}`);
    if (topics.length >= 3) break;
  }
  for (const item of insights.sharedInterests || []) {
    if (topics.length >= 3) break;
    const t = `聊聊彼此都喜欢的${item}`;
    if (!topics.includes(t)) topics.push(t);
  }
  if (insights.sameCampus && campus && topics.length < 3) {
    topics.push(`在${campus}找一个都方便的角落，慢慢认识`);
  }
  if (topics.length < 3) topics.push("先从最近在看的一本书、一部剧，或食堂里想再去的窗口聊起");
  if (topics.length < 3) topics.push("问问对方来松遇，最想被认真看到的是哪一面");

  const cautions = [];
  if (!insights.sameCampus && insights.campuses?.filter(Boolean).length === 2) {
    cautions.push(`你们不在同一校区，第一次见面建议选双方都方便的公共场所，并提前说好往返时间。`);
  }
  if (insights.sleepDiff >= 3) {
    cautions.push("作息可能不太一样，聊天和见面的时间需要多迁就一点，避免把晚回消息理解成冷淡。");
  }
  if (insights.spaceDiff >= 3) {
    cautions.push("一个更需要自己的空间，一个可能更希望常见面，频率最好提前商量，不要靠猜测。");
  }
  if (insights.messageDiff >= 3) {
    cautions.push("你们对「及时回复」的在意程度不同，可以早点说明自己通常怎么回消息。");
  }
  if (insights.conflictDiff >= 3) {
    cautions.push("遇到不快时，一个想先冷静，一个想马上说清楚——这不是对错，但需要互相给一点时间。");
  }
  if (insights.marriageDiff >= 3) {
    cautions.push("对婚姻的远近看法不太一样，若关系往前走，这一题值得认真谈，而不要假设对方想的和你一样。");
  }
  if (insights.meeting?.[0] && insights.meeting[1] && insights.meeting[0] !== insights.meeting[1]) {
    cautions.push(`期望的见面频率分别是「${insights.meeting[0]}」和「${insights.meeting[1]}」，可以先按更从容的一边试。`);
  }
  const strict = "自己从不吸烟，也更希望对方不吸";
  if (
    (insights.smoking?.[0] === strict && insights.smoking?.[1]?.includes("自己偶尔吸")) ||
    (insights.smoking?.[1] === strict && insights.smoking?.[0]?.includes("自己偶尔吸"))
  ) {
    cautions.push("对吸烟的接受程度差得比较远，建议一开始就坦诚说明，避免后来说不清。");
  }
  cautions.push("若决定见面，请选人多的公共场所，并把行程告诉信任的朋友。不舒服可以随时结束，也可以在站内举报。");

  return {
    reasonText: clampSentences(reasons, 5).join(""),
    topics: topics.slice(0, 3),
    cautions: [...new Set(cautions)].slice(0, 4),
  };
}

export { joinZh };
