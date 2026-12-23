import { test } from "node:test";
import assert from "node:assert/strict";
import { FAULTS, itemById } from "../data/faults.ts";
import { decide, routeForVerdict } from "./verdict.ts";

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

test("결론이 직접 고치기면 할 일도 직접 고치기 (AI가 수선집을 골라도)", () => {
  assert.equal(routeForVerdict("diy", "local_shop", { diy: "easy" }, "clothing"), "diy");
  assert.equal(routeForVerdict("diy", "service_center", { diy: "easy" }, "appliance"), "diy");
});
test("모든 고장·수리처·나이 조합에서 결론과 할 일이 어긋나지 않음", () => {
  for (const f of FAULTS) for (const age of ["lt1", "1to3", "3to5", "gt5"] as const) for (const route of ["diy", "local_shop", "service_center"] as const) {
    const item = itemById(f.itemId)!;
    const v = decide({ diy: f.diy, repairMax: f.repairMax, newPriceMin: item.newPriceMin, newPriceMax: item.newPriceMax, age });
    const r = routeForVerdict(v, route, f, item.category);
    if (v === "diy") { assert.equal(r, "diy", f.id); assert.ok(!f.safety, `${f.id}: 위험한 고장인데 직접 고치기`); }
    if (f.diy === "pro" || f.safety) assert.notEqual(r, "diy", f.id);
    if (item.category === "clothing") assert.notEqual(r, "service_center", f.id);
  }
});
