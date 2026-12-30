import { test } from "node:test";
import assert from "node:assert/strict";
import { UNPRICED_ITEMS, anyFaultsForItem, anyItemById, faultById, itemById, priceTable, repairCost } from "../data/faults.ts";
import { brandsFor, eWasteAnswer } from "../data/repair-links.ts";
import { pickPrice } from "./price.ts";
import { decide } from "./verdict.ts";
import { partText } from "./costs.ts";
import { firstChecks } from "./checks.ts";
import { withPaid } from "./costs.ts";

// 드는 값 가운데 가장 비싼 값(직접 해서 안 될 때 값까지)과, 결론에 쓰는 값
const max = (id: string, brand = "other") => { const c = repairCost(faultById(id)!, brand as "other"); return (c.more ?? c).max; };
const verdict = (id: string, brand = "other") => {
  const f = faultById(id)!, p = pickPrice(priceTable(itemById(f.itemId)!, brand as "other"));
  return decide({ diy: f.diy, repairMax: repairCost(f, brand as "other").max, newPriceMin: p.min, newPriceMax: p.max, age: "1to3" });
};

// 2026-12-23·28에 공식 사이트에서 확인한 가장 비싼 값
test("공식 가격보다 싸게 적혀 있던 수리비 9개가 공식 최고가까지 담음", () => {
  const apple = { "phone-screen": 751000, "phone-battery": 195000, "earbuds-one-side": 150000, "earbuds-case": 150000 };
  for (const [id, won] of Object.entries(apple)) assert.equal(max(id, "apple"), won, id);
  const all = { "vacuum-brush": 152000, "vacuum-filter": 33300, "rice-pot": 115000, "bag-strap": 60000, "bag-zipper": 40000 };
  for (const [id, won] of Object.entries(all)) assert.equal(max(id), won, id);
});
test("공식 값을 쓴 수리비에는 출처가 있음", () => {
  for (const [id, b] of [["phone-screen", "apple"], ["earbuds-case", "apple"], ["vacuum-brush", "other"], ["vacuum-filter", "other"], ["rice-pot", "other"], ["bag-strap", "other"], ["bag-zipper", "other"]]) assert.ok(repairCost(faultById(id)!, b as "apple").source, id);
});
test("애플 수리비는 애플 새 제품 가격과 비교해서, 비싼 수리비만 보고 바꾸라고 하지 않음", () => {
  for (const id of ["phone-screen", "earbuds-one-side"]) assert.equal(verdict(id, "apple"), "consider", id);
  assert.equal(verdict("phone-battery", "apple"), "repair");
  for (const id of ["vacuum-filter", "earbuds-case", "phone-port", "microwave-turntable"]) assert.equal(verdict(id), "diy", id); // 먼저 직접 해 보는 고장
});
test("애플은 휴대폰·이어폰에서만 고를 수 있음", () => {
  const has = (id: string) => brandsFor(id).some((b) => b.id === "apple");
  assert.deepEqual([has("smartphone"), has("earbuds"), has("kettle")], [true, true, false]);
  assert.equal(brandsFor("smartphone").at(-1)!.id, "other");
});
test("세탁기와 냉장고는 고장 목록이 있지만 결론에 쓰는 수리비는 없음", () => {
  assert.deepEqual(UNPRICED_ITEMS.map((i) => i.id), ["washer", "fridge"]);
  for (const { id } of UNPRICED_ITEMS) {
    assert.ok(anyItemById(id));
    assert.equal(itemById(id), undefined);
    assert.ok(anyFaultsForItem(id).length >= 5);
    for (const f of anyFaultsForItem(id)) assert.ok(!("repairMax" in f), f.id);
    assert.equal(eWasteAnswer(id, "세탁기").action.tel, "1599-0903");
  }
});
test("세탁기·냉장고: 전원이 안 켜지면 콘센트부터, 물이 새면 다시 꽂아 보라고 하지 않음", () => {
  const outlet = (itemId: string, fault: string, symptom: string) => firstChecks({ category: "appliance", itemId, symptom, fault: anyFaultsForItem(itemId).find((f) => f.id === fault) }).some((x) => x.includes("다른 콘센트"));
  assert.equal(outlet("washer", "washer-power", "전원이 안 켜져요"), true);
  assert.equal(outlet("fridge", "fridge-power", "전원이 안 켜져요"), true);
  assert.equal(outlet("washer", "washer-leak", "안 켜져요"), false);
});

test("사용자가 낸 돈: 5명 이상이고 표와 크게 다르지 않을 때만, 맡길 때 드는 값에 써요", () => {
  const cost = { min: 40000, max: 80000 }, f = { id: "x", itemId: "kettle", diy: "pro" as const };
  const s = (o = {}) => [{ item: "kettle", fault_id: "x", people: 5, paid_min: 50000, paid_max: 70000, ...o }];
  assert.deepEqual(withPaid(cost, f, s()), { min: 50000, max: 70000, source: "고칠지도 사용자 5명이 실제로 낸 돈" });
  for (const bad of [[], s({ people: 4 }), s({ item: "fan" }), s({ fault_id: "y" }), s({ paid_min: 0 }), s({ paid_max: 40000 }), s({ paid_min: 200000, paid_max: 300000 }), s({ paid_min: 5000, paid_max: 9000 })]) assert.equal(withPaid(cost, f, bad), cost);
  assert.equal(withPaid({ ...cost, basis: "아이폰 15" }, f, s()).min, 40000); // 기종 값이 있으면 그대로
  const easy = { ...f, diy: "easy" as const };
  assert.equal(withPaid(cost, easy, s()), cost); // 직접 하는 값에는 섞지 않음
  const more = withPaid({ min: 0, max: 5000, more: { label: "맡기면", ...cost } }, easy, s());
  assert.deepEqual([more.min, more.max, more.more], [0, 5000, { label: "맡기면", min: 50000, max: 70000 }]);
});
test("세탁기에서 직접 고칠 수 있는 고장에만 LG 공식몰 부품값이 있음", () => {
  for (const f of anyFaultsForItem("washer")) assert.equal(!!f.part, f.diy === "easy", f.id);
  for (const f of anyFaultsForItem("washer")) if (f.part) assert.ok(f.part.url.startsWith("https://www.lge.co.kr/care-accessories/front-load-washer/") && f.part.member < f.part.price, f.id);
});
test("부품값 안내: LG나 회사를 모를 때만. 다른 회사 제품에는 LG 부품을 권하지 않음", () => {
  const drain = anyFaultsForItem("washer").find((f) => f.id === "washer-drain")!;
  assert.equal(partText(drain, "lg"), "직접 갈면 배수펌프 거름망 5,400원부터 (회원 5,100원, 배송비 따로). LG전자 공식몰 드럼 세탁기용이에요. 사기 전에 우리 집 모델에 맞는지 확인하세요.");
  assert.match(partText(drain, "other")!, /^LG 드럼 세탁기라면 직접 갈 때/);
  assert.equal(partText(drain, "samsung"), null);
  assert.equal(partText(anyFaultsForItem("washer").find((f) => f.id === "washer-motor")!, "lg"), null);
});
