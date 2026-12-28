// 고치거나 바꾸기 전에 집에서 먼저 해 볼 간단한 확인 (멀쩡한 제품을 버리지 않게)
// 순서: 콘센트·충전선처럼 제품 밖의 원인 → 짐작한 원인을 확인하는 방법
// 탄 냄새·불꽃처럼 위험한 증상이면 다시 꽂아 보라고 하지 않고 "코드를 뽑으세요"만 알려 줘요.
import type { Category, FaultCause } from "../data/faults.ts";

const OUTLET = [
  "다른 콘센트에 바로 꽂아 보세요. 콘센트나 멀티탭 문제일 수 있어요.",
  "멀티탭 스위치가 켜져 있는지, 코드가 끝까지 꽂혀 있는지 보세요.",
];
const CHARGER = "충전기와 충전선을 다른 것으로 바꿔 보세요. 제품이 아니라 충전선 문제일 수 있어요.";
export const STOP_NOW = "바로 전원을 끄고 코드를 뽑으세요. 고칠 때까지 다시 켜지 마세요.";

// 콘센트에 꽂아 쓰지 않는 가전
const CORDLESS = new Set(["earbuds", "vacuum", "smartphone"]);
// 전기가 안 들어올 때와 증상이 같은 고장
const POWER_FAULTS = new Set(["kettle-switch", "microwave-door", "hairdryer-cord", "rice-heater", "fan-motor", "airfryer-power", "heat-controller", "humid-power", "washer-power", "fridge-power", "other-power"]);
// 충전이 안 되거나 금방 꺼질 때와 증상이 같은 고장
const CHARGE_FAULTS = new Set(["earbuds-case", "phone-port", "vacuum-battery", "other-battery"]);
// 물이 새거나 전선·열선이 상했으면 다른 콘센트에 꽂아 보는 것도 위험해요
const NEVER_PLUG = new Set(["kettle-leak", "heat-wire", "washer-leak", "fridge-drain", "other-leak", "other-burning"]);

const squeeze = (s: string) => s.replace(/\s/g, "");
const DANGER = /탄내|탄냄새|타는냄새|타는듯|탔|연기|불꽃|스파크|불이(났|붙)|감전|찌릿|부풀/;
const WET = /물.{0,6}(새|샘|샌|쏟|빠)|누수|젖/;
const BAD_CORD = /(선|줄|코드).{0,8}(움직|구부|만지|흔들|꺾|벗겨|끊)/;
const NO_POWER = /전원|안켜|켜지지않|꺼져|꺼짐|반응이?없|먹통|작동(을|이|도)?안|안돌아|불.{0,2}안들/;
const NO_CHARGE = /충전|안켜|켜지지않|전원/;

export const isDanger = (category: Category, symptom: string) => category === "appliance" && DANGER.test(squeeze(symptom));

export function firstChecks(input: { category: Category; itemId: string; symptom: string; fault?: FaultCause }): string[] {
  const { category, itemId, fault } = input, s = squeeze(input.symptom);
  if (isDanger(category, s)) return [STOP_NOW];
  const own = fault ? [/확인$/.test(fault.check) ? `${fault.check}해 보세요.` : `${fault.check}.`] : [];
  if (category !== "appliance") return own;
  const noPlug = own.filter((x) => !x.includes("콘센트"));
  if ((fault && NEVER_PLUG.has(fault.id)) || WET.test(s)) return noPlug;
  if (CORDLESS.has(itemId)) return (fault && CHARGE_FAULTS.has(fault.id)) || NO_CHARGE.test(s) ? [CHARGER, ...own] : own;
  if (BAD_CORD.test(s)) return noPlug;
  if (fault && CHARGE_FAULTS.has(fault.id)) return [CHARGER, ...own];
  if (!(fault && POWER_FAULTS.has(fault.id)) && !NO_POWER.test(s)) return own;
  return [...OUTLET, ...noPlug];
}
