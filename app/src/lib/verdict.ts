// 결론은 AI가 아니라 이 규칙이 계산합니다 (PRD F3).
import type { DiyLevel } from "../data/faults.ts";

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
  replace: { title: "바꾸는 걸 추천해요", sub: "오래된 제품이고 수리비 부담이 커요." },
  consider: { title: "고민해 볼 만해요", sub: "수리와 교체 비용이 비슷해요. 아래 비교를 확인하세요." },
};

export function decide(v: VerdictInput): Verdict {
  const newMid = (v.newPriceMin + v.newPriceMax) / 2;
  if (v.diy === "easy" && v.repairMax <= newMid * 0.2) return "diy";
  if (v.age === "gt5" && v.repairMax >= newMid * 0.3) return "replace";
  if (v.repairMax <= newMid * 0.4) return "repair";
  return "consider";
}
