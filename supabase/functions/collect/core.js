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
  if (code !== null && !/^0+$/.test(code)) throw new CollectError(["20", "30", "31", "32"].includes(code) ? "bad_key" : code === "22" ? "quota" : code === "21" ? "no_data" : "api", `${code} ${message}`.slice(0, 200), { again: ["01", "02", "04", "05"].includes(code) });
  return { total: Number(tag(text, "totalCount") ?? 0), items: [...text.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => Object.fromEntries([...m[1].matchAll(/<(\w+)>([\s\S]*?)<\/\1>/g)].map(([, k, v]) => [k, unxml(v)]))) };
}
export function priceCall(ctx, op, params) {
  const key = ctx.env("DATA_GO_KR_KEY");
  if (!key) throw new CollectError("no_key", "DATA_GO_KR_KEY가 없어요");
  return call(ctx, `${PRICE_API}/${op}?serviceKey=${encodeKey(key)}&${new URLSearchParams(params)}`, { Accept: "application/xml" }, readPriceXml);
}

// 우리 물건과 맞는 품목만. skip: 새 제품 본체가 아니거나 쓰임이 다른 상품을 이름으로 빼요
// 전자레인지·밥솥·청소기·휴대폰·가방 등은 이 자료에 없고, 셔츠·니트는 스웨터만 있어서 넣지 않았어요 (12-30 확인)
const NOT_NEW = "대여|렌탈|중고|리퍼|부품|케이스|커버|덮개|키즈|아동|유아|주니어";
export const PRICE_ITEMS = {
  hairdryer: { code: "L01202", skip: "거치대|노즐|필터|미니|다이슨" },  // 다이슨이 3분의 1이 넘어 보통 드라이기 값이 크게 부풀어요
  fan: { code: "E03108", skip: "보호망|휴대용|손선풍기|핸디|목걸이|넥|미니|탁상|차량용|공업용|업소용|산업용" },
  padding: { code: "C01301" }, jeans: { code: "C01304", skip: "반바지" }, sneakers: { code: "C02103", skip: "깔창" }, dress_shoes: { code: "C02102", skip: "깔창" },
};
const PRICE_PAGES = 8, PRICE_ROWS = 1000, PRICE_LEAST = 50;
const ymd = (ms) => new Date(ms).toISOString().slice(0, 10).replaceAll("-", "");
// 상품 목록 → 가운데 절반(25~75%)의 범위. 같은 상품은 한 번만 세요. 상품이 적으면 null
export function priceRow(item, day, list) {
  const skip = new RegExp(PRICE_ITEMS[item].skip ? `${NOT_NEW}|${PRICE_ITEMS[item].skip}` : NOT_NEW), seen = new Map();
  for (const p of list) { const won = Number(p.dp) || Number(p.sp); if (p.pi && p.pn && won >= 1000 && !skip.test(p.pn)) seen.set(p.pi, won); }
  const a = [...seen.values()].sort((x, y) => x - y), at = (q) => a[Math.round((a.length - 1) * q)];
  return a.length < PRICE_LEAST ? null : { item, price_date: `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6)}`, products: a.length, price_min: Math.floor(at(0.25) / 1000) * 1000, price_max: Math.ceil(at(0.75) / 1000) * 1000 };
}
async function prices(ctx) {
  const ask = (code, day, pageNo, numOfRows) => priceCall(ctx, "getPriceInfo", { itemCode: code, startDate: day, endDate: day, pageNo, numOfRows });
  // 자료가 열흘쯤 늦게 나와서, 닷새 전부터 거꾸로 가며 자료가 있는 가장 최근 날을 찾아요
  let day = null;
  for (let ago = 5; ago <= 40 && !day; ago++) {
    const d = ymd(ctx.now() - ago * 86_400_000);
    try { if ((await ask(PRICE_ITEMS.jeans.code, d, 1, 1)).items.length) day = d; } catch (e) { if (e.code !== "no_data") throw e; }
  }
  if (!day) throw new CollectError("no_data", "최근 40일 가격이 없어요");
  // 첫 쪽만 보면 비슷한 상품이 몰려 값이 치우쳐서 끝까지 받아요
  const got = await Promise.all(Object.entries(PRICE_ITEMS).map(async ([item, { code }]) => {
    const list = [];
    try {
      for (let n = 1; n <= PRICE_PAGES; n++) { const r = await ask(code, day, n, PRICE_ROWS); list.push(...r.items); if (!r.items.length || list.length >= r.total) break; }
    } catch (e) { if (e.code !== "no_data") throw e; }
    return { count: list.length, row: priceRow(item, day, list) };
  }));
  const rows = got.flatMap((g) => g.row ?? []);
  ctx.stats.rejected = got.length - rows.length;   // 상품이 모자라 값을 만들지 못한 물건 수
  if (!rows.length) throw new CollectError("format", "쓸 수 있는 가격이 없어요");
  return { rows, fetched: got.reduce((s, g) => s + g.count, 0), nextPage: 1 };
}

export const SOURCES = { ...Object.fromEntries(Object.entries(PAGES).map(([id, page]) => [id, watch(page)])), price_online: prices };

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
