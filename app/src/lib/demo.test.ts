import { test } from "node:test";
import assert from "node:assert/strict";
import { ITEMS, OTHER_FAULTS, OTHER_ITEM, anyFaultById, anyFaultsForItem, anyItemById, faultsForItem, itemById } from "../data/faults.ts";
import { askRoute, demoDiagnose } from "./demo.ts";

test("증상과 맞는 고장이 없으면 원인·값을 지어내지 않음", () => {
  for (const id of ["kettle", "padding"]) {
    const r = demoDiagnose(faultsForItem(id), "");
    assert.equal(r.unsure, true);
    assert.deepEqual(r.candidates, []);
    assert.equal(r.priceGuess, null);
  }
  assert.deepEqual(demoDiagnose(faultsForItem("kettle"), "바다 풍경 사진").candidates, []);
});

test("알아보지 못하면 가전은 서비스센터, 옷은 수선집으로 연결", () => {
  assert.equal(demoDiagnose(faultsForItem("kettle"), "").route, "service_center");
  assert.equal(demoDiagnose(faultsForItem("padding"), "").route, "local_shop");
  assert.equal(askRoute("appliance"), "service_center");
});

test("증상이 맞으면 원인을 고름", () => {
  const r = demoDiagnose(faultsForItem("kettle"), "전원이 안 켜져요");
  assert.equal(r.unsure, false);
  assert.ok(r.candidates.length > 0);
});

test("그 외 가전: 화면의 증상 버튼마다 원인을 하나 짐작하고 서비스센터로 연결", () => {
  const top = (s: string) => demoDiagnose(anyFaultsForItem(OTHER_ITEM.id), s).candidates[0]?.faultId;
  assert.equal(top("전원이 안 켜져요"), "other-power");
  assert.equal(top("이상한 소리가 나요"), "other-motor");
  assert.equal(top("금방 꺼져요"), "other-battery");
  assert.equal(top("소리가 안 나요"), "other-speaker");
  assert.equal(top("안 데워져요"), "other-heat");
  assert.equal(top("물이 새요"), "other-leak");
  assert.equal(top("전원을 켜면 탄 냄새가 나요"), "other-burning"); // 위험한 쪽이 먼저
  assert.equal(top("잘 모르겠어요"), undefined);
  assert.equal(demoDiagnose(anyFaultsForItem(OTHER_ITEM.id), "금방 꺼져요").route, "service_center");
});

test("그 외 가전: 값을 두지 않고, 값이 필요한 목록과 섞이지 않음", () => {
  assert.equal(anyItemById(OTHER_ITEM.id), OTHER_ITEM);
  assert.equal(itemById(OTHER_ITEM.id), undefined);
  assert.ok(!ITEMS.some((i) => i.id === OTHER_ITEM.id));
  for (const f of OTHER_FAULTS) {
    assert.ok(!("repairMin" in f) && !("repairMax" in f), f.id);
    assert.equal(anyFaultById(f.id), f);
    assert.ok(f.safety || f.diy === "easy", `${f.id} 안전 안내 없음`);
  }
});
