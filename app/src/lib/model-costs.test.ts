import { test } from "node:test";
import assert from "node:assert/strict";
import { FAULTS, REF_SOURCE, faultById, itemById, priceTable, repairCost } from "../data/faults.ts";
import { MODELS, findModel, modelsFor } from "../data/models.ts";
import type { Brand } from "../data/repair-links.ts";
import { costRows } from "./costs.ts";
import { pickPrice } from "./price.ts";
import { decide } from "./verdict.ts";

const id = (item: string, text: string, brand: Brand = "other") => findModel(item, text, brand)?.model?.name ?? null;
const group = (item: string, text: string, brand: Brand = "other") => findModel(item, text, brand)?.group ?? null;
const cost = (fault: string, text: string, brand: Brand = "other") => repairCost(faultById(fault)!, brand, findModel(faultById(fault)!.itemId, text, brand));

test("제품 이름을 여러 방식으로 적어도 맞는 기종을 찾음", () => {
  for (const [text, want] of [
    ["아이폰 15", "아이폰 15"], ["아이폰15", "아이폰 15"], ["iPhone 15", "아이폰 15"], ["Apple iPhone 15 (블루)", "아이폰 15"], ["아이폰 15 128GB", "아이폰 15"],
    ["아이폰 15 프로", "아이폰 15 프로"], ["아이폰15프로맥스", "아이폰 15 프로 맥스"], ["iPhone 15 Pro Max", "아이폰 15 프로 맥스"], ["아이폰 15 플러스", "아이폰 15 플러스"],
    ["아이폰 13 미니", "아이폰 13 미니"], ["아이폰 SE 3세대", "아이폰 SE 3세대"], ["아이폰 SE2", "아이폰 SE 2세대"], ["아이폰 에어", "아이폰 에어"], ["아이폰 16e", "아이폰 16e"], ["아이폰 XR", "아이폰 XR"], ["아이폰 xs max", "아이폰 XS 맥스"],
    ["갤럭시 S24", "갤럭시 S24"], ["삼성 갤럭시 s24 울트라", "갤럭시 S24 울트라"], ["S24 Ultra", "갤럭시 S24 울트라"], ["갤럭시 S24+", "갤럭시 S24 플러스"], ["갤럭시S24플러스", "갤럭시 S24 플러스"],
    ["갤럭시 Z 폴드7", "갤럭시 Z 폴드7"], ["Galaxy Z Flip 7", "갤럭시 Z 플립7"], ["갤럭시 A36", "갤럭시 A36"], ["Samsung Galaxy S25 5G", "갤럭시 S25"],
    ["SM-S921N", "갤럭시 S24"], ["sm-s928nzkakoo", "갤럭시 S24 울트라"], ["SM-F966N", "갤럭시 Z 폴드7"],
  ]) assert.equal(id("smartphone", text), want, text);
  for (const [text, want] of [["에어팟 프로 2세대", "에어팟 프로 (1·2세대)"], ["에어팟프로", "에어팟 프로 (1·2세대)"], ["AirPods 3", "에어팟 3세대"], ["갤럭시 버즈3 프로", "갤럭시 버즈3 프로"], ["Galaxy Buds2 Pro", "갤럭시 버즈2 프로"], ["버즈2", "갤럭시 버즈2"]])
    assert.equal(id("earbuds", text), want, text);
});
test("회사를 골랐으면 회사 이름 없이 숫자만 적어도 찾음", () => {
  assert.equal(id("smartphone", "15 프로", "apple"), "아이폰 15 프로");
  assert.equal(id("smartphone", "15 프로"), null);
});
test("표에 없는 기종을 비슷한 이름의 다른 기종으로 잘못 보지 않고, 비슷한 기종 묶음으로 봄", () => {
  for (const [text, g] of [["갤럭시 S24 FE", "galaxy-s"], ["갤럭시 S20", "galaxy-s"], ["갤럭시 A54", "galaxy-a"], ["갤럭시 Z 폴드3", "galaxy-fold"], ["갤럭시 Z 플립7 FE", "galaxy-flip"], ["아이폰 6s", "iphone-old"], ["아이폰", null], ["갤럭시", null], ["갤럭시 노트20", null], ["LG 벨벳", null], ["", null], ["갤럭시 S240", null]] as const) {
    assert.equal(id("smartphone", text), null, text);
    assert.equal(group("smartphone", text), g, text);
  }
  assert.equal(id("earbuds", "에어팟 프로 3"), null); assert.equal(id("earbuds", "에어팟 4"), null); assert.equal(id("earbuds", "에어팟 맥스"), null);
  assert.equal(id("kettle", "아이폰 15"), null);
});
test("모든 기종은 자기 이름으로 자기 자신을 찾음", () => {
  for (const m of MODELS) assert.equal(findModel(m.itemId, m.name, "other")?.model?.id, m.id, m.name);
  assert.equal(new Set(MODELS.map((m) => m.id)).size, MODELS.length);
});
test("기종을 알면 아이폰은 값 하나, 갤럭시는 부품 반납 여부에 따른 두 값", () => {
  assert.deepEqual([cost("phone-screen", "아이폰 15").min, cost("phone-screen", "아이폰 15").max], [516000, 516000]);
  assert.deepEqual([cost("phone-screen", "아이폰 SE 3세대").max, cost("phone-battery", "아이폰 17 프로 맥스").max], [253000, 195000]);
  const s = cost("phone-screen", "갤럭시 S24");
  assert.deepEqual([s.min, s.max], [200000, 263000]);
  assert.match(s.note!, /반납/); assert.ok(s.source);
  assert.match(cost("phone-screen", "갤럭시 Z 폴드7").note!, /바깥/);
});
test("기종을 모르면 어떤 기종 기준인지 밝히고 묶음별 범위를 함께 줌", () => {
  const f = faultById("phone-screen")!;
  const none = repairCost(f, "other"), apple = repairCost(f, "apple"), samsung = repairCost(f, "samsung");
  assert.deepEqual([none.min, none.max, none.basis], [198000, 397000, "갤럭시 S"]);
  assert.deepEqual([apple.min, apple.max, apple.basis], [488000, 751000, "아이폰 15 이후"]);
  assert.equal(samsung.basis, "갤럭시 S");
  assert.match(none.source!, /삼성전자서비스.*큐에이드/); assert.doesNotMatch(samsung.source!, /큐에이드/); // 함께 보여 주는 아이폰 값의 출처도 적음
  assert.ok(none.groups!.length >= 7); assert.ok(apple.groups!.every((g) => g.name.startsWith("아이폰"))); assert.ok(samsung.groups!.every((g) => g.name.startsWith("갤럭시")));
  assert.equal(cost("phone-screen", "아이폰 15").groups, undefined);
  assert.equal(cost("phone-screen", "갤럭시 A54").basis, "갤럭시 A");
});
test("기종 고르기 목록은 고른 회사 것만, 회사를 모르면 모두", () => {
  assert.ok(modelsFor("smartphone", "apple").every((m) => m.brand === "apple"));
  assert.ok(modelsFor("smartphone", "samsung").every((m) => m.brand === "samsung"));
  assert.equal(modelsFor("smartphone", "other").length, MODELS.filter((m) => m.itemId === "smartphone").length);
  assert.deepEqual(modelsFor("kettle", "other"), []); assert.deepEqual(modelsFor("smartphone", "lg"), []);
});
test("비싼 기종은 비슷한 새 제품 값과 비교해서, 비싼 수리비만 보고 바꾸라고 하지 않음", () => {
  const verdict = (text: string) => {
    const f = faultById("phone-screen")!, hit = findModel("smartphone", text, "other"), b = hit?.model?.brand ?? "other";
    const p = pickPrice(priceTable(itemById("smartphone")!, b, hit));
    return decide({ diy: f.diy, repairMax: repairCost(f, b, hit).max, newPriceMin: p.min, newPriceMax: p.max, age: "1to3" });
  };
  for (const m of modelsFor("smartphone", "other")) assert.notEqual(verdict(m.name), "replace", m.name);
  assert.equal(verdict("갤럭시 S24"), "repair"); assert.equal(verdict("아이폰 17 프로 맥스"), "consider");
});
test("맡겨야 하는 가전 고장은 출장 점검비(2.7만원)보다 싸게 적지 않음", () => {
  const low = FAULTS.filter((f) => itemById(f.itemId)!.category === "appliance" && f.diy === "pro" && f.repairMin < 30000 && f.id !== "hairdryer-cord").map((f) => f.id);
  assert.deepEqual(low, []);
});
test("직접 하는 값과 맡기는 값을 섞어 0원부터 넓게 적지 않음", () => {
  for (const f of FAULTS) if (f.repairMin === 0) assert.ok(f.repairMax <= 20000, f.id);
  for (const id of ["phone-port", "microwave-turntable", "vacuum-brush", "earbuds-case", "padding-tear", "shoes-scuff"]) assert.ok(faultById(id)!.more, id);
  for (const f of FAULTS) if (f.more) assert.ok(f.more.label && f.more.min <= f.more.max && f.more.max > f.repairMax, f.id);
});
test("진단이 안 될 때 보여 줄 표: 물건의 모든 고장에 값이 있고, 기종을 알면 그 기종 값", () => {
  const rows = costRows("smartphone", "other", findModel("smartphone", "아이폰 15", "other"));
  assert.deepEqual(rows.map((r) => r.faultId), FAULTS.filter((f) => f.itemId === "smartphone").map((f) => f.id));
  assert.equal(rows[0].max, 516000);
  assert.ok(costRows("kettle", "other").every((r) => r.max >= 0 && r.name));
  assert.deepEqual(costRows("other_appliance", "other"), []);
});
test("세탁기·냉장고는 참고 범위만 있고, 결론에 쓰는 수리비로는 섞이지 않음", () => {
  assert.deepEqual(costRows("washer", "lg").find((r) => r.faultId === "washer-motor"), { faultId: "washer-motor", name: "모터·벨트 고장", min: 150000, max: 400000 });
  assert.equal(costRows("fridge", "samsung").find((r) => r.faultId === "fridge-cooling")!.max, 550000);
  assert.ok(costRows("washer", "lg").length >= 7);
  assert.equal(faultById("washer-motor"), undefined);
  assert.match(REF_SOURCE, /공식 가격 아님/);
});
