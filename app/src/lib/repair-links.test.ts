import { test } from "node:test";
import assert from "node:assert/strict";
import { fallbackRoute, repairLinks, replaceLinks, shoppingLinks } from "../data/repair-links.ts";

test("쉬운 DIY는 직접 고치기", () => assert.equal(fallbackRoute("appliance", "easy", false), "diy"));
test("위험한 고장은 쉬워도 서비스센터", () => assert.equal(fallbackRoute("appliance", "easy", true), "service_center"));
test("옷은 수선집", () => assert.equal(fallbackRoute("clothing", "pro", false), "local_shop"));
test("삼성 가전 서비스센터는 전화번호 포함", () => {
  const l = repairLinks("service_center", "samsung", "microwave", "appliance");
  assert.equal(l[0].tel, "1588-3366");
});
test("제조사 모르면 지도 검색만 (1372는 여기 없음)", () => {
  const l = repairLinks("service_center", "other", "microwave", "appliance");
  assert.ok(l.every((x) => !x.tel) && l.some((x) => x.url.includes("map.kakao.com")));
});
test("쇼핑 링크는 검색어를 인코딩", () => {
  assert.ok(shoppingLinks("보풀 제거기")[0].url.endsWith(encodeURIComponent("보풀 제거기")));
});
test("가전을 바꾸면 폐가전 무상 수거", () => assert.equal(replaceLinks("appliance")[0].tel, "1599-0903"));
test("옷을 바꾸면 기부처와 의류수거함 (폐가전 수거 아님)", () => {
  const l = replaceLinks("clothing");
  assert.ok(l.some((x) => x.url.includes("beautifulstore")) && l.some((x) => x.label.includes("의류수거함")) && l.every((x) => x.tel !== "1599-0903"));
});
test("운동화는 구두 수선 검색", () => assert.ok(repairLinks("local_shop", "other", "sneakers", "clothing")[0].label.includes("구두 수선")));
