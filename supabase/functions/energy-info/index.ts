// 고칠지도 전기 사용량 조회 (Supabase Edge Function energy-info)
// 브라우저(preview/diagnose) → 이 함수 → 한국에너지공단 공공 API → 필요한 값만 추려서 → 브라우저
// - 키는 Supabase 비밀 값 DATA_GO_KR_KEY에만 둡니다. 브라우저·GitHub에는 절대 넣지 않아요. 없으면 no_key(503).
// - 모델명만 받고, 저장하지 않아요(로그에도 남기지 않음). 로그인 없이 부르므로 배포할 때 verify_jwt를 꺼요.
// - 하루 한도(개발용 10,000건)를 아끼려고 같은 모델은 하루 동안 기억하고, 서버 한 대가 한 시간에 묻는 횟수도 막아요.
import { cleanModel, findModel, KINDS, listUrl } from "./logic.js";

const ORIGIN = "https://hcb22.github.io";
const CORS = { "Access-Control-Allow-Origin": ORIGIN, "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" };
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { ...CORS, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });

const DAY = 86_400_000, HOUR = 3_600_000, HOUR_MAX = 300;
const CALL_MS = 25_000; // 냉장고 목록은 답이 8초 넘게 걸리기도 해요 (12-28 확인)
const cache = new Map<string, { at: number; body: unknown }>();
let calls = { from: 0, n: 0 };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (req.headers.get("origin") !== ORIGIN) return json({ error: "origin" }, 403);
  const b = await req.json().catch(() => null);
  const kind = typeof b?.kind === "string" && Object.hasOwn(KINDS, b.kind) ? (b.kind as keyof typeof KINDS) : null;
  const model = cleanModel(b?.model);
  if (!kind || !model) return json({ error: "bad_request" }, 400);
  const key = Deno.env.get("DATA_GO_KR_KEY");
  if (!key) return json({ error: "no_key" }, 503);

  const id = `${kind}|${model}`, now = Date.now(), hit = cache.get(id);
  if (hit && now - hit.at < DAY) return json(hit.body);
  if (now - calls.from > HOUR) calls = { from: now, n: 0 };
  if (calls.n >= HOUR_MAX) return json({ error: "busy" }, 429);

  try {
    const body = await findModel(kind, model, async (op: string, name: string) => {
      calls.n++;
      const from = Date.now();
      const r = await fetch(listUrl(op, key, name), { signal: AbortSignal.timeout(CALL_MS) });
      const t = await r.text();
      // 원인 확인용: 걸린 시간과 답의 앞부분 (공개된 제품 정보뿐. 찾은 모델명과 키는 지움)
      console.log(JSON.stringify({ at: "energy_call", op, ms: Date.now() - from, status: r.status, size: t.length, head: t.replaceAll(key, "[키]").replaceAll(name, "[모델]").replace(/\s+/g, " ").slice(0, 700) }));
      // 키가 틀리면 JSON이 아니라 글이나 XML로 답해요. 주소에는 키가 있으니 로그에 남기지 않아요
      try { return JSON.parse(t); } catch { throw new Error(`HTTP ${r.status} ${t.replace(/\s+/g, " ").slice(0, 160)}`); }
    });
    if (cache.size >= 500) cache.delete(cache.keys().next().value!);
    cache.set(id, { at: now, body });
    return json(body);
  } catch (e) {
    console.error(JSON.stringify({ at: "energy_failed", kind, error: String((e as Error).message).replaceAll(key, "[키]").slice(0, 240) }));
    return json({ error: "upstream" }, 502);
  }
});
