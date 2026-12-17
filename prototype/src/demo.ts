// 서버 없이 동작하는 데모 진단 (앱의 demoDiagnose와 같은 규칙, Anthropic SDK 의존성 없이)
import { faultsForItem, itemById } from "../../app/src/data/faults.ts";
import { fallbackRoute } from "../../app/src/data/repair-links.ts";

export function demoDiagnose(itemId: string, symptom: string, audioSummary?: string) {
  const faults = faultsForItem(itemId);
  const text = symptom.replace(/\s/g, "");
  const scored = faults
    .map((f) => {
      const matched = f.symptoms.filter((s) => s.split(" ").some((w) => w.length >= 2 && text.includes(w)));
      return { f, hits: matched.length, matched: matched[0] ?? f.symptoms[0] };
    })
    .sort((a, b) => b.hits - a.hits);
  const top = scored.filter((s) => s.hits > 0).slice(0, 3);
  const picked = top.length ? top : scored.slice(0, 2);
  const first = picked[0].f;
  const item = itemById(itemId)!;
  return {
    candidates: picked.map((s, i) => ({
      faultId: s.f.id,
      likelihood: (top.length ? (i === 0 ? "high" : "medium") : "low") as "high" | "medium" | "low",
      reason: top.length ? `입력한 증상이 ‘${s.matched}’ 증상과 비슷해요.` : "증상 정보가 적어 흔한 원인을 보여 드려요.",
    })),
    unsure: top.length === 0,
    route: fallbackRoute(item.category, first.diy, !!first.safety),
    observation: audioSummary ? `동영상 소리 분석: ${audioSummary}` : "",
    productGuess: null,
    priceGuess: null,
    label: null,
    mode: "demo" as const,
  };
}
