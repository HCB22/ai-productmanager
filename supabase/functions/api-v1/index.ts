// 다른 팀용 API (Supabase Edge Function api-v1). 명세: docs/13_api-v1.md
// 계산과 검사는 앱과 같은 코드(app/src/lib)를 그대로 써요. deno.json의 "app/"이 GitHub의 정해 둔 커밋을 가리켜요.
// app/src를 고친 뒤 API에도 반영하려면 deno.json의 커밋 번호를 바꾸고 다시 배포하세요.
import { diagnose } from "app/lib/diagnose.ts";
import { searchPlaces } from "app/lib/kakao.ts";
import { handleCenters } from "app/lib/v1/centers.ts";
import { checkKey, fail, serverError, type ApiResult } from "app/lib/v1/common.ts";
import { handleDiagnose } from "app/lib/v1/diagnose.ts";
import { takeQuota } from "app/lib/v1/quota.ts";
import { handleVerdict } from "app/lib/v1/verdict.ts";

// 비밀 값이 들어갔는지 로그에서 확인하게 이름만 남김 (값은 남기지 않음)
console.log("secrets", Object.keys(Deno.env.toObject()).filter((k) => /^[A-Z_ ]*(PARTNER|KAKAO|GEMINI|GO_KR)[A-Z_ ]*$/i.test(k)).join(","));

const ROUTES: Record<string, { method: string; run: (req: Request) => Promise<ApiResult> }> = {
  diagnose: { method: "POST", run: async (req) => checkKey(req) ?? (await handleDiagnose(req, diagnose, takeQuota)) },
  verdict: { method: "POST", run: handleVerdict },
  centers: { method: "GET", run: async (req) => checkKey(req) ?? (await handleCenters(req, searchPlaces, takeQuota)) },
};

Deno.serve(async (req) => {
  const name = new URL(req.url).pathname.replace(/\/+$/, "").split("/").pop() ?? "";
  const route = Object.hasOwn(ROUTES, name) ? ROUTES[name] : null;
  const headers: Record<string, string> = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  // 판정만 다른 사이트의 웹페이지에서 바로 부를 수 있음 (개인정보도 우리 키도 쓰지 않음)
  if (name === "verdict") Object.assign(headers, { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  const { status, body } = !route ? fail(404, "NOT_FOUND", "없는 주소예요.")
    : req.method !== route.method ? fail(405, "METHOD_NOT_ALLOWED", `${route.method}로 불러 주세요.`)
    : await route.run(req).catch((e) => { console.error("api-v1", name, e instanceof Error ? e.message : ""); return serverError(); });
  return Response.json(body, { status, headers });
});
