import { test } from "node:test";
import assert from "node:assert/strict";
import { FAULTS, ITEMS, faultsForItem } from "../data/faults.ts";
import { mapLinks } from "../data/repair-links.ts";

test("모든 제품에 고장 유형이 2개 이상 있음", () => {
  for (const i of ITEMS) assert.ok(faultsForItem(i.id).length >= 2, `${i.name} 고장 유형 부족`);
});

test("모든 고장 유형이 있는 제품을 가리키고 id가 겹치지 않음", () => {
  const ids = new Set(ITEMS.map((i) => i.id));
  for (const f of FAULTS) assert.ok(ids.has(f.itemId), `${f.id}의 제품 ${f.itemId} 없음`);
  assert.equal(new Set(FAULTS.map((f) => f.id)).size, FAULTS.length);
});

test("모든 제품에 근처 수리점 검색어가 따로 있음", () => {
  for (const i of ITEMS) assert.ok(!mapLinks(i.id)[0].label.includes('"수리점"'), `${i.name} 검색어 없음`);
});

test("수리비·가격 범위가 앞뒤가 맞음", () => {
  for (const i of ITEMS) assert.ok(i.newPriceMin <= i.newPriceMax, i.id);
  for (const f of FAULTS) assert.ok(f.repairMin <= f.repairMax, f.id);
});
