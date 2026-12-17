import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanTel, contactSteps } from "./contacts.ts";
import { MAKERS, makerLinks, matchBrand, resolveBrand } from "../data/repair-links.ts";
import { partnerLinks } from "../data/repair-shops.ts";

test("사진에서 읽은 제품 이름으로 회사 찾기", () => {
  assert.equal(matchBrand("삼성 비스포크 제트"), "samsung");
  assert.equal(matchBrand("Dyson V11"), "dyson");
  assert.equal(matchBrand("이름 모를 전기포트"), "other");
});
test("회사 순서: 칩 > 제품 이름 > 사진", () => {
  assert.deepEqual(resolveBrand("lg", "삼성 전자레인지", "쿠쿠"), { brand: "lg", from: "chip" });
  assert.deepEqual(resolveBrand("other", "쿠쿠 밥솥", "삼성"), { brand: "cuckoo", from: "name" });
  assert.deepEqual(resolveBrand("other", "", "제조원: 쿠첸"), { brand: "cuchen", from: "photo" });
});
test("확인한 회사는 번호, 확인 못 한 회사는 '확인 필요'", () => {
  assert.equal(makerLinks("samsung")[0].tel, "1588-3366");
  const coway = makerLinks("coway");
  assert.ok(coway[0].label.includes("확인 필요") && !coway[0].tel);
  for (const m of MAKERS) if (m.verified) assert.ok(m.tel && m.source.startsWith("https://"), m.id);
});
test("표에 있는 회사: 서비스센터가 ①, 1372는 맨 끝", () => {
  const s = contactSteps({ brand: "lg", itemId: "microwave" });
  assert.equal(s[0].id, "maker");
  assert.equal(s.at(-1)!.id, "last");
  assert.ok(s.at(-1)!.links.some((l) => l.tel === "1372"));
  assert.ok(!s.some((x) => x.id === "label"));
});
test("표에 없는 회사: 라벨 → 구매처 → 근처 → 1372", () => {
  const s = contactSteps({ brand: "other", itemId: "kettle", label: { maker: "(주)한빛전기", tel: "031-123-4567", kcNumber: null }, purchase: "online" });
  assert.deepEqual(s.map((x) => x.id), ["label", "purchase", "nearby", "last"]);
  assert.equal(s[0].links[0].tel, "031-123-4567");
});
test("라벨이 없으면 KC 인증번호 조회 안내", () => {
  const s = contactSteps({ brand: "other", itemId: "kettle" });
  assert.ok(s[0].links.some((l) => l.url.includes("safetykorea")));
});
test("전화번호 모양이 아니면 버림", () => {
  assert.equal(cleanTel("1588 3366"), "15883366");
  assert.equal(cleanTel("02-123-4567"), "02-123-4567");
  assert.equal(cleanTel("ABC-1234"), null);
  assert.equal(cleanTel("12"), null);
});
test("무거운 물건은 출장 기사 찾기를 먼저", () => {
  const s = contactSteps({ brand: "other", itemId: "microwave" }).find((x) => x.id === "nearby")!;
  assert.ok(s.links[0].url.includes("soomgo"));
});
test("제휴 수리점은 근처 수리점 맨 위 (지금은 비어 있음)", () => {
  assert.deepEqual(partnerLinks("appliance", "kettle"), []);
  const shop = { name: "남구 가전수리", area: "대구 남구", tel: "053-000-0000", categories: ["appliance" as const], checkedAt: "2026-12-17" };
  const s = contactSteps({ brand: "other", itemId: "kettle", partners: [shop] }).find((x) => x.id === "nearby")!;
  assert.ok(s.links[0].label.startsWith("[제휴]"));
});
