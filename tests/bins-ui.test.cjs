// 의류수거함 화면 점검: 가짜 카카오 지도로 시험판을 실제 브라우저에서 열어 봐요. 진짜 서버에는 보내지 않아요.
// 실행: npm i --no-save playwright && npx playwright install chromium && node --test tests/bins-ui.test.cjs
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, ".."), BASE = "https://hcb22.github.io/ai-productmanager/";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json" };
const STORE = { "fot-nick": "시험이", "fot-consent": { v: "v2", save: false }, "fot-ai": { v: "v5", on: false }, "fot-loc": { v: "v3", ok: true } };
const SEONGBUK = { latitude: 37.6069, longitude: 127.0491 }, SUSEONG = { latitude: 35.8562, longitude: 128.6305 };
// 가짜 카카오: 지도를 만든 횟수와 찾은 말을 남기고, 핀을 범위에 맞춰 놓아요
function fakeKakao() {
  window.__maps = 0; window.__searches = [];
  class LatLng { constructor(a, b) { this.a = a; this.b = b; } }
  class LatLngBounds { constructor() { this.p = []; } extend(x) { this.p.push(x); } }
  class Map { constructor(el, o) { window.__maps++; window.__opt = o; this.el = el; this.pins = []; el.style.position = "relative"; el.style.background = "#dfe6dc"; }
    setBounds(b) { const A = b.p.map((x) => x.a), B = b.p.map((x) => x.b), f = (v, l, n) => 40 + ((v - Math.min(...l)) / (Math.max(...l) - Math.min(...l) || 1)) * (n - 80);
      for (const [el, p] of this.pins) { el.style.position = "absolute"; el.style.left = `${f(p.b, B, this.el.clientWidth) - 17}px`; el.style.bottom = `${f(p.a, A, this.el.clientHeight) - 17}px`; } } }
  class CustomOverlay { constructor(o) { o.map.el.append(o.content); o.map.pins.push([o.content, o.position]); } }
  const Status = { OK: "OK", ZERO_RESULT: "Z" };
  class Places { keywordSearch(q, cb, o) { window.__searches.push({ q, pos: !!o.location }); /없는/.test(q) ? cb([], "Z") : cb([{ place_name: q, address_name: "서울 성북구", x: "127.0491", y: "37.6069" }], "OK"); } }
  window.kakao = { maps: { load: (f) => f(), LatLng, LatLngBounds, Map, CustomOverlay, services: { Status, SortBy: { DISTANCE: 1 }, Places } } };
}
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function toBins(t, { geo = SEONGBUK, store = {}, kakao = true, json, item = "shirt", hint = "구멍이 났어요·찢어졌어요", price = "5000" } = {}) {
  const ctx = await browser.newContext({ locale: "ko-KR", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, ...(geo ? { permissions: ["geolocation"], geolocation: geo } : {}) });
  t.after(() => ctx.close());
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(10000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (/Content Security Policy/.test(m.text())) errors.push(m.text()); });
  await page.addInitScript((s) => { for (const [k, v] of Object.entries(s)) if (v && localStorage.getItem(k) === null) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); }, { ...STORE, ...store });
  await ctx.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    if (json && u.pathname.endsWith("/bins.json")) return route.fulfill(json());
    if (u.href.startsWith(BASE)) { const f = path.join(ROOT, u.pathname.slice(new URL(BASE).pathname.length)); return route.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] || "application/octet-stream" }); }
    if (u.hostname === "dapi.kakao.com") return kakao ? route.fulfill({ contentType: MIME[".js"], body: `(${fakeKakao})()` }) : route.abort();
    return route.fulfill({ headers: { "access-control-allow-origin": "*" }, contentType: /css/.test(u.href) ? "text/css" : MIME[".js"], body: "" });
  });
  await page.goto(BASE + "preview/diagnose/index.html");
  await page.click("[data-go='s1']"); await page.click("[data-cat='clothing']"); await page.click(`[data-item='${item}']`);
  await page.click("#s1Next"); await page.click(".next[data-go='s3']"); await page.click(`[data-hint='${hint}']`);
  if (price) { await page.locator("details", { has: page.locator("#priceText") }).evaluate((d) => { d.open = true; }); await page.fill("#priceText", price); }  // 싸게 산 옷이면 바꾸기 결론
  await page.click("#run"); await page.waitForSelector(".verdict");
  t.after(() => assert.deepEqual(errors, []));
  return page;
}
const NEAR = "[data-near='의류수거함']";

test("옷을 바꾸라는 결과: 지도 핀 3개와 목록 3개가 나오고, 다시 그려도 지도는 하나", async (t) => {
  const page = await toBins(t);
  await page.click(NEAR);
  await page.waitForSelector("#binMap .pin.me");
  assert.equal(await page.locator("#binMap .pin:not(.me)").count(), 3);
  assert.equal(await page.locator(".places li").count(), 3);
  assert.match(await page.locator(".near").innerText(), /성북구 [\s\S]*\d+m[\s\S]*전국의류수거함표준데이터/);
  assert.match(await page.locator(".places a").first().getAttribute("href"), /^https:\/\/map\.kakao\.com\/link\/to\/[^,]+,37\.6\d*,127\.0\d*$/);
  assert.equal(await page.evaluate(() => window.__opt.draggable), false);
  assert.deepEqual(await page.evaluate(() => window.__searches), [], "카카오에 위치를 보내 찾지 않아요");
  if (process.env.SHOT) await page.locator(".near").screenshot({ path: process.env.SHOT });
  await page.click("[data-vote='👍']");
  assert.equal(await page.locator("#binMap .pin").count(), 4);
  assert.equal(await page.evaluate(() => window.__maps), 1);
});
test("수거함 지도 검색 링크가 '다른 방법 보기'와 겹치지 않아요", async (t) => {
  const page = await toBins(t);
  assert.equal(await page.locator("details", { hasText: "다른 방법 보기" }).locator("a", { hasText: "의류수거함" }).count(), 0);
  assert.equal(await page.locator("details", { hasText: "다른 방법 보기" }).locator("a", { hasText: "굿윌스토어" }).count(), 1);
});
test("고치라는 결과에는 수거함이 나오지 않아요", async (t) => {
  const page = await toBins(t, { item: "bag", hint: "끈·손잡이가 끊어졌어요", price: "" });
  assert.doesNotMatch(await page.locator(".verdict h1").innerText(), /바꾸기 전에/);
  assert.equal(await page.locator(NEAR).count(), 0);
});
test("자료가 없는 동네는 지도 검색으로 보내요", async (t) => {
  const page = await toBins(t, { geo: SUSEONG });
  await page.click(NEAR);
  await page.getByText("이 근처는 수거함 자료가 아직 없어요").waitFor();
  assert.equal(await page.locator(".near a[href*='map.kakao.com'], .near a[href*='map.naver.com']").count(), 2);
  assert.equal(await page.locator("#binMap").count(), 0);
});
test("위치를 허락하지 않으면 동네 이름으로 찾고, 거리는 적지 않아요", async (t) => {
  const page = await toBins(t, { geo: null, store: { "fot-loc": "" } });
  await page.click("[data-byname='의류수거함']");
  await page.fill("#dong", "성북구 상월곡동"); await page.click("[data-dong]");
  await page.waitForSelector("#binMap .pin");
  assert.equal(await page.locator("#binMap .pin").count(), 3);
  assert.equal(await page.locator(".pl-d").count(), 0);
  assert.deepEqual(await page.evaluate(() => window.__searches), [{ q: "성북구 상월곡동", pos: false }]);
});
test("예전 약관(v2)에 동의했어도 다시 여쭤봐요", async (t) => {
  const page = await toBins(t, { store: { "fot-loc": { v: "v2", ok: true } } });
  await page.click(NEAR);
  await page.waitForSelector("#locAsk");
  assert.match(await page.locator(".near .consent").innerText(), /의류수거함 찾기/);
  await page.click("[data-locyes]");
  await page.waitForSelector("#binMap .pin.me");
});
test("카카오 지도를 못 불러와도 목록은 나와요", async (t) => {
  const page = await toBins(t, { kakao: false });
  await page.click(NEAR);
  await page.waitForSelector(".places li");
  assert.equal(await page.locator(".places li").count(), 3);
  assert.equal(await page.locator("#binMap").isVisible(), false);
});
test("자료를 못 받으면 알리고 지도 검색으로 보내요", async (t) => {
  const page = await toBins(t, { json: () => ({ status: 503, body: "" }) });
  await page.click(NEAR);
  await page.getByText("지금은 찾을 수 없어요").waitFor();
  assert.equal(await page.locator(".near a").count(), 2);
});
test("자료에 든 공격 글자는 글자로만 보여요", async (t) => {
  const X = `"'><img src=x onerror="window.__xss=1">`;
  const page = await toBins(t, { json: () => ({ json: { date: X, areas: [], bins: [[37.607, 127.049, X, X]] } }) });
  await page.click(NEAR);
  await page.waitForSelector(".places li");
  assert.equal(await page.locator("#main img[src='x']").count(), 0);
  assert.equal(await page.evaluate(() => window.__xss), undefined);
});
