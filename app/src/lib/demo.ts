import { anyItemById, type FaultCause } from "../data/faults.ts";
import { fallbackRoute, type RepairRoute } from "../data/repair-links.ts";
import type { DiagnoseResult } from "./diagnose.ts";

// 알아보지 못했을 때 연결할 곳: 가전은 서비스센터, 옷·신발·가방은 수선집
export function askRoute(category: string): RepairRoute {
  return category === "clothing" ? "local_shop" : "service_center";
}

// API 키가 없을 때: 증상 키워드로 고장 유형을 고르는 데모 모드
// 증상과 맞는 고장이 없으면 흔한 원인을 지어내지 않고 "알아보지 못함"으로 돌려줌
export function demoDiagnose(faults: FaultCause[], symptom: string, audioSummary?: string): DiagnoseResult {
  const text = symptom.replace(/\s/g, "");
  const top = faults
    .map((f) => {
      const matched = f.symptoms.filter((s) => s.split(" ").some((w) => w.length >= 2 && text.includes(w.replace(/\s/g, ""))));
      return { f, hits: matched.length, matched: matched[0] ?? f.symptoms[0] };
    })
    .filter((s) => s.hits > 0)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 3);
  const item = anyItemById(faults[0].itemId)!;
  if (top.length === 0) {
    return { candidates: [], unsure: true, route: askRoute(item.category), observation: "", productGuess: null, priceGuess: null, label: null, mode: "demo" };
  }
  const first = top[0].f;
  return {
    candidates: top.map((s, i) => ({
      faultId: s.f.id,
      likelihood: i === 0 ? "high" : "medium",
      reason: `입력한 증상이 ‘${s.matched}’ 증상과 비슷해요.`,
    })),
    unsure: false,
    route: fallbackRoute(item.category, first.diy, !!first.safety),
    observation: audioSummary ? `동영상 소리 분석: ${audioSummary}` : "",
    productGuess: null,
    priceGuess: null,
    label: null,
    mode: "demo",
  };
}
