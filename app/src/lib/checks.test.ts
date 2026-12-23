import { test } from "node:test";
import assert from "node:assert/strict";
import { anyFaultById, anyItemById, faultById } from "../data/faults.ts";
import { STOP_NOW, firstChecks, isDanger } from "./checks.ts";

const checks = (faultId: string, symptom: string) => {
  const fault = anyFaultById(faultId)!;
  return firstChecks({ category: anyItemById(fault.itemId)!.category, itemId: fault.itemId, symptom, fault });
};
const outlet = (l: string[]) => l.some((x) => x.includes("다른 콘센트"));

test("전원이 안 켜지면 콘센트부터 확인", () => {
  for (const id of ["kettle-switch", "hairdryer-cord", "rice-heater", "humid-power", "other-power", "microwave-door"]) assert.ok(outlet(checks(id, "전원이 안 켜져요")), id);
  assert.match(checks("kettle-switch", "전원이 안 켜져요")[0], /콘센트/);
  assert.ok(outlet(firstChecks({ category: "appliance", itemId: "kettle", symptom: "전원이 안 켜져요" })), "원인을 못 찾아도");
});
test("전기와 상관없는 증상에는 콘센트 이야기를 하지 않음", () => {
  assert.equal(outlet(checks("microwave-magnetron", "돌아가는데 안 데워져요")), false);
  assert.equal(outlet(checks("rice-pot", "밥이 눌어붙어요")), false);
  assert.deepEqual(checks("shirt-button", "단추가 떨어졌어요").length, 1);
});
test("충전해 쓰는 제품은 충전선부터 확인", () => {
  assert.match(checks("phone-port", "충전이 안 돼요")[0], /충전선/);
  assert.match(checks("vacuum-battery", "금방 꺼져요")[0], /충전선/);
  assert.equal(outlet(checks("vacuum-battery", "전원이 안 켜져요")), false);
});
test("위험한 증상이면 다시 꽂아 보라고 하지 않음", () => {
  for (const s of ["탄 냄새가 나고 전원이 안 켜져요", "불꽃이 튀었어요", "연기가 나요", "만지면 찌릿해요"]) assert.deepEqual(checks("fan-motor", s), [STOP_NOW], s);
  for (const [id, s] of [["kettle-leak", "물이 새고 안 켜져요"], ["heat-wire", "전원이 안 켜져요"], ["hairdryer-cord", "전선이 벗겨졌는데 가끔 꺼져요"], ["kettle-switch", "물에 젖은 뒤 안 켜져요"]]) assert.equal(outlet(checks(id, s)), false, id);
  assert.equal(isDanger("clothing", "담배 불꽃에 탔어요"), false);
});
test("확인 문장이 마침표 하나로 끝남", () => {
  assert.equal(checks("fan-swing", "")[0], `${faultById("fan-swing")!.check}해 보세요.`);
  assert.equal(checks("earbuds-case", "").at(-1), "케이스 안쪽 금속 접점을 마른 면봉으로 닦아 보기.");
});
