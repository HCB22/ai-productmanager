// 서버 없이 동작하는 데모 진단: 앱(app/src/lib/demo.ts)과 같은 규칙. 증상과 맞는 고장이 없으면 값을 지어내지 않음
import { anyFaultsForItem } from "../../app/src/data/faults.ts";
import { demoDiagnose as appDemo } from "../../app/src/lib/demo.ts";

export function demoDiagnose(itemId: string, symptom: string, audioSummary?: string) {
  return appDemo(anyFaultsForItem(itemId), symptom, audioSummary);
}
