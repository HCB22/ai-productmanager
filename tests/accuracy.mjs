// 기본 진단(AI 없이 증상만 보는 규칙)이 얼마나 맞는지 재요. 실행: node --experimental-strip-types tests/accuracy.mjs
// 맞음 = 첫째로 고른 원인이 정답과 같음. 목록에 맞는 원인이 없는 문장은 "모르겠음"이 정답
import { readFileSync } from "node:fs";
import { anyFaultsForItem } from "../app/src/data/faults.ts";
import { demoDiagnose } from "../app/src/lib/demo.ts";
const data = JSON.parse(readFileSync(new URL("./data/symptoms.json", import.meta.url), "utf8"));
export function score(cases) {
  const wrong = [];
  let right = 0, dontKnow = 0;
  for (const [item, text, want] of cases) {
    const got = demoDiagnose(anyFaultsForItem(item), text).candidates[0]?.faultId ?? null;
    if (got === want) right++;
    else { if (got === null) dontKnow++; wrong.push(`${item} "${text}" 정답 ${want} / 답 ${got}`); }
  }
  return { right, total: cases.length, dontKnow, wrongCause: wrong.length - dontKnow, wrong };
}
for (const [name, cases] of [["기본 문장", data.cases], ["다르게 적은 문장", data.reworded]]) {
  const r = score(cases);
  console.log(`${name}: 맞음 ${r.right}/${r.total} (${Math.round((r.right / r.total) * 100)}%), 못 알아봄 ${r.dontKnow}, 틀린 원인 ${r.wrongCause}`);
  if (process.argv.includes("-v")) console.log(r.wrong.join("\n"));
}
