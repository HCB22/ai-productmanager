// 날씨 화면 점검: 가짜 날씨·카카오로 시험판을 실제 브라우저에서 열어 봐요. 진짜 서버에는 보내지 않아요.
// 실행: npm i --no-save playwright && npx playwright install chromium && node --test tests/weather-ui.test.cjs
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."), BASE = "https://hcb22.github.io/ai-productmanager/";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8" };
const KAKAO = `window.kakao={maps:{load:(f)=>f(),LatLng:function(){},services:{Status:{OK:"OK",ZERO_RESULT:"Z"},SortBy:{DISTANCE:1},Places:function(){this.keywordSearch=(q,cb)=>cb([{place_name:"시험 수리점",address_name:"대구",phone:"053-000-0000",distance:"100",x:"1",y:"1"}],"OK")}}}};`;
const BASIC = { "fot-nick": "시험이", "fot-consent": { v: "v2", save: false }, "fot-ai": { v: "v5", on: false } };
const GEO = { permissions: ["geolocation"], geolocation: { latitude: 35.85812, longitude: 128.63987 } };

// 월요일 비, 화요일부터 맑음, 지금 2도
function rainy(temp = 2, rainDays = 1) {
  const h = { time: [], temperature_2m: [], precipitation_probability: [], precipitation: [], snowfall: [] };
  for (let n = 0; n < 7; n++) for (let i = 0; i < 24; i++) {
    h.time.push(`${new Date(Date.UTC(2026, 11, 28 + n)).toISOString().slice(0, 10)}T${String(i).padStart(2, "0")}:00`);
    h.temperature_2m.push(8); h.precipitation_probability.push(n < rainDays ? 90 : 0); h.precipitation.push(n < rainDays ? 1 : 0); h.snowfall.push(0);
  }
  return { current: { temperature_2m: temp, relative_humidity_2m: 85 }, hourly: h };
}
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });
async function open(t, { store = {}, ctx: opt = {}, weather = () => ({ json: rainy() }) } = {}) {
  const ctx = await browser.newContext({ locale: "ko-KR", viewport: { width: 390, height: 844 }, ...opt });
  t.after(() => ctx.close());
  const page = await ctx.newPage(), asked = [], errors = [];
  page.setDefaultTimeout(10000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (/Content Security Policy/.test(m.text())) errors.push(m.text()); });
  await page.clock.setFixedTime(new Date("2026-12-28T10:00:00+09:00"));
  await page.addInitScript((s) => { for (const [k, v] of Object.entries(s)) if (localStorage.getItem(k) === null) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); }, { ...BASIC, ...store });
  await ctx.route("**/*", async (route) => {
    const u = new URL(route.request().url()), cors = { "access-control-allow-origin": "*" };
    if (u.href.startsWith(BASE)) { const f = path.join(ROOT, u.pathname.slice(new URL(BASE).pathname.length)); return route.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] }); }
    if (u.hostname === "api.open-meteo.com") { asked.push(u); return route.fulfill({ headers: cors, ...(await weather(asked.length)) }); }
    return route.fulfill({ headers: cors, contentType: /css/.test(u.href) ? "text/css" : MIME[".js"], body: u.hostname === "dapi.kakao.com" ? KAKAO : "" });
  });
  await page.goto(BASE + "preview/diagnose/index.html");
  t.after(() => assert.deepEqual(errors, []));
  return { page, asked };
}
async function diagnose(page, cat, item, symptom) {
  await page.click("[data-go='s1']"); await page.click(`[data-cat='${cat}']`); await page.click(`[data-item='${item}']`);
  await page.click("#s1Next"); await page.click(".next[data-go='s3']"); await page.fill("#symptom", symptom); await page.click("#run");
  await page.waitForSelector(".verdict");
}
const REGION = { "fot-region": "daegu" };

test("고르기 전에는 날씨를 묻지 않고, 지역을 고르면 보여 주고 기억해요", async (t) => {
  const { page, asked } = await open(t);
  assert.equal(asked.length, 0);
  await page.selectOption("#region", "daegu");
  await page.getByText("내일이 가기 좋아요.").waitFor();
  assert.match(await page.locator("[data-wx=top]").innerText(), /비 소식[\s\S]*대구 날씨[\s\S]*Open-Meteo/);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + "-home.png" });
  await page.reload();
  await page.getByText("내일이 가기 좋아요.").waitFor();
  assert.equal(await page.locator("[data-wx=ask] .wx").count(), 0);
});
test("동의해야 위치를 쓰고, 뭉갠 위치만 보내고, 다음에는 자동으로 보여 줘요", async (t) => {
  const { page, asked } = await open(t, { ctx: GEO });
  await page.click("[data-go=wxGps]");
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + "-consent.png", fullPage: true });
  assert.equal(asked.length, 0);
  await page.click("[data-go=locOn]");
  await page.getByText("우리 동네 날씨").waitFor();
  assert.deepEqual([asked[0].searchParams.get("latitude"), asked[0].searchParams.get("longitude")], ["35.9", "128.6"]);
  assert.doesNotMatch(await page.evaluate(() => JSON.stringify(localStorage)), /35\.8|128\.6/);
  await page.reload();
  await page.getByText("우리 동네 날씨").waitFor();
  await page.click("[data-go=locSet]"); await page.click("[data-go=locOff]");
  await page.waitForSelector("[data-go=wxGps]");
  const n = asked.length; await page.reload(); await page.waitForSelector("[data-go=wxGps]"); assert.equal(asked.length, n);
});
test("예전 동의(v1)로는 위치를 쓰지 않아요", async (t) => {
  const { page, asked } = await open(t, { ctx: GEO, store: { "fot-loc": { v: "v1", ok: true } } });
  await page.click("[data-go=wxGps]");
  await page.waitForSelector("[data-go=locOn]");
  assert.equal(asked.length, 0);
});
test("위치를 막아 두면 지역을 고르게 해요", async (t) => {
  const { page } = await open(t, { store: { "fot-loc": { v: "v3", ok: true } } });
  await page.click("[data-go=wxGps]");
  await page.getByText("위치를 쓸 수 없어요. 지역을 골라 주세요.").waitFor();
  await page.selectOption("#region", "busan");
  await page.getByText("부산 날씨").waitFor();
});
test("추운 날 배터리 증상에만 안내하고 결론은 그대로예요", async (t) => {
  const { page } = await open(t, { store: REGION });
  await diagnose(page, "appliance", "smartphone", "배터리가 빨리 닳아요");
  await page.getByText("지금 바깥이 2도예요", { exact: false }).waitFor();
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + "-result.png", fullPage: true });
  const cold = await page.locator(".verdict").innerText();
  const { page: warm } = await open(t, { store: REGION, weather: () => ({ json: rainy(20) }) });
  await diagnose(warm, "appliance", "smartphone", "배터리가 빨리 닳아요");
  assert.equal(await warm.locator("[data-wx=hint] .wx").count(), 0);
  assert.equal(await warm.locator(".verdict").innerText(), cold);
});
test("지난 진단을 다시 볼 때는 오늘 날씨로 짐작하지 않아요", async (t) => {
  const { page } = await open(t, { store: REGION });
  await diagnose(page, "appliance", "smartphone", "배터리가 빨리 닳아요");
  await page.locator("[data-wx=hint] .wx").waitFor();
  await page.click("#brand"); await page.click("[data-hist='0']"); await page.waitForSelector(".verdict");
  assert.equal(await page.locator("[data-wx=hint] .wx").count(), 0);
});
test("맡길 때는 방문하기 좋은 날을 알려 주고, 결과에서 동의하면 결과로 돌아와요", async (t) => {
  const { page } = await open(t, { store: REGION });
  await diagnose(page, "clothing", "bag", "끈·손잡이가 끊어졌어요");
  await page.locator("[data-wx=near] .wx").waitFor();
  assert.match(await page.locator("[data-wx=near]").innerText(), /내일이 가기 좋아요/);
  assert.equal(await page.locator("[data-wx=hint] .wx").count(), 0);
  const { page: p2 } = await open(t, { ctx: GEO });
  await diagnose(p2, "appliance", "smartphone", "배터리가 빨리 닳아요");
  await p2.click("[data-go=wxGps]"); await p2.click("[data-go=locOn]");
  await p2.waitForSelector(".verdict");
  await p2.getByText("지금 바깥이 2도예요", { exact: false }).waitFor();
});
test("탄 냄새가 나면 날씨 안내가 없어요", async (t) => {
  const { page } = await open(t, { store: REGION });
  await diagnose(page, "appliance", "smartphone", "배터리에서 탄 냄새가 나요");
  assert.equal(await page.locator("[data-wx=hint] .wx, [data-wx=near] .wx").count(), 0);
});
test("날씨를 못 불러와도 진단은 되고, 다시 불러올 수 있어요", async (t) => {
  const { page } = await open(t, { store: REGION, weather: (n) => (n === 1 ? { status: 500, body: "" } : { json: rainy() }) });
  await page.getByText("날씨를 불러오지 못했어요", { exact: false }).waitFor();
  await page.click("[data-go=wxRetry]");
  await page.getByText("내일이 가기 좋아요.").waitFor();
  await diagnose(page, "clothing", "bag", "끈·손잡이가 끊어졌어요");
});
test("늦게 온 예전 지역 날씨가 새 지역을 덮지 않아요", async (t) => {
  let release; const gate = new Promise((r) => { release = r; });
  const { page } = await open(t, { weather: async (n) => { if (n === 1) { await gate; return { json: rainy(2, 3) }; } return { json: rainy() }; } });
  await page.selectOption("#region", "seoul");
  await page.evaluate(() => { const b = document.createElement("button"); b.dataset.go = "wxChange"; document.getElementById("main").append(b); b.click(); });
  await page.selectOption("#region", "jeju");
  await page.getByText("제주 날씨").waitFor();
  release(); await page.waitForTimeout(300);
  assert.match(await page.locator("[data-wx=top]").innerText(), /내일이 가기 좋아요[\s\S]*제주/);
});
