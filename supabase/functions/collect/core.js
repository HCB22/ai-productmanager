// 자동 수집 규칙 (Deno 함수와 node 시험이 같이 씀): 바깥 자료 받기 → 검증 → 저장할 모양으로 바꾸기.
// 인터넷·DB는 deps로 받아서 시험할 때 가짜로 바꿀 수 있어요.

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
      return await check(text);
    } catch (e) {
      if (!e.again || n >= TRIES) throw e;
      const wait = Math.max(e.wait ?? 0, n === 1 ? 1000 : 4000);
      if (ctx.now() + wait >= ctx.deadline) throw e;
      ctx.stats.retries++;
      await ctx.sleep(wait);
    }
  }
}

// ── 요금표: 화면에 보이는 금액(1,000 같은 모양)만 모아 지문을 만들어요. 가격은 저장하지 않아요.
//    광고나 메뉴가 바뀐 것은 무시하고, 금액이 하나라도 달라지면 지문이 달라져요
export const PAGES = {
  page_samsung: { url: "https://www.samsungsvc.co.kr/info/fee?tab=service", least: 4 },
  page_lg: { url: "https://www.lge.co.kr/support/rates-warranty-guide", least: 4 },
  // word: 요금 안내 화면이 맞는지 확인할 낱말. 쇼핑몰 첫 화면으로 넘어가면 상품 가격을 요금으로 잘못 알 수 있어요
  page_cuckoo: { url: "https://www.cuckoo.co.kr/customer/serviceGuide", least: 2, word: "출장비" },
  page_cuchen: { url: "https://m.cuchenmall.co.kr/content/content.php?cont=as-step_00", least: 1, word: "출장비" },
  page_skmagic: { url: "https://www.skintellixservice.com/web/visit/charge/visitCharge.do", least: 20, word: "출장비" },
  page_winia: { url: "https://www.q-aid.co.kr/service/charge/1", least: 3, word: "출장비" },
  // 옷·가방 수선
  page_uniqlo: { url: "https://www.uniqlo.com/kr/ko/special-feature/sustainability/re-uniqlo-studio", least: 5, word: "수선" },
  page_laundry: { url: "https://docs.channel.io/71f561d4/ko/articles/%ED%92%88%EB%AA%A9%EB%B3%84-%EC%88%98%EC%84%A0-%EA%B0%80%EA%B2%A9%ED%91%9C-4e3fb540", least: 12, word: "재박음질" },
  page_samsonite: { url: "https://www.samsonite.co.kr/faq?tag=as-progress", least: 15, word: "수리 금액" },
  page_apple: { url: "https://m.q-aid.co.kr/appleService/price", least: 100 },
};
export async function pageRow(html, { url, least, word = "" }) {
  const seen = html.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->/gi, " ").replace(/<[^>]*>/g, " ");
  const found = seen.match(/(?<![\d,])\d{1,3}(?:,\d{3})+(?![\d,])/g) ?? [];
  // 점검 화면이나 다른 화면으로 넘어간 것을 "가격이 바뀜"으로 잘못 알지 않게
  if (!seen.includes(word)) throw new CollectError("format", `"${word}"라는 말이 없어요. 다른 화면으로 넘어갔는지 확인해 주세요`);
  if (found.length < least) throw new CollectError("format", `금액이 ${found.length}개뿐이에요. 화면이 바뀌었는지 확인해 주세요`);
  const sum = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(found.join("|")));
  return { rows: [{ url, fingerprint: [...new Uint8Array(sum)].map((b) => b.toString(16).padStart(2, "0")).join(""), amounts: found.length }], fetched: 1 };
}
const watch = (page) => async (ctx) => ({ ...(await call(ctx, page.url, { "User-Agent": "gochiljido-price-watch/1.0 (once a day)", Accept: "text/html" }, (t) => pageRow(t, page))), nextPage: 1 });

// ── 새 제품 가격: 국가데이터처 온라인 수집 가격 (data.go.kr 15080757, 이용 제한 없음). 답은 XML
const PRICE_API = "https://apis.data.go.kr/1240000/bpp_openapi";
const encodeKey = (k) => (/%[0-9A-F]{2}/i.test(k) ? k.trim() : encodeURIComponent(k.trim())); // 인코딩된 키를 넣어도 두 번 바꾸지 않아요
const unxml = (s) => s.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&").trim();
const tag = (x, n) => { const m = x.match(new RegExp(`<${n}>([\\s\\S]*?)</${n}>`)); return m ? unxml(m[1]) : null; };
export function readPriceXml(text) {
  const code = tag(text, "resultCode") ?? tag(text, "returnReasonCode"), message = tag(text, "resultMsg") ?? tag(text, "returnAuthMsg") ?? "";
  // 실제 답에는 결과 코드가 없을 때도 있어요. 목록이 있으면 정상으로 봐요
  if (code === null && !/<items\b/.test(text)) throw new CollectError("format", `알 수 없는 답이에요: ${text.replace(/\s+/g, " ").slice(0, 120)}`);
  if (code !== null && !/^0+$/.test(code)) throw new CollectError(["20", "30", "31", "32"].includes(code) ? "bad_key" : code === "22" ? "quota" : "api", `${code} ${message}`.slice(0, 200), { again: ["01", "02", "04", "05"].includes(code) });
  return { total: Number(tag(text, "totalCount") ?? 0), tail: text.replace(/<items>[\s\S]*<\/items>/, "").slice(0, 400), items: [...text.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => Object.fromEntries([...m[1].matchAll(/<(\w+)>([\s\S]*?)<\/\1>/g)].map(([, k, v]) => [k, unxml(v)]))) };
}
export function priceCall(ctx, op, params) {
  const key = ctx.env("DATA_GO_KR_KEY");
  if (!key) throw new CollectError("no_key", "DATA_GO_KR_KEY가 없어요");
  return call(ctx, `${PRICE_API}/${op}?serviceKey=${encodeKey(key)}&${new URLSearchParams(params)}`, { Accept: "application/xml" }, readPriceXml);
}

export const SOURCES = Object.fromEntries(Object.entries(PAGES).map(([id, page]) => [id, watch(page)]));

// 한 곳 수집: 시작 기록 → 받기·검증 → 저장(성공 기록까지 한 번에) 또는 실패 기록
export async function collectOne(id, trigger, user, deps) {
  const begun = await deps.rpc("collect_begin", { p_source: id, p_trigger: trigger, p_user: user });
  if (!begun?.run_id) return { source: id, status: "refused", reason: begun?.refused ?? "unknown" };
  const stats = { http_calls: 0, retries: 0, fetched: 0, rejected: 0, http_status: null };
  const ctx = { ...deps, stats, deadline: deps.now() + BUDGET_MS };
  try {
    const got = await SOURCES[id](ctx, begun.page);
    stats.fetched = got.fetched;
    let saved;
    try { saved = await deps.rpc("collect_save", { p_run: begun.run_id, p_rows: got.rows, p_next_page: got.nextPage, p_stats: stats }); }
    catch (e) { throw new CollectError("db", String(e?.message)); }
    return { source: id, status: "success", ...saved };
  } catch (e) {
    const code = e instanceof CollectError ? e.code : "bug", status = code === "no_key" ? "skipped" : "failed";
    const message = String(e?.message ?? e);
    if (e?.status) stats.http_status = e.status;
    await deps.rpc("collect_fail", { p_run: begun.run_id, p_status: status, p_code: code, p_message: message.slice(0, 300), p_stats: stats });
    return { source: id, status, error: code };
  }
}

// 저장하지 않고 통계청 답만 들여다보기 (Vault 비밀 값으로만). code가 없으면 품목 목록, 있으면 그 품목의 하루 가격
async function look({ code, date, page = 1 }, deps) {
  const ctx = { ...deps, stats: { http_calls: 0, retries: 0 }, deadline: deps.now() + BUDGET_MS };
  if (code && !(/^[A-Z]\d{5,6}$/.test(code) && /^\d{8}$/.test(date))) return { status: 400, body: { error: "bad_request" } };
  try { return { status: 200, body: await priceCall(ctx, code ? "getPriceInfo" : "getPriceItemList", code ? { itemCode: code, startDate: date, endDate: date, pageNo: Number(page) || 1, numOfRows: 1000 } : { pageNo: Number(page) || 1, numOfRows: 500 }) }; }
  catch (e) { return { status: 502, body: { error: e?.code ?? "bug", message: String(e?.message).slice(0, 200), http: ctx.stats.http_status } }; }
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
    else if (action === "look") return look(body, deps);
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
