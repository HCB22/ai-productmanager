// 자녀·가족에게 결과 보내기 (PRD v0.3 F8)
// 글자만 보냅니다. 사진·동영상은 보내지 않고 서버에 저장하지도 않습니다.

import { AI_NOTICE } from "./ai-notice.ts";

export interface ShareInput {
  itemName: string;
  symptom: string;
  title: string; // 결론 한 줄 (예: "고치는 게 이득이에요")
  repairRange?: string; // 예: "5만원 ~ 12만원"
  priceLabel?: string; // "새 제품 가격" 또는 "산 가격"
  priceRange?: string;
  cause?: string; // 가장 가능성 높은 원인
  contact?: { name: string; tel?: string }; // 연결할 곳
  note?: string; // 월세 옵션·렌탈 안내 등
  ai?: boolean; // AI가 답한 결과면 true (고지 문구를 붙임)
}

export function buildShareText(s: ShareInput): string {
  const lines = [`[고칠지도] ${s.itemName}${s.symptom.trim() ? ` — ${s.symptom.trim()}` : ""}`, `→ ${s.title}`];
  if (s.repairRange && s.priceRange) lines.push(`예상 수리비 ${s.repairRange} / ${s.priceLabel ?? "새 제품 가격"} ${s.priceRange}`);
  if (s.cause) lines.push(`예상 원인: ${s.cause}`);
  if (s.note) lines.push(s.note);
  if (s.contact) lines.push(`연락할 곳: ${s.contact.name}${s.contact.tel ? ` ${s.contact.tel}` : ""}`);
  lines.push(s.ai ? `(${AI_NOTICE}. 참고용으로만 봐 주세요)` : "(짐작한 결과라 참고용이에요)");
  return lines.join("\n");
}

// 휴대폰 공유 창(카톡·문자) → 안 되면 복사
export async function shareText(text: string): Promise<"share" | "copy" | "cancel" | "fail"> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ text });
      return "share";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancel";
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return "copy";
  } catch {
    return "fail";
  }
}
