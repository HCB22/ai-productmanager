// 직접 고칠지, 서비스센터(AS)나 수선집에 맡길지 한 줄로 분명하게 추천해요.
// 안전: 위험한 증상, 전문가 고장, 안전 주의가 있는 고장은 어떤 경우에도 직접 고치라고 하지 않아요.
import { itemById, type FaultCause } from "../data/faults.ts";
import type { RepairRoute } from "../data/repair-links.ts";
import type { Verdict } from "./verdict.ts";

export interface Recommendation { who: "self" | "pro"; title: string; reason: string }

export function recommend(p: { verdict: Verdict | null; route: RepairRoute; fault: Pick<FaultCause, "diy" | "safety">; itemId: string; danger?: boolean }): Recommendation | null {
  if (p.verdict === "replace") return null; // 바꾸기를 추천할 때는 고치는 방법을 권하지 않음
  const clothing = itemById(p.itemId)?.category === "clothing";
  const shop = !clothing ? (p.route === "local_shop" ? "근처 수리점" : "서비스센터(AS)") : /sneakers|shoes/.test(p.itemId) ? "구두 수선집" : p.itemId === "bag" ? "가방 수선집" : "수선집";
  const lead = p.verdict === "consider" ? "고친다면 " : "";
  if (p.route === "diy" && p.fault.diy !== "pro" && !p.fault.safety && !p.danger)
    return { who: "self", title: `${lead}직접 고치는 걸 추천해요`, reason: `집에서 해 볼 수 있는 고장이에요. 해 보고 안 되면 ${clothing ? shop : "서비스센터(AS)"}에 맡기세요.` };
  const reason = p.danger ? "위험한 증상이에요. 직접 열거나 고치지 마세요."
    : p.fault.safety ? "직접 고치면 다칠 수 있어요."
    : p.fault.diy === "pro" ? "전문 도구와 기술이 필요한 고장이에요."
    : "맡기는 편이 더 안전하고 깔끔해요.";
  return { who: "pro", title: `${lead}${shop}에 맡기는 걸 추천해요`, reason };
}
