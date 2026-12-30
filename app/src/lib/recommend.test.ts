import { test } from "node:test";
import assert from "node:assert/strict";
import { FAULTS, OTHER_FAULTS, UNPRICED_FAULTS, faultById, itemById } from "../data/faults.ts";
import { recommend } from "./recommend.ts";
import { routeForVerdict } from "./verdict.ts";

const f = (id: string) => faultById(id)!;
test("추천: 쉬운 고장은 직접, 전문가 고장은 서비스센터(AS)로 분명하게 나눔", () => {
  const self = recommend({ verdict: "diy", route: "diy", fault: f("kettle-scale"), itemId: "kettle" })!;
  assert.deepEqual([self.who, self.title], ["self", "직접 고치는 걸 추천해요"]); assert.match(self.reason, /안 되면 서비스센터\(AS\)에 맡기세요/);
  const pro = recommend({ verdict: "repair", route: "service_center", fault: f("phone-battery"), itemId: "smartphone" })!;
  assert.deepEqual([pro.who, pro.title], ["pro", "서비스센터(AS)에 맡기는 걸 추천해요"]); assert.match(pro.reason, /직접 고치면 다칠 수 있어요/);
  assert.match(recommend({ verdict: "repair", route: "service_center", fault: f("phone-screen"), itemId: "smartphone" })!.reason, /전문 도구/);
});
test("추천: 옷·신발·가방은 맞는 수선집, 고민되는 결론이면 '고친다면'을 붙임", () => {
  const t = (id: string) => recommend({ verdict: "repair", route: "local_shop", fault: f(id), itemId: f(id).itemId })!.title;
  assert.equal(t("padding-zipper-full"), "수선집에 맡기는 걸 추천해요"); assert.equal(t("shoes-heel"), "구두 수선집에 맡기는 걸 추천해요"); assert.equal(t("bag-zipper"), "가방 수선집에 맡기는 걸 추천해요");
  assert.equal(recommend({ verdict: "consider", route: "service_center", fault: f("phone-screen"), itemId: "smartphone" })!.title, "고친다면 서비스센터(AS)에 맡기는 걸 추천해요");
});
test("추천: 바꾸기 결론에는 고치는 방법을 추천하지 않음", () => {
  assert.equal(recommend({ verdict: "replace", route: "service_center", fault: f("kettle-switch"), itemId: "kettle" }), null);
});
test("안전: 위험한 증상이나 전문가 고장, 안전 주의가 있는 고장은 어떤 경우에도 직접 고치라고 추천하지 않음", () => {
  for (const x of [...FAULTS, ...UNPRICED_FAULTS, ...OTHER_FAULTS]) for (const route of ["diy", "service_center", "local_shop"] as const) for (const verdict of ["diy", "repair", "consider", null] as const) {
    assert.equal(recommend({ verdict, route, fault: x, itemId: x.itemId, danger: true })!.who, "pro", x.id);
    if (x.diy === "pro" || x.safety) assert.equal(recommend({ verdict, route, fault: x, itemId: x.itemId })!.who, "pro", x.id);
  }
});
test("추천과 할 일이 늘 같음: 쉬운 고장은 AI가 수리처를 어떻게 골라도 직접", () => {
  for (const x of FAULTS) for (const ai of ["diy", "service_center", "local_shop"] as const) for (const verdict of ["repair", "consider"] as const) {
    const route = routeForVerdict(verdict, ai, x, itemById(x.itemId)!.category);
    assert.equal(recommend({ verdict, route, fault: x, itemId: x.itemId })!.who === "self", route === "diy", x.id);
    if (x.diy === "easy") assert.equal(route, "diy", x.id);
  }
});
