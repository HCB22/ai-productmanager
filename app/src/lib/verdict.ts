// 결론은 AI가 아니라 이 규칙이 계산합니다 (PRD F3).
// 새 제품 가격은 lib/price.ts의 pickPrice로 고릅니다 (직접 입력 > AI 추정 > 평균표).
import type { Category, DiyLevel } from "../data/faults.ts";
import type { RepairRoute } from "../data/repair-links.ts";

// 결론 규칙 버전: decide()의 기준(비율·나이 조건)을 바꾸면 올려요. 진단 기록(diagnoses.rule_version)에 같이 저장돼요.
export const RULE_VERSION = "v1";

export type AgeBand = "lt1" | "1to3" | "3to5" | "gt5";
export type Verdict = "diy" | "repair" | "replace" | "consider";

export interface VerdictInput {
  diy: DiyLevel;
  repairMax: number;
  newPriceMin: number;
  newPriceMax: number;
  age: AgeBand;
}

export const VERDICT_TEXT: Record<Verdict, { title: string; sub: string }> = {
  diy: { title: "직접 고쳐 보세요", sub: "간단한 손질로 해결될 가능성이 높아요." },
  repair: { title: "고치는 게 이득이에요", sub: "수리비가 새 제품 가격보다 훨씬 적어요." },
  replace: { title: "바꾸는 걸 추천해요", sub: "새 제품 값에 비해 수리비 부담이 커요." },
  consider: { title: "고민해 볼 만해요", sub: "수리와 교체 비용이 비슷해요. 아래 비교를 확인하세요." },
};

export function decide(v: VerdictInput): Verdict {
  const newMid = (v.newPriceMin + v.newPriceMax) / 2;
  if (v.diy === "easy" && v.repairMax <= newMid * 0.2) return "diy";
  if (v.repairMax >= newMid * 0.6) return "replace"; // 수리비가 새 제품 값의 60% 이상
  if (v.age === "gt5" && v.repairMax >= newMid * 0.3) return "replace";
  if (v.repairMax <= newMid * 0.4) return "repair";
  return "consider";
}

// "지금 할 일"을 결론과 맞춤. 결론은 위 규칙이, 수리처(route)는 AI가 따로 골라서 "직접 고쳐 보세요"인데 "수선집에 맡기세요"가 나온 적이 있음(12-23 피드백).
// 결론이 직접 고치기면 할 일도 직접 고치기. 전문가만 고칠 고장은 직접 고치기로 보내지 않고, 옷·신발·가방은 서비스센터로 보내지 않음.
export function routeForVerdict(v: Verdict, route: RepairRoute, fault: { diy: DiyLevel; safety?: string }, category: Category): RepairRoute {
  if (v === "diy") return "diy";
  if (v !== "replace" && fault.diy === "easy" && !fault.safety) return "diy"; // 쉬운 고장은 AI가 수리처를 어떻게 골라도 직접 먼저
  if (route === "diy" && (fault.diy === "pro" || fault.safety)) return category === "clothing" ? "local_shop" : "service_center";
  if (route === "service_center" && category === "clothing") return "local_shop";
  return route;
}
