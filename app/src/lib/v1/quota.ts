// 다른 팀용 API의 하루 호출 횟수 (한국 날짜, 모든 팀 합계). 세는 일은 DB 함수 partner_quota_take가 해요.
import process from "node:process";
import { fail } from "./common.ts";

export type TakeQuota = (api: "diagnose" | "centers") => Promise<boolean>;
export const overLimit = () => fail(429, "RATE_LIMITED", "오늘 쓸 수 있는 횟수를 다 썼어요. 내일 다시 시도해 주세요.");

// 서버 전용 키: 새 secret 키가 있으면 그것을, 없으면 예전 service_role 키를 씀
function adminHeaders(): Record<string, string> {
  try {
    const keys = JSON.parse(process.env.SUPABASE_SECRET_KEYS ?? "{}");
    const k = keys.default ?? Object.values(keys)[0];
    if (typeof k === "string" && k) return { apikey: k };
  } catch { /* 형식이 다르면 예전 키로 */ }
  const old = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  return { apikey: old, Authorization: `Bearer ${old}` };
}

// 세지 못하면 오류를 던져서 호출을 막음(횟수 제한 없이 열리지 않게). 내 컴퓨터에서 Supabase 없이 켰을 때만 세지 않음
export const takeQuota: TakeQuota = async (api) => {
  const url = process.env.SUPABASE_URL;
  if (!url) {
    if (process.env.NODE_ENV === "production") throw new Error("SUPABASE_URL missing");
    return true;
  }
  const r = await fetch(`${url}/rest/v1/rpc/partner_quota_take`, {
    method: "POST",
    headers: { ...adminHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify({ p_api: api }),
    signal: AbortSignal.timeout(5000),
  });
  if (!r.ok) throw new Error(`quota ${r.status}`);
  return (await r.json()) === true;
};
