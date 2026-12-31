// AI 도우미 (Supabase Edge Function rag-assistant). 설명과 실행 방법: rag/assistant/README.md
// 배포할 때 verify_jwt는 꺼요. 대신 이 함수가 직접 확인해요: 로그인·AI 동의·하루 횟수는 DB 함수 ask_quota_take가 사용자 토큰으로 확인해요 (틀린 토큰은 DB가 거절). 운영자 시험은 Vault 비밀 값으로 해요.
// Gemini 키는 Edge Function Secrets의 GEMINI_API_KEY만 써요. 질문과 답은 저장하거나 기록하지 않아요
import { handle } from "../../../rag/assistant/core.js";
import knowledge from "../../../rag/knowledge.json" with { type: "json" };
import { isDanger } from "../../../app/src/lib/checks.ts";
import { anyItemById } from "../../../app/src/data/faults.ts";

const URL_ = Deno.env.get("SUPABASE_URL");
const CORS = { "Access-Control-Allow-Origin": "https://hcb22.github.io", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { ...CORS, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });

// 서버 전용 키: 새 secret 키가 있으면 그것을, 없으면 예전 service_role 키 (collect와 같은 방법)
function serverKey(): Record<string, string> {
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}"), k = keys.default ?? Object.values(keys)[0];
    if (typeof k === "string" && k) return { apikey: k };
  } catch { /* 형식이 다르면 예전 키로 */ }
  const old = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  return { apikey: old, Authorization: `Bearer ${old}` };
}
async function rpc(name: string, args: unknown, headers = serverKey()) {
  const r = await fetch(`${URL_}/rest/v1/rpc/${name}`, { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify(args), signal: AbortSignal.timeout(10_000) });
  const t = await r.text();
  if (!r.ok) throw new Error(`${name} HTTP ${r.status} ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : null;
}
// 토큰은 바로 앞의 ask_quota_take가 확인한 뒤라서 안의 사용자 번호를 그대로 읽어요
const userOf = (token: string) => JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const auth = req.headers.get("authorization") ?? "", apikey = req.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  try {
    const { status, body } = await handle(
      { secret: req.headers.get("x-rag-secret"), bearer: auth.startsWith("Bearer ") ? auth.slice(7) : "", body: await req.json().catch(() => null) },
      {
        fetch, rpc, knowledge, isDanger, item: anyItemById, env: (n: string) => Deno.env.get(n), sleep: (ms: number) => new Promise((ok) => setTimeout(ok, ms)),
        // 토큰이 틀리면 DB가 401로 거절해요 → no_user
        takeQuota: (token: string) => rpc("ask_quota_take", {}, { apikey, Authorization: `Bearer ${token}` }).catch((e) => { if (/HTTP 40[13]/.test(e.message)) return "no_user"; throw e; }),
        secretOk: (s: string) => rpc("rag_secret_ok", { p_secret: s }),
        refund: (token: string) => rpc("ask_quota_refund", { p_user: userOf(token) }).catch((e) => console.error(JSON.stringify({ at: "ask_refund_failed", error: String(e.message).slice(0, 200) }))),
        log: (x: unknown) => console.log(JSON.stringify(x)),
      });
    return json(body, status);
  } catch (e) {
    console.error(JSON.stringify({ at: "assistant_error", error: String((e as Error).message).slice(0, 200) }));
    return json({ error: "server" }, 500);
  }
});
