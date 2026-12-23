import { test } from "node:test";
import assert from "node:assert/strict";
import { effectiveOwnership, landlordMessage, routeFor } from "./ownership.ts";
import { buildShareText } from "./share.ts";

test("옷은 항상 내 물건", () => assert.equal(effectiveOwnership("clothing", "rental_sub"), "own"));
test("가전은 고른 대로", () => assert.equal(effectiveOwnership("appliance", "rental_option"), "rental_option"));
test("렌탈이면 직접 고치기 대신 서비스센터", () => assert.equal(routeFor("diy", "rental_sub"), "service_center"));
test("월세 옵션은 경로를 바꾸지 않음", () => assert.equal(routeFor("diy", "rental_option"), "diy"));
test("집주인 문자에 품목과 증상", () => {
  const m = landlordMessage("전자레인지", "안 데워져요");
  assert.ok(m.includes("전자레인지") && m.includes("안 데워져요"));
});

test("공유 글에 결론·비용·연락처, 사진 없음", () => {
  const t = buildShareText({
    itemName: "전자레인지",
    symptom: "안 데워져요",
    title: "고치는 게 이득이에요",
    repairRange: "3만원 ~ 8만원",
    priceRange: "9만원 ~ 25만원",
    cause: "마그네트론 고장",
    contact: { name: "삼성전자서비스", tel: "1588-3366" },
  });
  assert.ok(t.includes("전자레인지 — 안 데워져요"));
  assert.ok(t.includes("→ 고치는 게 이득이에요"));
  assert.ok(t.includes("예상 수리비 3만원 ~ 8만원 / 새 제품 가격 9만원 ~ 25만원"));
  assert.ok(t.includes("1588-3366"));
  assert.ok(t.includes("참고용"));
});
test("AI가 답한 결과를 보낼 때만 AI 고지 문구가 붙음", () => {
  const s = { itemName: "드라이기", symptom: "", title: "판단하기 어려워요" };
  assert.ok(buildShareText({ ...s, ai: true }).includes("AI가 만든 답변이며 틀릴 수 있습니다"));
  assert.ok(!buildShareText(s).includes("AI"));
});
test("증상·비용이 없어도 글이 만들어짐", () => {
  const t = buildShareText({ itemName: "드라이기", symptom: "", title: "판단하기 어려워요" });
  assert.ok(t.startsWith("[고칠지도] 드라이기\n→ 판단하기 어려워요"));
  assert.ok(!t.includes("예상 수리비"));
});
