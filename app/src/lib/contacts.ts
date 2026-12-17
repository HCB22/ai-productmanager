// A/S 연결 순서 (PRD: "고쳐 쓰기" 중심)
// ① 제조사 서비스센터(표) → ② 라벨의 제조원·수입원 → ③ 구매처 → ④ 근처 수리점 → ⑤ 그래도 안 되면 1372
// 전화번호는 표(공식 홈페이지 확인)와 사진 속 라벨에서만 나옴. AI가 번호를 지어내지 않음.
import { HEAVY_ITEMS, HOME_VISIT, partnerLinks, type PartnerShop } from "../data/repair-shops.ts";
import type { Category } from "../data/faults.ts";
import { CONSUMER_CENTER, centerMapLink, makerById, makerLinks, mapLinks, type Brand, type Link } from "../data/repair-links.ts";

export type Purchase = "store" | "online" | "overseas" | "gift" | "unknown";

export const PURCHASES: { id: Purchase; label: string }[] = [
  { id: "store", label: "마트·전자제품 매장" },
  { id: "online", label: "인터넷 쇼핑몰" },
  { id: "overseas", label: "해외 직구" },
  { id: "gift", label: "선물 받음" },
  { id: "unknown", label: "모름" },
];

const PURCHASE_NOTE: Record<Exclude<Purchase, "unknown">, string> = {
  store: "산 매장 고객센터에 A/S 접수를 부탁해 보세요. 영수증이나 카드 명세서에 매장 번호가 있어요.",
  online: "쇼핑몰 앱의 주문 내역에서 '판매자 문의'나 '고객센터'로 A/S를 물어보세요. 판매자가 제조사 연락처를 알려 줘요.",
  overseas: "해외 직구 제품은 국내 서비스센터에서 안 받아 줄 때가 많아요. 산 사이트에 먼저 물어보고, 안 되면 근처 수리점에 맡기세요.",
  gift: "선물해 준 분께 어디서 샀는지 여쭤보세요. 산 곳을 알면 그곳 고객센터로 A/S를 부탁할 수 있어요.",
};

export const SAFETY_KOREA: Link = { label: "제품안전정보센터에서 KC 인증번호로 회사 찾기", url: "https://www.safetykorea.kr" };

export interface ProductLabel {
  maker: string | null; // 라벨에 적힌 제조원·수입원 이름
  tel: string | null; // 라벨에 적힌 전화번호
  kcNumber: string | null; // KC 인증번호
}

export interface ContactStep {
  id: "maker" | "label" | "purchase" | "nearby" | "last";
  title: string;
  note?: string;
  links: Link[];
}

// 라벨에서 읽은 글자가 전화번호 모양인지 (지어낸 번호·잘못 읽은 글자 거르기)
export function cleanTel(t: string | null | undefined): string | null {
  const s = (t ?? "").replace(/[\s.()]/g, "").replace(/–|—/g, "-");
  if (/^1[5-9]\d{2}-?\d{4}$/.test(s) || /^0\d{1,2}-?\d{3,4}-?\d{4}$/.test(s) || /^080-?\d{3}-?\d{4}$/.test(s)) return s;
  return null;
}

export function cleanKc(t: string | null | undefined): string | null {
  const s = (t ?? "").trim();
  return /^[A-Za-z0-9][A-Za-z0-9-]{4,29}$/.test(s) ? s : null;
}

export function contactSteps(input: { brand: Brand; itemId: string; category?: Category; label?: ProductLabel | null; purchase?: Purchase; partners?: PartnerShop[] }): ContactStep[] {
  const steps: ContactStep[] = [];
  const m = makerById(input.brand);
  if (m) {
    steps.push({
      id: "maker",
      title: `① ${m.center}`,
      note: m.verified ? m.telNote : "이 회사 전화번호는 아직 공식 홈페이지에서 확인하지 못했어요. 홈페이지에서 번호를 확인해 주세요.",
      links: makerLinks(input.brand),
    });
  }

  const tel = cleanTel(input.label?.tel);
  const kc = cleanKc(input.label?.kcNumber);
  const labelMaker = input.label?.maker?.trim();
  if (!m) {
    const links: Link[] = [];
    if (tel) links.push({ label: `${labelMaker || "라벨에 적힌 회사"} (라벨에서 읽은 번호)`, url: `tel:${tel}`, tel });
    links.push(SAFETY_KOREA);
    steps.push({
      id: "label",
      title: `${circled(steps.length + 1)} 라벨에 적힌 제조원·수입원`,
      note: tel || labelMaker
        ? `사진 속 라벨에서 ${labelMaker ? `"${labelMaker}"` : "연락처"}를 읽었어요. 잘못 읽었을 수 있으니 전화 걸기 전에 라벨과 맞는지 봐 주세요.${kc ? ` KC 인증번호 ${kc}로도 회사를 찾을 수 있어요.` : ""}`
        : kc
          ? `라벨에서 KC 인증번호 ${kc}를 읽었어요. 아래 사이트에서 이 번호로 찾으면 만든 회사·수입한 회사가 나와요.`
          : "제품 뒤나 밑면 라벨(명판)에 '제조원'이나 '수입원'과 전화번호가 있어요. 라벨 사진을 올려 주시면 읽어 드려요. 글씨가 흐리면 KC 인증번호로 회사를 찾을 수 있어요.",
      links,
    });
  }

  if (input.purchase && input.purchase !== "unknown") {
    steps.push({ id: "purchase", title: `${circled(steps.length + 1)} 산 곳에 물어보기`, note: PURCHASE_NOTE[input.purchase], links: [] });
  }

  steps.push({
    id: "nearby",
    title: `${circled(steps.length + 1)} 근처 수리점`,
    note: `${m ? "서비스센터가 멀거나 보증이 끝났으면 동네 수리점도 괜찮아요." : "제조사를 찾기 어려우면 동네 가전 수리점에 맡겨 보세요."} 들고 가기 어려우면 집으로 오는 출장 기사를 부르세요.`,
    links: [
      ...partnerLinks(input.category ?? "appliance", input.itemId, input.partners),
      ...(HEAVY_ITEMS.has(input.itemId) ? HOME_VISIT : []),
      ...(m ? [centerMapLink(input.brand)] : []),
      ...mapLinks(input.itemId),
      ...(HEAVY_ITEMS.has(input.itemId) ? [] : HOME_VISIT),
    ],
  });

  steps.push({
    id: "last",
    title: "그래도 안 되면",
    note: "업체가 연락을 안 받거나 수리를 거부하면 1372 소비자상담센터에서 상담하고 피해구제를 신청할 수 있어요.",
    links: [CONSUMER_CENTER],
  });
  return steps;
}

const circled = (n: number) => "①②③④⑤⑥"[n - 1] ?? `${n}.`;
