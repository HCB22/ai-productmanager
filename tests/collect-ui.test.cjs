// 지난 진단의 수리 결과 칸과 수집 관리 화면 점검: 가짜 서버로 실제 브라우저에서 열어 봐요. 진짜 Supabase에는 보내지 않아요.
// 실행: npm i --no-save playwright && npx playwright install chromium && node --test tests/collect-ui.test.cjs
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."), BASE = "https://hcb22.github.io/ai-productmanager/";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json" };
const NOW = "2026-12-29T14:00:00+09:00", X = `<img src=x onerror="window.__xss=1">`;
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const BASIC = { "fot-nick": "시험이", "fot-consent": { v: "v2", save: false }, "fot-ai": { v: "v4", on: false } };
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function open(t, file, { store = {}, api = () => null, view = { width: 390, height: 844 }, dark = false } = {}) {
  const ctx = await browser.newContext({ locale: "ko-KR", viewport: view, deviceScaleFactor: process.env.SHOT ? 2 : 1, colorScheme: dark ? "dark" : "light" });
  t.after(() => ctx.close());
  const page = await ctx.newPage(), asked = [], errors = [];
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (/Content Security Policy/.test(m.text())) errors.push(m.text()); });
  await page.clock.setFixedTime(new Date(NOW));
  await page.addInitScript((s) => { for (const [k, v] of Object.entries(s)) if (localStorage.getItem(k) === null) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); }, store);
  await ctx.route("**/*", async (route) => {
    const q = route.request(), u = new URL(q.url());
    if (u.href.startsWith(BASE)) { const f = path.join(ROOT, u.pathname.slice(new URL(BASE).pathname.length)); return route.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] || "application/octet-stream" }); }
    if (u.hostname.endsWith(".supabase.co")) {
      if (q.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
      asked.push({ path: u.pathname, q: u.searchParams, body: q.postDataJSON(), auth: q.headers().authorization });
      const r = api(u, q, asked) ?? { status: 503, json: {} };
      return route.fulfill({ status: r.status ?? 200, headers: CORS, json: r.json });
    }
    if (u.hostname === "api.open-meteo.com") return route.fulfill({ headers: CORS, json: forecast() });
    if (u.hostname === "challenges.cloudflare.com") return route.fulfill({ contentType: MIME[".js"], body: `window.turnstile={render:(b,o)=>{setTimeout(()=>o.callback("cap"),0);return 1},remove(){}}` });
    return route.fulfill({ headers: CORS, contentType: /css/.test(u.href) ? "text/css" : MIME[".js"], body: "" });
  });
  await page.goto(BASE + file);
  t.after(async () => { assert.deepEqual(errors, []); });
  return { page, asked };
}
const shot = async (page, name, opt = {}) => { if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-${name}.png`, ...opt }); };
function forecast() {
  const h = { time: [], temperature_2m: [], precipitation_probability: [], precipitation: [], snowfall: [] };
  for (let d = 0; d < 7; d++) for (let i = 0; i < 24; i++) { h.time.push(`${new Date(Date.UTC(2026, 11, 29 + d)).toISOString().slice(0, 10)}T${String(i).padStart(2, "0")}:00`); h.temperature_2m.push(8); h.precipitation_probability.push(0); h.precipitation.push(0); h.snowfall.push(0); }
  return { current: { temperature_2m: 8, relative_humidity_2m: 40 }, hourly: h };
}
async function diagnose(page, item, symptom) {
  await page.click("[data-go='s1']"); await page.click("[data-cat='appliance']"); await page.click(`[data-item='${item}']`);
  await page.click("#s1Next"); await page.click(".next[data-go='s3']"); await page.fill("#symptom", symptom); await page.click("#run");
  await page.waitForSelector(".verdict");
}

// 서버에 저장된 지난 진단이 하나 있는 기기
const DID = "00000000-0000-4000-8000-0000000000d1";
const SAVED = { ...BASIC, "fot-consent": { v: "v2", save: true }, "fot-sb-session": { access: "user-token", refresh: "r", exp: 4102444800, uid: "u1" }, "fot-consent-db": "u1:v2", "fot-nick-db": "u1:시험이" };
const past = (o = {}) => ({ id: DID, category: "appliance", item: "microwave", brand: null, symptom: "안 데워져요", age: "1to3", verdict: "replace", fault_ids: [], route: "service_center", created_at: "2026-12-20T03:00:00Z", feedback: null, repair_reports: null, ...o });
const userApi = (row = past(), o = {}) => (u, q) => ({ "/rest/v1/diagnoses": { json: [row] }, "/rest/v1/rpc/repair_stats": { json: [] }, "/rest/v1/repair_reports": { status: 201, json: null }, ...o })[u.pathname] ?? null;
const cells = async (page) => (await page.locator(".compare").first().innerText()).replace(/\s+/g, " ");
const sent = (asked) => asked.filter((a) => a.path === "/rest/v1/repair_reports").map((a) => { const { updated_at, ...b } = a.body; return b; });

test("지난 진단에서만 실제 원인과 낸 돈을 적고, 서버에 그대로 보내요", async (t) => {
  const { page, asked } = await open(t, "preview/diagnose/index.html", { store: SAVED, api: userApi() });
  await page.click("[data-hist='0']"); await page.waitForSelector(".verdict");
  assert.equal(await page.locator(".rep").getAttribute("open"), null);   // 처음에는 접혀 있어요
  await page.click(".rep summary");
  const ids = await page.locator("#repFault option").evaluateAll((l) => l.map((x) => x.value));
  assert.ok(ids.length > 3 && ids.at(0) === "" && ids.at(-1) === "other");
  await page.selectOption("#repFault", ids[1]); await page.fill("#repPaid", "많이");
  await page.click("[data-rep=fixed]"); await page.getByText("낸 돈을 읽지 못했어요").waitFor();
  assert.equal(await page.inputValue("#repFault"), ids[1]); assert.equal(await page.inputValue("#repPaid"), "많이"); assert.equal(sent(asked).length, 0);
  await page.fill("#repPaid", "6만5천원");
  await page.click("[data-rep=fixed]"); await page.getByText("알려 주셔서 고마워요").waitFor();
  if (process.env.SHOT) await page.locator(".rep").screenshot({ path: `${process.env.SHOT}-report.png` });
  assert.deepEqual(sent(asked), [{ diagnosis_id: DID, outcome: "fixed", fault_id: ids[1], paid: 65000 }]);
  assert.equal(asked.find((a) => a.path === "/rest/v1/repair_reports").auth, "Bearer user-token");
  await page.fill("#repPaid", "무료"); await page.click("[data-rep=fixed]"); await page.waitForFunction(() => document.getElementById("repPaid")?.value === "0");
  await page.click("[data-rep=replaced]"); await page.waitForTimeout(200);
  assert.deepEqual(sent(asked).slice(1).map((x) => [x.outcome, x.paid]), [["fixed", 0], ["replaced", null]]);
});
test("전에 적은 답을 다시 보여 주고, 보내지 못하면 그렇다고 알려요", async (t) => {
  const { page } = await open(t, "preview/diagnose/index.html", { store: SAVED, api: userApi(past({ repair_reports: { outcome: "fixed", fault_id: "other", paid: 50000 } }), { "/rest/v1/repair_reports": { status: 500, json: {} } }) });
  await page.click("[data-hist='0']"); await page.waitForSelector(".rep[open]");
  assert.equal(await page.inputValue("#repFault"), "other"); assert.equal(await page.inputValue("#repPaid"), "50000");
  await page.click("[data-rep=fixed]"); await page.getByText("보내지 못했어요").waitFor();
});
test("방금 한 진단이나 이 기기에만 있는 기록에는 묻지 않아요", async (t) => {
  const { page, asked } = await open(t, "preview/diagnose/index.html", { store: BASIC, api: userApi() });
  await diagnose(page, "kettle", "스위치가 안 눌려요");
  assert.equal(await page.locator(".rep").count(), 0);
  await page.goto(BASE + "preview/diagnose/index.html"); await page.click("[data-hist='0']"); await page.waitForSelector(".verdict");
  assert.equal(await page.locator(".rep").count(), 0);
  assert.ok(!asked.some((a) => /kettle/.test(JSON.stringify(a.body ?? "") + a.q)));
});
test("5명 이상 모인 낸 돈이 수리비가 되고, 못 읽거나 이상한 값이면 원래 값을 써요", async (t) => {
  const see = async (json, status) => { const { page } = await open(t, "preview/diagnose/index.html", { store: BASIC, api: userApi(past(), { "/rest/v1/rpc/repair_stats": { json, status } }) }); await page.waitForTimeout(150); await diagnose(page, "microwave", "안 데워져요"); return [await cells(page), await page.locator("#main").innerText()]; };
  const [plain] = await see({}, 503);
  const { page } = await open(t, "preview/diagnose/index.html"); const all = await page.evaluate(() => window.FX.FAULTS.filter((f) => f.itemId === "microwave" && f.diy !== "easy").map((f) => [f.id, f.repairMin, f.repairMax]));
  const stat = (lo, hi) => all.map(([fault_id, a, b]) => ({ item: "microwave", fault_id, people: 6, paid_min: Math.round((a + b) / 2 * lo / 1000) * 1000, paid_max: Math.round((a + b) / 2 * hi / 1000) * 1000 }));
  const [cell, text] = await see(stat(0.9, 1.1));
  assert.notEqual(cell, plain); assert.match(text, /고칠지도 사용자 6명이 실제로 낸 돈/);
  assert.equal((await see(stat(5, 9)))[0], plain);
  assert.equal((await see([{ item: "microwave" }, null].filter(Boolean)))[0], plain);
});

test("모아 둔 온라인 판매 가격이 예시 가격 자리에 나오고, 못 읽거나 이상하면 예시 가격을 써요", async (t) => {
  const see = async (json, status) => { const { page } = await open(t, "preview/diagnose/index.html", { store: BASIC, api: userApi(past(), { "/rest/v1/market_prices": { json, status } }) }); await page.waitForTimeout(150); await diagnose(page, "fan", "날개가 안 돌아요"); return [await cells(page), await page.locator("#main").textContent(), page]; };
  const m = { item: "fan", price_date: "2026-12-18", products: 1312, price_min: 48000, price_max: 133000 };
  const [cell, text, page] = await see([m]);
  assert.match(cell, /새로 사는 값 \(온라인 판매가\)/); assert.match(text, /국가데이터처[^·]*12월 18일, 상품 1,312개/); await shot(page, "price");
  for (const [json, status] of [[{}, 503], [[{ ...m, item: "jeans" }]], [[{ ...m, price_min: 1000, price_max: 2000 }]]]) assert.match((await see(json, status))[0], /예시 가격/);
});

// ── 관리 화면
const run = (id, source_id, status, min, o = {}) => ({ id, source_id, trigger: "cron", status, started_at: new Date(Date.parse(NOW) - min * 60000).toISOString(), finished_at: new Date(Date.parse(NOW) - min * 60000 + 2400).toISOString(), retries: 0, rejected: 0, inserted: 0, updated: 0, unchanged: 0, error_code: null, error_message: null, ...o });
const RUNS = [run(4, "page_samsung", "failed", 53, { error_code: "http", error_message: `HTTP 503 ${X}`, retries: 2 }), run(3, "page_lg", "success", 53, { updated: 1 }), run(2, "page_samsung", "success", 1500, { unchanged: 1 })];
const src = (id, name, o) => ({ id, name, enabled: true, every_hours: 24, last_success: RUNS[1].finished_at, last_run: RUNS.find((r) => r.source_id === id), day_new: 0, day_updated: 0, day_unchanged: 0, week_ok: 0, week_failed: 0, page: null, ...o });
const pg = (o) => ({ url: "https://www.lge.co.kr/support/rates-warranty-guide", amounts: 7, changed_at: null, to_review: false, ...o });
const DASH = { now: new Date(NOW).toISOString(), reports: { total: 12, paid: 9, known: 10, matched: 7 }, days: Array.from({ length: 7 }, (_, i) => ({ day: `2026-12-${23 + i}`, ok: i < 2 ? 0 : 2, failed: [0, 0, 1, 0, 3, 0, 1][i] })), sources: [
  src("page_lg", "LG전자 요금 안내", { week_ok: 7, page: pg({ changed_at: RUNS[1].finished_at, to_review: true }) }),
  src("page_samsung", "삼성전자서비스 요금 안내", { last_success: RUNS[2].finished_at, week_ok: 6, week_failed: 2, page: pg({ url: "https://www.samsungsvc.co.kr/info/fee?tab=service", amounts: 8 }) }),
  src("page_apple", "애플 수리비 표 (큐에이드)", { enabled: false, last_success: null, last_run: null })] };
const OK_DASH = { ...DASH, reports: { total: 0, paid: 0, known: 0, matched: 0 }, sources: [src("page_lg", "LG전자 요금 안내", { week_ok: 7, page: pg() }), src("page_samsung", "삼성", { last_run: RUNS[1], last_success: new Date(Date.parse(NOW) - 30 * 3600e3).toISOString() })] };
const TOKEN = { access_token: "admin-token", refresh_token: "r", expires_in: 3600 };
const adminApi = (o = {}) => (u) => ({ "/auth/v1/token": { json: TOKEN }, "/rest/v1/rpc/collect_dashboard": { json: DASH }, "/rest/v1/collect_runs": { json: RUNS }, ...o })[u.pathname] ?? null;
async function login(t, opt) {
  const o = await open(t, "preview/admin/index.html", { view: { width: 1200, height: 900 }, ...opt });
  await o.page.fill("#email", "admin@example.com"); await o.page.fill("#pw", "test-only"); await o.page.click("#go");
  return o;
}
test("관리 화면: 로그인하면 최근 수집·건수·성공률·오류가 보여요", async (t) => {
  const { page, asked } = await login(t, { api: adminApi() });
  await page.waitForSelector(".card");
  assert.deepEqual(asked[0].body.gotrue_meta_security, { captcha_token: "cap" });
  assert.ok(asked.slice(1).every((a) => a.auth === "Bearer admin-token"));
  const card = async (i) => (await page.locator(".card").nth(i).innerText()).replace(/\s+/g, " ");
  assert.match(await card(0), /요금이 바뀌었어요.*53분 전.*100%.*금액 7개.*값을 확인했어요/);
  assert.match(await card(1), /마지막 수집 실패.*75%.*바깥 사이트 오류: HTTP 503/); assert.match(await card(2), /꺼 둠.*아직 없음/);
  assert.match(await card(3), /받은 답 12건.*9건.*70%/);
  const { page: ok } = await login(t, { api: adminApi({ "/rest/v1/rpc/collect_dashboard": { json: OK_DASH } }) });
  await ok.waitForSelector(".card");
  assert.match((await ok.locator(".cards").first().innerText()).replace(/\s+/g, " "), /정상.*25시간 넘게 멈춤/);
  await shot(page, "admin", { fullPage: true });
  await page.click("[data-bad='1']"); assert.equal(await page.locator("tbody tr").count(), 1);
  assert.equal(await page.evaluate(() => window.__xss), undefined); assert.equal(await page.locator("img[src=x]").count(), 0);
  assert.equal(await page.evaluate(() => localStorage.getItem("fot-admin")), null);
  await page.click("#logout"); assert.ok(await page.locator("#login").isVisible()); assert.equal(await page.locator(".card").count(), 0);
});
test("관리 화면: 다시 확인, 거절 안내, 바뀐 요금 확인 표시", async (t) => {
  const { page, asked } = await login(t, { api: adminApi({ "/functions/v1/collect": { json: { results: [{ source: "page_lg", status: "success", inserted: 0, updated: 0, unchanged: 1 }] } }, "/rest/v1/rpc/collect_reviewed": { json: true } }) });
  await page.click("[data-again=page_lg]"); await page.getByText("바뀐 요금이 없어요.").waitFor();
  assert.deepEqual(asked.find((a) => a.path.endsWith("/collect")).body, { action: "recollect", source: "page_lg" });
  await page.click("[data-seen=page_lg]"); await page.waitForTimeout(200);
  assert.deepEqual(asked.find((a) => a.path.endsWith("/collect_reviewed")).body, { p_source: "page_lg" });
  const { page: p2 } = await login(t, { api: adminApi({ "/functions/v1/collect": { status: 409, json: { results: [{ source: "page_lg", status: "refused", reason: "too_soon" }] } } }) });
  await p2.click("[data-again=page_lg]"); await p2.getByText("2분 뒤에 다시 눌러 주세요.").waitFor();
});
test("관리 화면: 관리자가 아니거나 비밀번호가 틀리면 아무것도 보이지 않아요", async (t) => {
  for (const [over, text] of [[{ "/rest/v1/rpc/collect_dashboard": { status: 403, json: { message: "admin only" } } }, "이 계정은 관리자가 아니에요."], [{ "/auth/v1/token": { status: 400, json: { msg: "Invalid login credentials" } } }, "이메일이나 비밀번호가 맞지 않아요."]]) {
    const { page } = await login(t, { api: adminApi(over) });
    await page.getByText(text).waitFor(); assert.ok(await page.locator("#login").isVisible()); assert.equal(await page.locator(".card").count(), 0);
  }
});
test("관리 화면: 휴대폰 폭과 어두운 화면에서도 넘치지 않아요", async (t) => {
  const { page } = await login(t, { api: adminApi(), view: { width: 360, height: 780 }, dark: true });
  await page.waitForSelector(".card");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await shot(page, "admin-dark", { fullPage: true });
});
