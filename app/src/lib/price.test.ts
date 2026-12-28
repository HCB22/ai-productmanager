import { test } from "node:test";
import assert from "node:assert/strict";
import { PRICE_SOURCE_TEXT, newPriceLabel, parsePrice, pickPrice } from "./price.ts";
import { decide } from "./verdict.ts";

test("가격 읽기", () => {
  assert.equal(parsePrice("3만"), 30000);
  assert.equal(parsePrice("3만원"), 30000);
  assert.equal(parsePrice("30,000"), 30000);
  assert.equal(parsePrice("3만5천"), 35000);
  assert.equal(parsePrice("1.5만"), 15000);
  assert.equal(parsePrice("삼만"), null);
  assert.equal(parsePrice(""), null);
});
const table = { newPriceMin: 60000, newPriceMax: 250000 };
test("직접 적은 가격이 먼저", () => assert.deepEqual(pickPrice(table, 30000, { min: 90000, max: 120000 }), { min: 30000, max: 30000, source: "user" }));
test("AI 추정 가격 사용", () => assert.equal(pickPrice(table, null, { min: 90000, max: 120000 }).source, "ai"));
test("터무니없는 AI 추정은 버림", () => assert.equal(pickPrice(table, null, { min: 5000000, max: 9000000 }).source, "table"));
test("3만원 운동화에 수선비 2만원이면 바꾸기", () => {
  const p = pickPrice(table, 30000);
  assert.equal(decide({ diy: "normal", repairMax: 20000, newPriceMin: p.min, newPriceMax: p.max, age: "1to3" }), "replace");
});
test("같은 수선비라도 20만원 운동화면 고치기", () => {
  const p = pickPrice(table, 200000);
  assert.equal(decide({ diy: "normal", repairMax: 20000, newPriceMin: p.min, newPriceMax: p.max, age: "1to3" }), "repair");
});
test("표에서 가져온 새 제품 가격은 예시라고 밝힘", () => {
  assert.equal(newPriceLabel("table"), "새로 사는 값 (예시 가격)");
  assert.equal(newPriceLabel("ai"), "새로 사는 값 (AI 추정)");
  assert.equal(newPriceLabel("user"), "산 값");
  assert.match(PRICE_SOURCE_TEXT.table, /예시 가격/);
});
