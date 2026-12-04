import { test } from "node:test";
import assert from "node:assert/strict";
import { pairwiseScore, hardFilter, runMatching, DEFAULT_THRESHOLD } from "../src/match.js";
import { LIN, GU, CHEN, ZHOU, SHEN, JIANG } from "../src/seed.js";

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

const lin = person(1, LIN);
const gu = person(2, GU);
const chen = person(3, CHEN);
const zhou = person(4, ZHOU);
const shen = person(5, SHEN);
const jiang = person(6, JIANG);

test("硬过滤：性别意向须双向满足", () => {
  assert.equal(hardFilter(lin, gu).ok, true);
  assert.equal(hardFilter(shen, lin).ok, false);
  assert.equal(hardFilter(shen, gu).ok, false);
  assert.equal(hardFilter(lin, lin).ok, false);
});

test("硬过滤：年龄须落入对方可接受范围", () => {
  assert.equal(hardFilter(jiang, lin).ok, false);
  assert.equal(hardFilter(jiang, chen).ok, false);
  assert.equal(hardFilter(lin, gu).ok, true);
});

test("互补口令的配对分数显著高于无关配对", () => {
  const lg = pairwiseScore(lin, gu);
  const cz = pairwiseScore(chen, zhou);
  const lj = pairwiseScore(lin, jiang);
  assert.equal(lg.eligible, true);
  assert.equal(cz.eligible, true);
  assert.ok(lg.score >= 70, `林疏影-顾承川 分数过低: ${lg.score}`);
  assert.ok(cz.score >= 65, `陈晚宁-周予安 分数过低: ${cz.score}`);
  assert.equal(lj.eligible, false);
});

test("对称性：A-B 与 B-A 分数相同", () => {
  assert.equal(pairwiseScore(lin, gu).score, pairwiseScore(gu, lin).score);
  assert.equal(pairwiseScore(chen, zhou).score, pairwiseScore(zhou, chen).score);
});

test("批量匹配：两对比配成功，沈清和与江行远未匹上", () => {
  const result = runMatching([lin, gu, chen, zhou, shen, jiang], { threshold: DEFAULT_THRESHOLD });
  assert.equal(result.pairCount, 2);
  assert.equal(result.unmatchedCount, 2);
  const keys = result.matched.map((p) => [p.a, p.b].sort().join("-")).sort();
  assert.deepEqual(keys, ["1-2", "3-4"]);
  assert.ok(result.unmatched.includes(5));
  assert.ok(result.unmatched.includes(6));

  const letterLin = result.letters.find((l) => l.userId === 1);
  const letterShen = result.letters.find((l) => l.userId === 5);
  assert.equal(letterLin.partnerId, 2);
  assert.ok(letterLin.score >= 70);
  assert.ok(letterLin.reasonText.includes("匹配指数"));
  assert.ok(letterLin.topics.length >= 1);
  assert.ok(letterLin.cautions.length >= 1);
  assert.equal(letterShen.partnerId, null);
  assert.ok(letterShen.reasonText.includes("没有") || letterShen.reasonText.includes("下一场"));
});

test("低于阈值的配对不会被锁上", () => {
  const result = runMatching([lin, gu], { threshold: 101 });
  assert.equal(result.pairCount, 0);
  assert.equal(result.unmatchedCount, 2);
});

test("奇数人群会留下未匹配者", () => {
  const result = runMatching([lin, gu, chen], { threshold: 40 });
  assert.equal(result.pairCount, 1);
  assert.equal(result.unmatchedCount, 1);
});
