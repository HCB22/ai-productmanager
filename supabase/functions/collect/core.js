// 자동 수집 규칙 (Deno 함수와 node 시험이 같이 씀): 외부 API 부르기 → 검증 → 저장할 모양으로 바꾸기.
// 인터넷·DB는 deps로 받아서 시험할 때 가짜로 바꿀 수 있어요.
import { encodeKey, BASE, KINDS, num, parseList } from "../energy-info/logic.js";

export const REGIONS = {
  seoul: [37.57, 126.98], busan: [35.18, 129.08], daegu: [35.87, 128.6], incheon: [37.46, 126.71], gwangju: [35.16, 126.85], daejeon: [36.35, 127.38],
  ulsan: [35.54, 129.31], sejong: [36.48, 127.29], gyeonggi: [37.27, 127.01], gangwon: [37.88, 127.73], chungbuk: [36.64, 127.49], chungnam: [36.66, 126.67],
  jeonbuk: [35.82, 127.15], jeonnam: [34.82, 126.46], gyeongbuk: [36.57, 128.73], gyeongnam: [35.23, 128.68], jeju: [33.5, 126.53],
}; // preview/diagnose/weather.js REGIONS와 같게 (시험이 확인)

// 다시 해 볼 만한 오류인지(again)와 기록에 남길 이름(code)을 함께 들고 다녀요
export class CollectError extends Error {
  constructor(code, message, { again = false, status = null, wait = 0 } = {}) { super(message); Object.assign(this, { code, again, status, wait }); }
}

const TRIES = 3, CALL_MS = 30_000, BUDGET_MS = 110_000; // 한 곳에 쓰는 시간 상한. 함수 전체 제한(150초)보다 짧게

// 외부 API 한 번 부르기: 끊김·시간 초과·429·5xx만 최대 3번까지(1초, 4초 쉬고)
async function call(ctx, url, headers, check) {
  for (let n = 1; ; n++) {
    try {
      const left = ctx.deadline - ctx.now();
      if (left < 1000) throw new CollectError("timeout", "정해 둔 시간을 넘겼어요");
      ctx.stats.http_calls++;
      let r, text;
      try { r = await ctx.fetch(url, { headers, signal: AbortSignal.timeout(Math.min(CALL_MS, left)) }); text = await r.text(); }
      catch (e) { throw new CollectError(e?.name === "TimeoutError" || e?.name === "AbortError" ? "timeout" : "network", e?.name === "TimeoutError" ? "답이 너무 늦어요" : "연결하지 못했어요", { again: true }); }
      ctx.stats.http_status = r.status;
      if (!r.ok) {
        const wait = Math.min(10, Number(r.headers.get("retry-after")) || 0) * 1000;
        throw new CollectError(r.status === 429 ? "rate_limit" : r.status === 401 || r.status === 403 ? "bad_key" : "http", `HTTP ${r.status} ${text.replace(/\s+/g, " ").slice(0, 120)}`, { again: r.status === 429 || r.status >= 500, status: r.status, wait });
      }
      let json;
      try { json = JSON.parse(text); } catch { throw new CollectError("format", `JSON이 아니에요: ${text.replace(/\s+/g, " ").slice(0, 120)}`); }
      return check(json);
    } catch (e) {
      if (!e.again || n >= TRIES) throw e;
      const wait = Math.max(e.wait ?? 0, n === 1 ? 1000 : 4000);
      if (ctx.now() + wait >= ctx.deadline) throw e;
      ctx.stats.retries++;
      await ctx.sleep(wait);
    }
  }
}

const text = (v, n) => { const s = String(v ?? "").replace(/\s+/g, " ").trim(); return s && s !== "NULL" && s !== "null" ? s.slice(0, n) : null; };
const between = (v, a, b) => typeof v === "number" && Number.isFinite(v) && v >= a && v <= b;
const r1 = (n) => Math.round(n * 10) / 10;

// ── 날씨: 낮 9~18시를 하루 한 줄로. 비·눈·더위·추위 기준은 weather.js와 같아요
export function weatherRows(json) {
  const list = Array.isArray(json) ? json : [json], ids = Object.keys(REGIONS);
  if (list.length !== ids.length) throw new CollectError("format", `지역 ${ids.length}곳 가운데 ${list.length}곳만 왔어요`);
  const rows = []; let fetched = 0;
  list.forEach((one, i) => {
    const h = one?.hourly, by = new Map();
    if (!Array.isArray(h?.time)) return void fetched++;
    h.time.forEach((t, n) => {
      const day = String(t).slice(0, 10), hour = Number(String(t).slice(11, 13));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
      if (!by.has(day)) by.set(day, []);
      if (hour >= 9 && hour < 18) by.get(day).push([h.temperature_2m?.[n], h.precipitation?.[n], h.snowfall?.[n], h.precipitation_probability?.[n] ?? 0]);
    });
    for (const [day, v] of by) {
      fetched++;
      if (v.length !== 9 || !v.every(([t, r, s, p]) => between(t, -60, 60) && between(r, 0, 500) && between(s, 0, 100) && between(p, 0, 100))) continue;
      const sum = (k) => v.reduce((a, x) => a + x[k], 0), temps = v.map((x) => x[0]), top = Math.max(...temps), rain = sum(1), snow = sum(2), prob = Math.max(...v.map((x) => x[3]));
      const kind = snow >= 0.5 ? "snow" : rain >= 1 || (prob >= 60 && rain >= 0.3) ? "rain" : top >= 33 ? "hot" : top <= -5 ? "cold" : "good";
      rows.push({ region_id: ids[i], day, temp_min: r1(Math.min(...temps)), temp_max: r1(top), rain_mm: r1(rain), snow_cm: r1(snow), rain_prob: Math.round(prob), kind });
    }
  });
  return { rows, fetched };
}
async function weather(ctx) {
  const at = Object.values(REGIONS), q = (n) => at.map((x) => x[n]).join(",");
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${q(0)}&longitude=${q(1)}&hourly=temperature_2m,precipitation_probability,precipitation,snowfall&timezone=Asia%2FSeoul&forecast_days=7`;
  return { ...(await call(ctx, url, {}, weatherRows)), nextPage: 1 };
}

// ── 전기 사용량: 한 번에 100개씩 2쪽. 다음 시간에는 이어서, 끝까지 가면 처음부터
const PAGE = 100, PAGES = 2;
export function energyRows(json, kind) {
  const spec = KINDS[kind][0], root = json?.response ?? json, head = root?.header ?? root, body = root?.body ?? root, code = String(head?.resultCode ?? "").replace(/^0+(?=\d)/, "");
  if (!/^[03]$/.test(code)) {
    const msg = `결과 코드 ${code || "없음"} ${String(head?.resultMsg ?? "").slice(0, 80)}`;
    if (code === "22") throw new CollectError("quota", msg);
    if (["20", "30", "31", "32"].includes(code)) throw new CollectError("bad_key", msg);
    throw new CollectError(code === "23" ? "rate_limit" : code ? "upstream" : "format", msg, { again: ["1", "2", "4", "5", "23"].includes(code) });
  }
  const raw = body?.items?.item ?? body?.items ?? [], n = !raw ? 0 : Array.isArray(raw) ? raw.length : Object.keys(raw).length ? 1 : 0;
  const rows = parseList(json, spec).map((x) => ({ model_key: x.model.replace(/\s+/g, "").toUpperCase(), company: x.company ?? "", model: x.model, use_kwh: x.use, size_l: x.size, grade: x.grade }))
    .filter((x) => x.model_key.length >= 2 && x.use_kwh < 10000 && (x.size_l === null || x.size_l < 10000));
  return { rows, fetched: n, total: num(body?.totalCount) ?? 0 };
}
const energy = (kind) => async (ctx, page) => {
  const key = ctx.env("DATA_GO_KR_KEY");
  if (!key) throw new CollectError("no_key", "Supabase Secrets에 DATA_GO_KR_KEY가 없어요");
  const out = { rows: [], fetched: 0, nextPage: page };
  for (let i = 0; i < PAGES; i++) {
    if (i) await ctx.sleep(1000); // 초당 횟수 제한
    const url = `${BASE}/${KINDS[kind][0].op}?serviceKey=${encodeKey(key)}&pageNo=${out.nextPage}&numOfRows=${PAGE}&apiType=json`;
    const got = await call(ctx, url, {}, (j) => energyRows(j, kind));
    out.rows.push(...got.rows); out.fetched += got.fetched;
    const done = got.fetched === 0 || (got.total ? out.nextPage * PAGE >= got.total : got.fetched < PAGE);
    // 차례가 끝을 넘어가 있었으면(제품 수가 줄어듦) 처음부터 다시
    if (done && got.fetched === 0 && out.nextPage > 1 && i === 0) { out.nextPage = 1; continue; }
    out.nextPage = done ? 1 : out.nextPage + 1;
    if (done) break;
  }
  if (!out.fetched) throw new CollectError("empty", "등록된 제품이 하나도 오지 않았어요");
  return out;
};

// ── 리콜: 품목 이름으로 찾기 (제품안전정보센터 Open API v2.1, 2026-10-16). 한 번에 5개 낱말씩 돌아가며
export const RECALL_WORDS = [["earbuds", "이어폰"], ["kettle", "전기포트"], ["kettle", "전기주전자"], ["microwave", "전자레인지"], ["hairdryer", "헤어드라이어"], ["hairdryer", "모발건조기"], ["vacuum", "청소기"], ["smartphone", "휴대폰"],
  ["rice_cooker", "밥솥"], ["fan", "선풍기"], ["airfryer", "에어프라이어"], ["heating_pad", "전기장판"], ["heating_pad", "전기요"], ["heating_pad", "전기매트"], ["humidifier", "가습기"], ["washer", "세탁기"], ["fridge", "냉장고"]];
const WORDS = 5;
export function recallRows(json, itemId) {
  const code = String(json?.resultCode ?? "");
  if (code === "2004") return { rows: [], fetched: 0 }; // 자료 없음
  if (code !== "2000") throw new CollectError(code === "4000" || code === "4001" ? "bad_key" : code ? "upstream" : "format", `결과 코드 ${code || "없음"} ${String(json?.resultMsg ?? "").slice(0, 80)}`, { again: code === "5000" });
  const list = Array.isArray(json.resultData) ? json.resultData : [];
  const rows = list.map((x) => {
    const uid = text(x?.recallUid, 41), name = text(x?.recallProductName, 200), d = /^(\d{4})(\d{2})(\d{2})$/.exec(String(x?.publishDate ?? "")), iso = d && `${d[1]}-${d[2]}-${d[3]}`;
    if (!uid || !/^[0-9A-Za-z_-]{1,40}$/.test(uid) || !name || !iso || iso < "1990-01-01" || Number.isNaN(Date.parse(iso)) || new Date(iso).toISOString().slice(0, 10) !== iso) return null;
    return { recall_uid: uid, item_id: itemId, product_name: name, brand: text(x.recallBrandName, 100), model: text(x.recallModelName, 500), company: text(x.recallCmpnyName, 100), published_on: iso, defect: text(x.harmDscr, 500), action: text(x.publishActionDscr, 500) };
  }).filter(Boolean);
  return { rows, fetched: list.length };
}
async function recalls(ctx, page) {
  const key = ctx.env("SAFETYKOREA_AUTH_KEY");
  if (!key) throw new CollectError("no_key", "Supabase Secrets에 SAFETYKOREA_AUTH_KEY가 없어요");
  const from = ((page - 1) * WORDS) % RECALL_WORDS.length, out = { rows: [], fetched: 0, nextPage: from + WORDS >= RECALL_WORDS.length ? 1 : from / WORDS + 2 };
  for (const [itemId, word] of RECALL_WORDS.slice(from, from + WORDS)) {
    if (out.asked) await ctx.sleep(500);
    out.asked = true;
    // 설명서의 주소는 http지만 인증키가 그대로 보이지 않게 https로 불러요
    const got = await call(ctx, `https://www.safetykorea.kr/openapi/api/recall/recallList.json?conditionKey=recallProductName&conditionValue=${encodeURIComponent(word)}`, { AuthKey: key }, (j) => recallRows(j, itemId));
    out.rows.push(...got.rows); out.fetched += got.fetched;
  }
  return out;
}

export const SOURCES = { weather, energy_fridge: energy("fridge"), energy_kimchi: energy("kimchi"), recalls };
const KEY_OF = { weather: (r) => `${r.region_id}|${r.day}`, energy_fridge: (r) => `${r.model_key}|${r.company}`, energy_kimchi: (r) => `${r.model_key}|${r.company}`, recalls: (r) => r.recall_uid };

// 한 곳 수집: 시작 기록 → 받기·검증 → 저장(성공 기록까지 한 번에) 또는 실패 기록
export async function collectOne(id, trigger, user, deps) {
  const begun = await deps.rpc("collect_begin", { p_source: id, p_trigger: trigger, p_user: user });
  if (!begun?.run_id) return { source: id, status: "refused", reason: begun?.refused ?? "unknown" };
  const stats = { http_calls: 0, retries: 0, fetched: 0, rejected: 0, http_status: null };
  const ctx = { ...deps, stats, deadline: deps.now() + BUDGET_MS };
  try {
    const got = await SOURCES[id](ctx, begun.page);
    // 같은 묶음 안의 겹치는 자료는 마지막 것만 (upsert 한 번에 같은 키가 두 번 있으면 안 돼요)
    const rows = [...new Map(got.rows.map((r) => [KEY_OF[id](r), r])).values()];
    stats.fetched = got.fetched; stats.rejected = Math.max(0, got.fetched - got.rows.length);
    // 절반 넘게 이상하면 저쪽 모양이 바뀐 것일 수 있으니 저장하지 않고 알려요
    if (got.fetched && stats.rejected * 2 > got.fetched) throw new CollectError("validation", `${got.fetched}건 가운데 ${stats.rejected}건이 검증을 통과하지 못했어요`);
    let saved;
    try { saved = await deps.rpc("collect_save", { p_run: begun.run_id, p_rows: rows, p_next_page: got.nextPage, p_stats: stats }); }
    catch (e) { throw new CollectError("db", String(e?.message)); }
    return { source: id, status: "success", ...saved };
  } catch (e) {
    const code = e instanceof CollectError ? e.code : "bug", status = code === "no_key" ? "skipped" : "failed";
    let message = String(e?.message ?? e);
    for (const name of ["DATA_GO_KR_KEY", "SAFETYKOREA_AUTH_KEY"]) { const k = deps.env(name)?.trim(); if (k) for (const v of [k, encodeURIComponent(k), encodeKey(k)]) message = message.replaceAll(v, "[키]"); }
    if (e?.status) stats.http_status = e.status;
    await deps.rpc("collect_fail", { p_run: begun.run_id, p_status: status, p_code: code, p_message: message.slice(0, 300), p_stats: stats });
    return { source: id, status, error: code };
  }
}

// 요청 하나: 누가 불렀는지 확인하고 맞는 곳만 수집. { status, body }를 돌려줘요
//   Cron   : x-collect-secret(Vault 값) → run(켜 둔 곳 모두), retry(실패한 곳만)
//   관리자 : 로그인 토큰(collect_admins에 있는 계정) → recollect(고른 곳 하나)
export async function handle({ secret, bearer, body }, deps) {
  const action = body?.action;
  let ids, trigger, user = null;
  if (secret) {
    if (!(await deps.rpc("collect_secret_ok", { p_secret: secret }))) return { status: 401, body: { error: "bad_secret" } };
    if (action === "run") { ids = Object.keys(SOURCES); trigger = "cron"; }
    else if (action === "retry") { ids = ((await deps.rpc("collect_retry_due", {})) ?? []).filter((x) => Object.hasOwn(SOURCES, x)); trigger = "retry"; }
    else return { status: 400, body: { error: "bad_request" } };
  } else {
    if (!bearer) return { status: 401, body: { error: "no_auth" } };
    user = await deps.adminId(bearer);
    if (!user) return { status: 403, body: { error: "not_admin" } };
    if (action !== "recollect" || typeof body?.source !== "string" || !Object.hasOwn(SOURCES, body.source)) return { status: 400, body: { error: "bad_request" } };
    ids = [body.source]; trigger = "manual";
  }
  // 한 곳이 실패해도 다른 곳은 계속해요
  const results = await Promise.all(ids.map((id) => collectOne(id, trigger, user, deps).catch((e) => { deps.log?.({ at: "collect_failed", source: id, error: String(e?.message).slice(0, 200) }); return { source: id, status: "failed", error: "db" }; })));
  const one = trigger === "manual" ? results[0] : null;
  return { status: one?.status === "refused" ? 409 : 200, body: { results } };
}
