import { test } from "node:test";
import assert from "node:assert/strict";
import { faultsForItem } from "../data/faults.ts";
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
