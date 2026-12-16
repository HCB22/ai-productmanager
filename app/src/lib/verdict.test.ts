import { test } from "node:test";
import assert from "node:assert/strict";
import { decide } from "./verdict.ts";

const base = { newPriceMin: 100000, newPriceMax: 100000 };

test("쉬운 DIY + 저렴하면 직접 고치기", () => {
  assert.equal(decide({ ...base, diy: "easy", repairMax: 5000, age: "1to3" }), "diy");
});
test("수리비 40% 이하면 고치기", () => {
  assert.equal(decide({ ...base, diy: "pro", repairMax: 40000, age: "1to3" }), "repair");
});
test("5년 이상 + 수리비 30% 이상이면 바꾸기", () => {
  assert.equal(decide({ ...base, diy: "pro", repairMax: 30000, age: "gt5" }), "replace");
});
test("5년 이상이어도 쉬운 DIY면 직접 고치기", () => {
  assert.equal(decide({ ...base, diy: "easy", repairMax: 0, age: "gt5" }), "diy");
});
test("수리비가 40~60%면 고민", () => {
  assert.equal(decide({ ...base, diy: "pro", repairMax: 50000, age: "lt1" }), "consider");
});
test("수리비가 새 제품 값의 60% 이상이면 새것이어도 바꾸기", () => {
  assert.equal(decide({ ...base, diy: "pro", repairMax: 70000, age: "lt1" }), "replace");
});
