// 진단이 안 될 때(AI 횟수 소진, 오류, 인터넷 끊김, 알아보지 못함)도 보여 줄 "고장별 고치는 값" 표.
// 진단 결과가 아니라 이 물건에서 자주 나는 고장의 값이에요.
import { anyFaultsForItem, COST_SOURCE, faultById, repairCost, type Cost, type FaultCause, type FaultType } from "../data/faults.ts";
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

// 고친 사람들이 알려 준 낸 돈(DB repair_stats: 서로 다른 5명 이상, 가운데 절반의 범위)이 있으면 표의 값 대신 써요.
// - 기종마다 값이 크게 다른 물건(휴대폰·이어폰)은 섞이면 틀린 값이 되므로 기종 값을 그대로 둬요
// - 직접 고치는 쉬운 고장은 "맡길 때 드는 값"만 바꿔요
// - 표의 값과 3배 넘게 다르면 잘못 적은 값일 수 있어 쓰지 않아요
export interface PaidStat { item: string; fault_id: string; people: number; paid_min: number; paid_max: number }
export function withPaid(cost: Cost, fault: Pick<FaultType, "id" | "itemId" | "diy">, stats: PaidStat[]): Cost {
  const s = stats.find((x) => x.item === fault.itemId && x.fault_id === fault.id);
  const at = cost.more ?? (fault.diy === "easy" ? null : cost);
  if (!s || !at || cost.basis || s.people < 5 || !(s.paid_min > 0) || !(s.paid_max >= s.paid_min)) return cost;
  const ratio = (s.paid_min + s.paid_max) / (at.min + at.max);
  if (!(ratio >= 1 / 3 && ratio <= 3)) return cost;
  const from = `고칠지도 사용자 ${s.people}명이 실제로 낸 돈`, paid = { min: s.paid_min, max: s.paid_max };
  return cost.more ? { ...cost, more: { ...cost.more, ...paid }, source: `${cost.source ?? COST_SOURCE} · ${cost.more.label}: ${from}` } : { ...cost, ...paid, source: from };
}

// 직접 고칠 때 드는 LG전자 공식몰 부품값 한 줄. LG이거나 회사를 모를 때만 (다른 회사 제품에는 맞지 않음)
const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
const FREE_SHIPPING = 20000; // 공식몰: 2만원 이상 무료, 그 아래는 3,000원
export function partText(fault: FaultCause, brand: Brand): string | null {
  const p = fault.part;
  if (!p || (brand !== "lg" && brand !== "other")) return null;
  const head = brand === "lg" ? p.use.when : `LG 드럼 세탁기라면 ${p.use.at}`;
  return `${head} ${p.name} ${won(p.price)}${p.from ? "부터" : ""} (회원 ${won(p.member)}, ${p.member >= FREE_SHIPPING ? "배송비 무료" : "배송비 따로"}). LG전자 공식몰 드럼 세탁기용이에요. 사기 전에 우리 집 모델에 맞는지 확인하세요.`;
}
