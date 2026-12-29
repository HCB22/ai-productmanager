// 고칠지도 자동 수집 (Supabase Edge Function collect). 설명: docs/14_data-collection.md
// 배포할 때 verify_jwt는 꺼요. 대신 이 함수가 Vault 비밀 값(Cron)이나 관리자 로그인을 직접 확인해요.
// 필요한 Secrets: DATA_GO_KR_KEY(이미 있음), SAFETYKOREA_AUTH_KEY(리콜을 켤 때만)
import { handle } from "./core.js";

const URL_ = Deno.env.get("SUPABASE_URL");
const ORIGIN = "https://hcb22.github.io";
const CORS = { "Access-Control-Allow-Origin": ORIGIN, "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { ...CORS, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });

// 서버 전용 키: 새 secret 키가 있으면 그것을, 없으면 예전 service_role 키 (ai-diagnose와 같은 방법)
function serverKey(): Record<string, string> {
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}"), k = keys.default ?? Object.values(keys)[0];
    if (typeof k === "string" && k) return { apikey: k };
  } catch { /* 형식이 다르면 예전 키로 */ }
  const old = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  return { apikey: old, Authorization: `Bearer ${old}` };
}
async function rpc(name: string, args: unknown, headers = serverKey()) {
  const r = await fetch(`${URL_}/rest/v1/rpc/${name}`, { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify(args), signal: AbortSignal.timeout(20_000) });
  const t = await r.text();
  if (!r.ok) throw new Error(`${name} HTTP ${r.status} ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const auth = req.headers.get("authorization") ?? "", apikey = req.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  try {
    const { status, body } = await handle(
      { secret: req.headers.get("x-collect-secret"), bearer: auth.startsWith("Bearer ") ? auth.slice(7) : "", body: await req.json().catch(() => null) },
      {
        fetch, rpc, now: Date.now, env: (n: string) => Deno.env.get(n), sleep: (ms: number) => new Promise((ok) => setTimeout(ok, ms)),
        // 사용자 토큰으로 DB에 물어봐서 토큰 검증과 관리자 확인을 함께 해요
        adminId: (token: string) => rpc("collect_admin_id", {}, { apikey, Authorization: `Bearer ${token}` }).catch(() => null),
        log: (x: unknown) => console.error(JSON.stringify(x)),
      });
    return json(body, status);
  } catch (e) {
    console.error(JSON.stringify({ at: "collect_error", error: String((e as Error).message).slice(0, 200) }));
    return json({ error: "server" }, 500);
  }
});
