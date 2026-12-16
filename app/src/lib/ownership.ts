// 소유 형태 (PRD v0.3 F1 보완): 결론 규칙보다 먼저 적용합니다.
// 월세 옵션 가전 → 집주인에게 먼저, 렌탈·구독 → 렌탈 회사 AS (직접 고치기 숨김)
// 법률 판단은 하지 않고 "원칙적으로", "계약서를 확인하세요"로만 안내합니다.
import type { RepairRoute } from "../data/repair-links.ts";

export type Ownership = "own" | "rental_option" | "rental_sub";

export const OWNERSHIPS: { id: Ownership; label: string }[] = [
  { id: "own", label: "내 물건" },
  { id: "rental_option", label: "월세 집 옵션" },
  { id: "rental_sub", label: "렌탈·구독" },
];

export interface OwnershipNotice {
  title: string;
  body: string;
}

export const OWNERSHIP_NOTICE: Record<Exclude<Ownership, "own">, OwnershipNotice> = {
  rental_option: {
    title: "집주인에게 먼저 알리세요",
    body: "집에 딸린 옵션 가전이 자연스럽게 낡아서 고장 났다면, 원칙적으로 집주인이 고쳐요. 계약서도 확인해 보세요. 아래 원인과 수리비는 집주인과 이야기할 때 참고하세요.",
  },
  rental_sub: {
    title: "렌탈 회사 AS로 연락하세요",
    body: "렌탈·구독 제품은 직접 고치거나 다른 곳에 맡기면 위약금이 생길 수 있어요. 계약서나 렌탈 앱에 있는 고객센터로 먼저 연락하세요. 고장 난 기간의 렌탈료도 물어보세요.",
  },
};

// 옵션·렌탈은 가전에만 묻습니다 (옷·신발·가방은 항상 내 물건)
export function effectiveOwnership(category: string, o: Ownership): Ownership {
  return category === "appliance" ? o : "own";
}

// 렌탈·구독이면 직접 고치기 경로를 막고 서비스센터로 보냅니다
export function routeFor(route: RepairRoute, o: Ownership): RepairRoute {
  return o === "rental_sub" && route === "diy" ? "service_center" : route;
}

// 집주인에게 보낼 문자 예시 (사용자가 고쳐서 보냄)
export function landlordMessage(itemName: string, symptom: string): string {
  const what = symptom.trim() ? ` (${symptom.trim()})` : "";
  return `안녕하세요, 세입자입니다. 집에 있던 ${itemName}이(가) 고장 났어요${what}. 확인하고 수리해 주실 수 있을까요?`;
}
