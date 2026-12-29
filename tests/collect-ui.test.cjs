// 모은 자료 그림(진단 화면)과 수집 관리 화면 점검: 가짜 서버로 실제 브라우저에서 열어 봐요. 진짜 Supabase에는 보내지 않아요.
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
const weather = (at) => ["seoul", "daegu"].flatMap((region_id) => Array.from({ length: 7 }, (_, i) => ({ region_id, day: new Date(Date.UTC(2026, 11, 29 + i)).toISOString().slice(0, 10), temp_max: 8 - i, rain_prob: region_id === "daegu" ? [2, 80, 100, 10, 0, 5, 30][i] : 77, kind: region_id === "daegu" && (i === 1 || i === 2) ? "rain" : "good", fetched_at: at })));
const table = (tables) => (u) => { const m = /^\/rest\/v1\/(\w+)$/.exec(u.pathname); return m && tables[m[1]] ? { json: tables[m[1]] } : null; };
async function diagnose(page, item, symptom) {
  await page.click("[data-go='s1']"); await page.click("[data-cat='appliance']"); await page.click(`[data-item='${item}']`);
  await page.click("#s1Next"); await page.click(".next[data-go='s3']"); await page.fill("#symptom", symptom); await page.click("#run");
  await page.waitForSelector(".verdict");
}

test("고른 지역의 7일 그림을 보여 주고, 어느 지역인지는 서버에 보내지 않아요", async (t) => {
  const { page, asked } = await open(t, "preview/diagnose/index.html", { store: { ...BASIC, "fot-region": "daegu" }, api: table({ collected_weather: weather("2026-12-29T04:07:00Z") }) });
  await page.waitForSelector(".cd-week");
  assert.equal(await page.locator(".cd-week li").count(), 7);
  assert.match((await page.locator(".cd-week").innerText()).replace(/\s+/g, " "), /^2% .*오늘 8° 80% .*수 7° 100%/);
  assert.ok(!asked.some((a) => /daegu/.test(String(a.q))));
  if (process.env.SHOT) await page.locator("[data-wx=top]").screenshot({ path: `${process.env.SHOT}-week.png` });
});
test("모은 날씨가 오래됐거나 못 읽어도 원래 날씨 안내는 그대로예요", async (t) => {
  for (const api of [table({ collected_weather: weather("2026-12-28T00:00:00Z") }), () => null]) {
    const { page } = await open(t, "preview/diagnose/index.html", { store: { ...BASIC, "fot-region": "daegu" }, api });
    await page.getByText("수리점에 다녀오기 좋아요.").waitFor();
    assert.equal(await page.locator(".cd-week").count(), 0);
  }
});
const mine = { kind: "fridge", model: "R-L274YT", company: "LG전자(주)", use_kwh: 55.68, size_l: 264.8, grade: 3 };
const energyApi = (count) => (u) => u.pathname !== "/rest/v1/collected_energy" ? null : { json: u.searchParams.get("model_key") ? [mine] : Array.from({ length: count }, (_, i) => ({ use_kwh: 20 + i })) };
test("모아 둔 모델이면 공단에 묻지 않고 바로 찾고, 비슷한 크기 제품과 견줘요", async (t) => {
  const { page, asked } = await open(t, "preview/diagnose/index.html", { store: BASIC, api: energyApi(60) });
  await diagnose(page, "fridge", "시원하지 않아요");
  await page.fill("[data-model=my]", "R-L274YT"); await page.click("[data-enfind=my]");
  await page.getByText("60개 가운데 36개가 이 제품보다 전기를 덜 써요.").waitFor();
  assert.ok(!asked.some((a) => a.path.includes("/functions/")));
  assert.equal(await page.locator(".cd-bin.me").count(), 1);
  const n = await page.locator(".cd-hist + .cd-axis + details td:nth-child(2)").allTextContents();
  assert.equal(n.reduce((a, x) => a + parseInt(x), 0), 60);
  if (process.env.SHOT) await page.locator(".energy").screenshot({ path: `${process.env.SHOT}-energy.png` });
});
test("비슷한 제품이 20개가 안 되면 견주지 않아요", async (t) => {
  const { page } = await open(t, "preview/diagnose/index.html", { store: BASIC, api: energyApi(19) });
  await diagnose(page, "fridge", "시원하지 않아요");
  await page.fill("[data-model=my]", "R-L274YT"); await page.click("[data-enfind=my]");
  await page.getByText("한 달에 55.7kWh").waitFor(); await page.waitForTimeout(200);
  assert.equal(await page.locator(".cd-hist").count(), 0);
});
test("리콜은 같은 종류 제품이 있을 때만, 글자는 그대로만 보여 줘요", async (t) => {
  const r = (o) => ({ item_id: "kettle", product_name: "전기포트", brand: "가나", model: "K-1", company: "(주)시험", published_on: "2026-01-02", defect: "과열", action: "환급", ...o });
  const api = table({ collected_recalls: [r({ defect: X, brand: X }), r({ item_id: "fan", product_name: "선풍기" })] });
  const { page, asked } = await open(t, "preview/diagnose/index.html", { store: BASIC, api });
  await diagnose(page, "kettle", "스위치가 안 눌려요");
  await page.getByText("리콜 제품인지 확인해 보세요").waitFor();
  assert.equal(await page.locator("[data-recall] .list li").count(), 1);
  assert.equal(await page.evaluate(() => window.__xss), undefined); assert.equal(await page.locator("img[src=x]").count(), 0);
  assert.ok(!asked.some((a) => /kettle/.test(String(a.q))));
  if (process.env.SHOT) await page.locator("[data-recall]").screenshot({ path: `${process.env.SHOT}-recall.png` });
  const { page: p2 } = await open(t, "preview/diagnose/index.html", { store: BASIC, api });
  await diagnose(p2, "microwave", "안 데워져요"); await p2.waitForTimeout(200);
  assert.equal(await p2.locator("[data-recall] section").count(), 0);
});

// ── 관리 화면
const run = (id, source_id, status, min, o = {}) => ({ id, source_id, trigger: "cron", status, started_at: new Date(Date.parse(NOW) - min * 60000).toISOString(), finished_at: new Date(Date.parse(NOW) - min * 60000 + 2400).toISOString(), retries: 0, rejected: 0, inserted: 0, updated: 0, unchanged: 0, error_code: null, error_message: null, ...o });
const RUNS = [run(4, "weather", "success", 53, { updated: 119 }), run(3, "energy_fridge", "failed", 53, { error_code: "http", error_message: `HTTP 503 ${X}`, retries: 2 }), run(2, "energy_kimchi", "success", 53, { inserted: 12, unchanged: 188 })];
const src = (id, name, o) => ({ id, name, enabled: true, last_success: RUNS[0].finished_at, last_run: RUNS.find((r) => r.source_id === id), day_new: 0, day_updated: 0, day_unchanged: 0, week_ok: 0, week_failed: 0, total: 0, ...o });
const DASH = { now: new Date(NOW).toISOString(), days: Array.from({ length: 7 }, (_, i) => ({ day: `2026-12-${23 + i}`, ok: i < 2 ? 0 : 60 + i * 2, failed: [0, 0, 3, 0, 12, 1, 4][i] })), sources: [
  src("energy_fridge", "냉장고 전기 사용량 (한국에너지공단)", { last_success: new Date(Date.parse(NOW) - 113 * 60000).toISOString(), day_new: 1400, day_unchanged: 2800, week_ok: 115, week_failed: 5, total: 2410 }),
  src("energy_kimchi", "김치냉장고 전기 사용량 (한국에너지공단)", { last_success: new Date(Date.parse(NOW) - 300 * 60000).toISOString(), week_ok: 1, week_failed: 2, total: 640 }),
  src("weather", "시·도 날씨 (Open-Meteo)", { day_updated: 2856, week_ok: 120, total: 187 }), src("recalls", "가전 리콜 (제품안전정보센터)", { enabled: false, last_success: null, last_run: null })] };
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
  assert.match(await card(0), /마지막 수집 실패 .*1시간 전.*새로 1,400.*95\.8%.*2,410건.*외부 API 오류: HTTP 503/);
  assert.match(await card(1), /2시간 넘게 멈춤.*33\.3%/); assert.match(await card(2), /정상.*53분 전.*100%/); assert.match(await card(3), /꺼 둠.*아직 없음/);
  await shot(page, "admin", { fullPage: true });
  await page.click("[data-bad='1']"); assert.equal(await page.locator("tbody tr").count(), 1);
  assert.equal(await page.evaluate(() => window.__xss), undefined); assert.equal(await page.locator("img[src=x]").count(), 0);
  assert.equal(await page.evaluate(() => localStorage.getItem("fot-admin")), null);
  await page.click("#logout"); assert.ok(await page.locator("#login").isVisible()); assert.equal(await page.locator(".card").count(), 0);
});
test("관리 화면: 다시 수집과 거절 안내", async (t) => {
  const { page, asked } = await login(t, { api: adminApi({ "/functions/v1/collect": { json: { results: [{ source: "weather", status: "success", inserted: 0, updated: 119, unchanged: 0 }] } } }) });
  await page.click("[data-again=weather]"); await page.getByText("수집했어요. 새로 0건, 바뀜 119건").waitFor();
  assert.deepEqual(asked.find((a) => a.path.endsWith("/collect")).body, { action: "recollect", source: "weather" });
  const { page: p2 } = await login(t, { api: adminApi({ "/functions/v1/collect": { status: 409, json: { results: [{ source: "weather", status: "refused", reason: "too_soon" }] } } }) });
  await p2.click("[data-again=weather]"); await p2.getByText("2분 뒤에 다시 눌러 주세요.").waitFor();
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
