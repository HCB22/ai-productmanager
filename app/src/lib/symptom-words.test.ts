import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FAULTS, ITEMS, OTHER_FAULTS, OTHER_ITEM, UNPRICED_FAULTS, UNPRICED_ITEMS, anyFaultById, anyFaultsForItem } from "../data/faults.ts";
import { SYMPTOM_CHIPS, SYMPTOM_WORDS } from "../data/symptom-words.ts";
import { demoDiagnose } from "./demo.ts";

const top = (item: string, s: string) => demoDiagnose(anyFaultsForItem(item), s).candidates[0]?.faultId ?? null;

test("고장마다 낱말이 있고, 없는 고장의 낱말은 없음", () => {
  assert.deepEqual(Object.keys(SYMPTOM_WORDS).sort(), [...FAULTS, ...UNPRICED_FAULTS, ...OTHER_FAULTS].map((f) => f.id).sort());
});

test("고르기 버튼마다 원인을 찾고, 그 물건의 고장은 모두 버튼으로 고를 수 있음", () => {
  for (const { id } of [...ITEMS, ...UNPRICED_ITEMS, OTHER_ITEM]) {
    const found = SYMPTOM_CHIPS[id].map((c) => { const f = top(id, c); assert.ok(f, `${id}: ${c}`); return f; });
    // "먼지·필터 막힘"은 버튼이 7개를 넘지 않게 직접 적기로만
    const missing = anyFaultsForItem(id).map((f) => f.id).filter((f) => !found.includes(f) && f !== "other-clog");
    assert.deepEqual(missing, [], id);
  }
});

test("증상 문장 시험지에서 95% 넘게 맞음", () => {
  const d = JSON.parse(readFileSync(new URL("../../../tests/data/symptoms.json", import.meta.url), "utf8"));
  for (const cases of [d.cases, d.reworded] as [string, string, string | null][][]) {
    for (const [, , want] of cases) assert.ok(want === null || anyFaultById(want), String(want));
    const right = cases.filter(([item, s, want]) => top(item, s) === want).length;
    assert.ok(right / cases.length >= 0.95, `${right}/${cases.length}`);
  }
});

test("'손잡이가 끊어졌어요'를 지퍼 이빨 고장으로 읽지 않음", () => {
  assert.equal(top("padding", "끈·손잡이가 끊어졌어요"), null);
});
