// 진단이 안 될 때(AI 횟수 소진, 오류, 인터넷 끊김, 알아보지 못함)도 보여 줄 "고장별 고치는 값" 표.
// 진단 결과가 아니라 이 물건에서 자주 나는 고장의 값이에요.
import { anyFaultsForItem, faultById, repairCost, type Cost } from "../data/faults.ts";
import type { ModelHit } from "../data/models.ts";
import type { Brand } from "../data/repair-links.ts";

export interface CostRow extends Cost { faultId: string; name: string }

export function costRows(itemId: string, brand: Brand, hit?: ModelHit | null): CostRow[] {
  return anyFaultsForItem(itemId).flatMap((c) => {
    const f = faultById(c.id);
    if (f) return [{ faultId: f.id, name: f.name, ...repairCost(f, brand, hit) }];
    return c.refCost ? [{ faultId: c.id, name: c.name, ...c.refCost }] : [];
  });
}
