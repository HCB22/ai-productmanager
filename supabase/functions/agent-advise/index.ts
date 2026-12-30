// 모니터링 Agent의 AI 판단 (Supabase Edge Function agent-advise). 설명: docs/superpowers/specs/2026-12-30-monitoring-agent-design.md
// 배포할 때 verify_jwt는 켜요. 수집 관리자(collect_admins)만 쓸 수 있어요. 점검 결과는 저장하지 않아요.
import { handle } from "./core.js";

const CORS = { "Access-Control-Allow-Origin": "https://hcb22.github.io", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { ...CORS, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const auth = req.headers.get("authorization") ?? "", apikey = req.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  try {
    const { status, body } = await handle(
      { bearer: auth.startsWith("Bearer ") ? auth.slice(7) : "", body: await req.json().catch(() => null) },
      {
        fetch, env: (n: string) => Deno.env.get(n), log: (x: unknown) => console.log(JSON.stringify(x)),
        // 사용자 토큰으로 DB에 물어봐서 토큰 검증과 관리자 확인을 함께 해요 (collect와 같은 방법)
        adminId: async (token: string) => {
          const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/collect_admin_id`, { method: "POST", headers: { apikey, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: "{}", signal: AbortSignal.timeout(5000) }).catch(() => null);
          return r?.ok ? await r.json().catch(() => null) : null;
        },
      });
    return json(body, status);
  } catch (e) {
    console.error(JSON.stringify({ at: "advise_error", error: String((e as Error).message).slice(0, 200) }));
    return json({ error: "server" }, 500);
  }
});
