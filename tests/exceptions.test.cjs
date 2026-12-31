// 예외 처리 점검: 시험판 진단 화면을 실제 브라우저로 열어 저장 실패·AI 실패·잘못된 입력 때의 동작을 봐요.
// 실행: npm i --no-save playwright && npx playwright install chromium && node --test tests/exceptions.test.cjs (Node 22.6 이상)
// 요청은 모두 이 저장소 파일과 가짜 서버로 대신 답해요. 진짜 Supabase·AI에는 보내지 않아요.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..");
const BASE = "https://hcb22.github.io/ai-productmanager/";
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8" };
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const session = { access: "a", refresh: "r", exp: 4102444800, uid: "00000000-0000-4000-8000-000000000000" };
const stored = (ai = false) => ({ "fot-nick": "시험이", "fot-consent": { v: "v2", save: true }, "fot-ai": { v: "v5", on: ai }, "fot-sb-session": session });
const AI_OK = { candidates: [{ faultId: "kettle-switch", likelihood: "high", reason: "시험" }], unsure: false, route: "service_center", observation: "시험 관찰", productGuess: null, label: null, model: "test" };

// 가짜 카카오 SDK: 무엇을 검색했는지(검색어, 위치를 보냈는지)를 window.__searches에 남겨요
const KAKAO = `window.__searches=[];window.kakao={maps:{load:(f)=>f(),LatLng:function(a,b){this.a=a;this.b=b},services:{Status:{OK:"OK",ZERO_RESULT:"Z"},SortBy:{DISTANCE:1},Places:function(){this.keywordSearch=(q,cb,o)=>{window.__searches.push({q,pos:o.location?[o.location.a,o.location.b]:null});cb([{place_name:"시험 수선집",address_name:"대구",phone:"",distance:"10",x:"1",y:"2"}],"OK")}}}}}`;

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

// server(경로, 요청) → { status, json } 또는 undefined(빈 목록)
async function open(t, server = () => {}, store = stored(), { ctxPhoto = "async()=>({ok:true})", ...ctxOpt } = {}) {
  const ctx = await browser.newContext({ locale: "ko-KR", ...ctxOpt });
  t.after(() => ctx.close());
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  const calls = [];
  await page.addInitScript((s) => { for (const [k, v] of Object.entries(s)) if (localStorage.getItem(k) === null) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); }, store);
  await ctx.route("**/*", async (route) => {
    const req = route.request(), u = new URL(req.url());
    if (u.href.startsWith(BASE)) {
      const f = path.join(ROOT, decodeURIComponent(u.pathname.slice(new URL(BASE).pathname.length)));
      if (f.endsWith("photo-check.js")) return route.fulfill({ contentType: MIME[".js"], body: `window.FXPhoto={preload:async()=>{},checkPhoto:${ctxPhoto}}` });
      return fs.existsSync(f) ? route.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] || "application/octet-stream" }) : route.fulfill({ status: 404, body: "" });
    }
    if (u.hostname.endsWith(".supabase.co")) {
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
      const call = { method: req.method(), path: u.pathname.split("/").pop(), body: req.postDataJSON(), auth: req.headers().authorization };
      calls.push(call);
      const r = (await server(call)) || {};
      return route.fulfill({ status: r.status || 200, headers: CORS, json: r.json === undefined ? [] : r.json }).catch(() => {});  // 화면이 끊은 요청
    }
    if (u.hostname === "dapi.kakao.com") return route.fulfill({ contentType: MIME[".js"], body: KAKAO });
    return route.fulfill({ status: 200, headers: CORS, body: "" });
  });
  await page.goto(BASE + "preview/diagnose/index.html");
  return { page, calls, count: (m, p) => calls.filter((c) => c.method === m && c.path === p).length };
}
async function toSymptom(page, { photo, brand, cat = "appliance", item = "kettle" } = {}) {
  await page.click("[data-go='s1']");
  await page.click(`[data-cat='${cat}']`);
  await page.click(`[data-item='${item}']`);
  if (brand) await page.click(`[data-brand='${brand}']`);
  await page.click("#s1Next");
  if (photo) { await page.setInputFiles("#file", { name: "a.png", mimeType: "image/png", buffer: PNG }); await page.waitForSelector(".preview img"); }
  await page.click(".next[data-go='s3']");
}
const POWER = "[data-hint='전원이 안 켜져요']";

test("1. 서버 저장에 실패한 진단도 지난 진단 목록에 보여요", async (t) => {
  const { page } = await open(t, (c) => (c.method === "POST" && c.path === "diagnoses" ? { status: 500, json: {} } : null));
  await toSymptom(page);
  await page.click(POWER);
  await page.click("#run");
  await page.locator("#saveNote").waitFor({ state: "visible" });
  await page.click("#brand");
  await page.waitForSelector(".hist-btn");
  await page.reload();
  await page.getByText("이 기기에만 있음", { exact: false }).first().waitFor();
  assert.equal(await page.locator(".hist-btn").count(), 1);
});

test("1. 저장은 됐는데 답을 못 받은 진단이 두 번 보이지 않아요", async (t) => {
  const rows = [];
  const { page } = await open(t, (c) => {
    if (c.path !== "diagnoses") return null;
    if (c.method === "GET") return { json: rows };
    rows.push({ ...c.body, created_at: new Date().toISOString(), feedback: null });
    return { status: 504, json: {} };
  });
  await toSymptom(page);
  await page.click(POWER);
  await page.click("#run");
  await page.locator("#saveNote").waitFor({ state: "visible" });
  await page.click("#brand");
  await page.waitForTimeout(500);
  assert.equal(await page.locator(".hist-btn").count(), 1);
  assert.doesNotMatch(await page.locator(".hist-list").innerText(), /이 기기에만/);
});

test("1. 저장에 성공하면 한 번만, 서버 기록으로 보여요", async (t) => {
  const rows = [];
  const { page } = await open(t, (c) => {
    if (c.path !== "diagnoses") return null;
    if (c.method === "GET") return { json: rows };
    rows.push({ ...c.body, created_at: new Date().toISOString(), feedback: null });
    return { status: 201, json: [c.body] };
  });
  await toSymptom(page);
  await page.click(POWER);
  await page.dblclick("#run");
  await page.waitForSelector(".compare");
  await page.waitForTimeout(500);
  await page.click("#brand");
  await page.waitForTimeout(300);
  assert.equal(rows.length, 1);
  assert.equal(await page.locator(".hist-btn").count(), 1);
  assert.doesNotMatch(await page.locator(".hist").innerText(), /이 기기에만 있음/);
});

test("2. AI를 기다리다 그만두고 다시 눌러도 요청은 한 번, 내용을 바꾸면 새로 보내요", async (t) => {
  let release;
  const wait = new Promise((r) => { release = r; });
  const { page, count } = await open(t, async (c) => { if (c.path === "ai-diagnose") { await wait; return { json: AI_OK }; } }, stored(true));
  await toSymptom(page, { photo: true });
  await page.click(POWER);
  await page.click("#run");
  await page.click("[data-go='stop']");
  await page.click("#run");
  await page.waitForTimeout(1800);
  assert.equal(count("POST", "ai-diagnose"), 1);
  await page.waitForSelector("[data-go='stop']");
  await page.click("[data-go='stop']");
  await page.fill("#symptom", "스위치가 안 눌려요");
  await page.click("#run");
  await page.waitForTimeout(1800);
  assert.equal(count("POST", "ai-diagnose"), 2);
  release();
  await page.waitForSelector(".compare");
  assert.match(await page.locator(".verdict").innerText(), /AI\(/);
});

test("2. AI가 실패한 뒤 다시 진단하면 새로 보내요", async (t) => {
  let n = 0;
  const { page } = await open(t, (c) => (c.path === "ai-diagnose" ? (n++ ? { json: AI_OK } : { status: 429, json: { error: "busy" } }) : null), stored(true));
  await toSymptom(page, { photo: true });
  await page.click(POWER);
  await page.click("#run");
  await page.waitForSelector(".compare");
  assert.match(await page.locator(".verdict").innerText(), /붐벼서/);
  await page.locator("[data-go='retry']").first().evaluate((b) => b.click());
  await page.click("#run");
  await page.waitForSelector(".compare");
  assert.match(await page.locator(".verdict").innerText(), /AI\(/);
  assert.equal(n, 2);
});

test("3. 증상은 200자까지만 받고, 꽉 차면 알려요", async (t) => {
  const { page, calls } = await open(t);
  await toSymptom(page);
  assert.equal(await page.locator("#symFull").isVisible(), false);
  await page.click("#symptom");
  await page.keyboard.insertText("전원이 안 켜져요 ".repeat(60));
  assert.equal((await page.inputValue("#symptom")).length, 200);
  assert.equal(await page.locator("#symCount").innerText(), "200 / 200자");
  assert.equal(await page.locator("#symFull").isVisible(), true);
  await page.click("#run");
  await page.waitForSelector(".compare");
  await page.waitForTimeout(300);
  const saved = calls.find((c) => c.method === "POST" && c.path === "diagnoses").body.symptom;
  assert.ok(saved.length <= 200 && saved.length > 190);
});

test("4. 띄어쓰기만 적으면 진단하기를 누를 수 없어요", async (t) => {
  const { page } = await open(t);
  await toSymptom(page);
  await page.fill("#symptom", "   \n ");
  assert.equal(await page.locator("#run").isDisabled(), true);
  assert.equal(await page.locator("#runHint").isVisible(), true);
  await page.fill("#symptom", " 전원이 안 켜져요 ");
  assert.equal(await page.locator("#run").isDisabled(), false);
});

test("6. 동영상이 너무 크거나 준비가 멈추면 알려 주고 다시 고를 수 있어요", async (t) => {
  const { page } = await open(t);
  await page.clock.install();
  await page.click("[data-go='s1']");
  await page.click("[data-cat='appliance']");
  await page.click("[data-item='kettle']");
  await page.click("#s1Next");
  const pick = (size) => page.evaluate((size) => {
    const f = new File(["x"], "a.mp4", { type: "video/mp4" });
    if (size) Object.defineProperty(f, "size", { value: size });
    const input = document.getElementById("videoFile");
    Object.defineProperty(input, "files", { value: [f] });
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, size);
  await pick(201 * 1024 * 1024);
  await page.getByText("동영상이 너무 커요").waitFor();
  assert.equal(await page.locator(".next[data-go='s3']").isDisabled(), false);
  // 불러오기 신호가 영영 오지 않는 동영상
  await page.evaluate(() => { const make = document.createElement.bind(document); document.createElement = (n) => { const e = make(n); if (n === "video") Object.defineProperty(e, "src", { set() {} }); return e; }; });
  await pick(0);
  await page.getByText("살펴보는 중이에요").waitFor();
  await page.clock.runFor(21000);
  await page.getByText("너무 오래 걸려서 멈췄어요").waitFor();
  assert.equal(await page.locator(".next[data-go='s3']").isDisabled(), false);
});

test("7. 틀린 전화번호 신고는 실제로 보내고, 실패하면 실패했다고 해요", async (t) => {
  let ok = false;
  const { page, calls } = await open(t, (c) => (c.path === "report_wrong_number" ? (ok ? { json: true } : { status: 500, json: {} }) : null));
  await toSymptom(page, { brand: "samsung" });
  await page.click(POWER);
  await page.fill("#symptom", "전원이 안 켜져요");
  await page.locator("details summary", { hasText: "직접 고치기" }).click();
  await page.fill("#priceText", "30만원");  // 비싼 제품이면 "고치기" 결론 → 서비스센터 번호가 나와요
  await page.click("#run");
  await page.waitForSelector(".compare");
  await page.locator("summary", { hasText: "다른 방법 보기" }).click();
  await page.click("[data-go='wrong']");
  await page.getByText("신고를 보내지 못했어요").waitFor();
  assert.doesNotMatch(await page.locator("#wrongBox").innerText(), /고마워요/);
  ok = true;
  await page.click("[data-go='wrong']");
  await page.getByText("알려 주셔서 고마워요").waitFor();
  const sent = calls.filter((c) => c.path === "report_wrong_number");
  assert.equal(sent.length, 2);
  assert.deepEqual(sent[1].body, { p_item: "kettle", p_value: "samsung" });
  assert.equal(sent[1].auth, undefined, "누가 보냈는지 알 수 있는 토큰이 함께 갔어요");
});

// ───── 사진 없이 설명만으로 AI 진단 ─────
test("8. 사진 없이 설명만 적어도 AI에 묻고, 설명을 보고 짐작했다고 알려요", async (t) => {
  const { page, calls } = await open(t, (c) => (c.path === "ai-diagnose" ? { json: { ...AI_OK, observation: "" } } : null), stored(true));
  await toSymptom(page);
  await page.fill("#symptom", "물을 부어도 불이 안 들어와요");
  await page.click("#run");
  await page.waitForSelector(".compare");
  const sent = calls.filter((c) => c.path === "ai-diagnose");
  assert.equal(sent.length, 1);
  assert.deepEqual([sent[0].body.symptom, sent[0].body.media], ["물을 부어도 불이 안 들어와요", []]);
  assert.match(await page.locator(".verdict").innerText(), /AI\(.*적어 주신 설명을 보고/);
  await page.click("#brand");
  await page.click(".hist-btn >> nth=0");
  assert.match(await page.locator(".verdict").innerText(), /적어 주신 설명을 보고/, "지난 진단에서도 같아야 해요");
});

test("8. 예전 동의(v3)로는 보내지 않고 다시 여쭤보고, 거절하면 예전 서버 동의도 철회해요", async (t) => {
  const { page, calls, count } = await open(t, (c) => (c.path === "ai-diagnose" ? { json: AI_OK } : null), { ...stored(), "fot-ai": { v: "v3", on: true } });
  await toSymptom(page);
  await page.click(POWER);
  await page.click("#run");
  await page.getByText("AI에게 진단을 맡길까요?").waitFor();
  assert.equal(count("POST", "ai-diagnose"), 0);
  await page.click("[data-go='aiNo']");
  await page.waitForSelector(".compare");
  assert.equal(count("POST", "ai-diagnose"), 0);
  assert.ok(calls.some((c) => c.method === "PATCH" && c.path === "consents" && c.body.withdrawn_at));
});

test("8. '잘 모르겠어요'만 고르면 AI에 묻지 않아요", async (t) => {
  const { page, count } = await open(t, () => null, stored(true));
  await toSymptom(page);
  await page.click("[data-hint='잘 모르겠어요']");
  await page.click("#run");
  await page.getByText("알아보지 못했어요").first().waitFor();
  assert.equal(count("POST", "ai-diagnose"), 0);
});

// ───── 12-23 피드백: 사진 인식, 서로 다른 결론, 교체 전 확인 ─────
const aiAnswer = (o) => {
  const rows = [];
  return (c) => {
    if (c.path === "ai-diagnose") return { json: { ...AI_OK, ...o } };
    if (c.path !== "diagnoses") return null;
    if (c.method === "GET") return { json: rows };
    rows.push({ ...c.body, created_at: new Date().toISOString(), feedback: null });
    return { status: 201, json: [c.body] };
  };
};
const texts = async (page) => ({ verdict: await page.locator(".verdict").innerText(), todo: await page.locator(".todo").innerText(), all: await page.locator("#main").innerText() });

test("10. 결론이 '직접 고쳐 보세요'면 AI가 수선집을 골라도 할 일이 같아요", async (t) => {
  const { page, calls } = await open(t, aiAnswer({ candidates: [{ faultId: "padding-tear", likelihood: "high", reason: "시험" }], route: "local_shop" }), stored(true));
  await toSymptom(page, { photo: true, cat: "clothing", item: "padding" });
  await page.click("[data-hint='구멍이 났어요·찢어졌어요']");
  await page.click("#run");
  await page.waitForSelector(".compare");
  const x = await texts(page);
  assert.match(x.verdict, /직접 고쳐 보세요/);
  assert.match(x.todo, /직접 고쳐 보세요/);
  assert.doesNotMatch(x.todo, /맡기세요/);
  await page.waitForTimeout(300);
  assert.equal(calls.find((c) => c.method === "POST" && c.path === "diagnoses").body.route, "diy", "저장도 화면과 같게");
  // 지난 진단으로 다시 열어도 같아요
  await page.click("#brand");
  await page.click(".hist-btn >> nth=0");
  assert.doesNotMatch(await page.locator(".todo").innerText(), /맡기세요/);
});

test("11. 바꾸기를 추천할 때 원인과 콘센트 확인이 버리는 방법보다 먼저 나와요", async (t) => {
  const { page } = await open(t);
  await toSymptom(page);
  await page.click(POWER);
  await page.click("#run");
  await page.waitForSelector(".compare");
  const { all, verdict } = await texts(page);
  const at = (s) => { const i = all.indexOf(s); assert.ok(i >= 0, s); return i; };
  assert.ok(at("짐작한 원인") < at("다른 콘센트에 바로 꽂아") && at("다른 콘센트에 바로 꽂아") < at("바꾸는 걸 추천해요") && at("바꾸는 걸 추천해요") < at("수거함"));
  assert.doesNotMatch(verdict, /바꾸는 걸 추천/);
});

test("11. 탄 냄새가 나면 콘센트에 다시 꽂아 보라고 하지 않고 직접 고치라고도 하지 않아요", async (t) => {
  const { page } = await open(t, aiAnswer({ candidates: [{ faultId: "hairdryer-filter", likelihood: "high", reason: "시험" }], route: "diy" }), stored(true));
  await toSymptom(page, { item: "hairdryer" });
  await page.fill("#symptom", "탄 냄새가 나고 꺼져요");
  await page.click("#run");
  await page.waitForSelector(".compare");
  const { all, verdict } = await texts(page);
  assert.match(verdict, /바로 끄고 쓰지 마세요/);
  assert.match(all, /코드를 뽑으세요/);
  assert.doesNotMatch(all, /다른 콘센트|직접 고쳐 보세요/);
});

test("12. AI를 켰으면 휴대폰 안 사진 확인이 늦거나 잘못 걸러도 AI 답이 바로 나와요", async (t) => {
  for (const ctxPhoto of ["()=>new Promise(()=>{})", "async()=>({ok:false})", "async()=>{throw new Error('load')}"]) {
    const { page, count } = await open(t, aiAnswer({}), stored(true), { ctxPhoto });
    await toSymptom(page, { photo: true });
    await page.click(POWER);
    await page.click("#run");
    await page.waitForSelector(".compare", { timeout: 5000 });
    assert.equal(count("POST", "ai-diagnose"), 1);
  }
});

test("12. AI가 답을 못 주고 물건 사진도 아니면 값을 지어내지 않고, 증상만으로 볼지 고를 수 있어요", async (t) => {
  const { page } = await open(t, (c) => (c.path === "ai-diagnose" ? { status: 429, json: { error: "busy" } } : null), stored(true), { ctxPhoto: "async()=>({ok:false})" });
  await toSymptom(page, { photo: true });
  await page.click(POWER);
  await page.click("#run");
  await page.getByText("사진을 다시 찍어 주세요").waitFor();
  assert.equal(await page.locator(".compare").count(), 0);
  await page.click("[data-go='basic']");
  await page.waitForSelector(".compare");
});

test("13. 가능성이 높은 원인으로 결론을 내요 (AI가 순서를 바꿔 보내도)", async (t) => {
  const { page } = await open(t, aiAnswer({ candidates: [{ faultId: "kettle-leak", likelihood: "low", reason: "" }, { faultId: "kettle-scale", likelihood: "high", reason: "" }], route: "diy" }), stored(true));
  await toSymptom(page);
  await page.fill("#symptom", "늦게 끓어요");
  await page.click("#run");
  await page.waitForSelector(".compare");
  assert.match((await texts(page)).verdict, /물때/);
});

// ───── AI 답변 고지 (AI 기본법) ─────
const NOTICE = "AI가 만든 답변이며 틀릴 수 있습니다";
test("14. AI가 답한 결과에는 고지 문구가 바로 보이고, 지난 진단에도 남아요", async (t) => {
  const { page } = await open(t, aiAnswer({}), stored(true));
  await toSymptom(page);
  await page.click(POWER);
  await page.click("#run");
  await page.waitForSelector(".compare");
  assert.equal(await page.locator(".verdict .ai-notice").isVisible(), true);
  assert.ok((await texts(page)).verdict.includes(NOTICE));
  await page.click("#brand");
  await page.click(".hist-btn >> nth=0");
  assert.ok((await page.locator(".verdict").innerText()).includes(NOTICE));
});

test("14. AI가 원인을 못 찾았다고 답해도 고지 문구가 보여요", async (t) => {
  const { page } = await open(t, aiAnswer({ candidates: [], unsure: true }), stored(true));
  await toSymptom(page);
  await page.click(POWER);
  await page.click("#run");
  await page.locator(".verdict .ai-notice").waitFor();
});

test("14. AI를 쓰기 전 동의 화면에 고지하고, AI 없이 본 결과에는 붙이지 않아요", async (t) => {
  const { page } = await open(t, () => null, { ...stored(), "fot-ai": "" });
  await toSymptom(page);
  await page.click(POWER);
  await page.click("#run");
  await page.getByText(NOTICE).waitFor();
  await page.click("[data-go='aiNo']");
  await page.waitForSelector(".compare");
  assert.ok(!(await page.locator("#main").textContent()).includes(NOTICE));
});

// ───── 위치 이용 동의 ─────
const GEO = { permissions: ["geolocation"], geolocation: { latitude: 35.858, longitude: 128.63 } };
async function toNear(page) {
  await page.addInitScript(() => { window.__geo = 0; const g = Geolocation.prototype.getCurrentPosition; Geolocation.prototype.getCurrentPosition = function (...a) { window.__geo++; return g.apply(this, a); }; });
  await page.reload();
  await page.click("[data-go='s1']");
  await page.click("[data-cat='clothing']");
  await page.click("[data-item='bag']");
  await page.click("#s1Next");
  await page.click(".next[data-go='s3']");
  await page.click("[data-hint='끈·손잡이가 끊어졌어요']");
  await page.click("#run");
  await page.click("[data-near]");
}
const geoCalls = (page) => page.evaluate(() => window.__geo);

test("9. 동의하기 전에는 위치를 쓰지 않고, 동의하면 찾고, 다음에는 다시 묻지 않아요", async (t) => {
  const { page } = await open(t, () => {}, stored(), GEO);
  await toNear(page);
  await page.waitForSelector("#locAsk");
  assert.equal(await geoCalls(page), 0);
  await page.click("[data-locyes]");
  await page.waitForSelector(".places");
  assert.equal(await geoCalls(page), 1);
  assert.deepEqual((await page.evaluate(() => window.__searches))[0].pos, [35.858, 128.63]);
  await toNear(page);
  await page.waitForSelector(".places");
  assert.equal(await page.locator("#locAsk").count(), 0);
  // 처음 화면에서 끄면 다시 여쭤봐요
  await page.click("#brand");
  await page.click("[data-go='locSet']");
  await page.click("[data-go='locOff']");
  await toNear(page);
  await page.waitForSelector("#locAsk");
  assert.equal(await geoCalls(page), 0);
});

test("9. 동의하지 않으면 위치 없이 동네 이름으로 찾아요", async (t) => {
  const { page } = await open(t, () => {}, stored(), GEO);
  await toNear(page);
  await page.locator(".near .consent [data-byname]").click();
  await page.fill("#dong", "대구 범어동");
  await page.click("[data-dong]");
  await page.waitForSelector(".places");
  assert.equal(await geoCalls(page), 0);
  const [s] = await page.evaluate(() => window.__searches);
  assert.equal(s.pos, null);
  assert.match(s.q, /^대구 범어동 /);
});

// ───── 서버 함수(ai-diagnose): 가짜 Deno로 실행 ─────
let serve;
const env = { SUPABASE_URL: "https://db.test", GEMINI_API_KEY: "g", GEMINI_MODELS: "m1", SUPABASE_SERVICE_ROLE_KEY: "old" };
async function callFunction(gemini, extra = {}) {
  const realFetch = globalThis.fetch, log = [];
  const e = { ...env, ...extra };
  globalThis.Deno = { env: { get: (k) => e[k] }, serve: (f) => { serve = f; } };
  if (!serve) await import(path.join(ROOT, "supabase/functions/ai-diagnose/index.ts"));
  globalThis.fetch = async (url, opt) => {
    log.push({ url: String(url), headers: opt.headers, body: opt.body });
    if (String(url).endsWith("/ai_quota_take")) return Response.json(extra.quota ?? "ok");
    if (String(url).endsWith("/ai_quota_refund")) { if (extra.refundFails) throw new Error("down"); return Response.json(true); }
    return gemini(String(url));
  };
  const jwt = `h.${Buffer.from(JSON.stringify({ sub: session.uid, name: "한글?>" })).toString("base64url")}.s`;
  try {
    const r = await serve(new Request("https://f.test", { method: "POST", headers: { authorization: `Bearer ${jwt}`, apikey: "pub" }, body: JSON.stringify(extra.input ?? { itemId: "kettle", symptom: "", media: [{ data: "AAAA", type: "image/png", label: "사진" }] }) }));
    return { status: r.status, json: await r.json(), refunds: log.filter((x) => x.url.endsWith("/ai_quota_refund")), quota: log.filter((x) => x.url.endsWith("/ai_quota_take")).length, sent: log.find((x) => x.url.includes(":generateContent"))?.body };
  } finally { globalThis.fetch = realFetch; }
}
const answer = (o) => () => Response.json({ candidates: [{ content: { parts: [{ text: typeof o === "string" ? o : JSON.stringify(o) }] } }] });

test("5. AI가 답을 못 주면 횟수를 돌려주고, 답을 주면 돌려주지 않아요", async () => {
  const busy = await callFunction(() => Response.json({ error: { message: "busy" } }, { status: 429 }));
  assert.deepEqual([busy.status, busy.json.error, busy.refunds.length], [429, "busy", 1]);
  assert.equal(JSON.parse(busy.refunds[0].body).p_user, session.uid);
  assert.equal(busy.refunds[0].headers.apikey, "old");
  const bad = await callFunction(answer("모르겠어요"), { SUPABASE_SECRET_KEYS: '{"default":"new"}' });
  assert.deepEqual([bad.json.error, bad.refunds.length, bad.refunds[0].headers.apikey, bad.refunds[0].headers.Authorization], ["bad_answer", 1, "new", undefined]);
  const good = await callFunction(answer(AI_OK));
  assert.deepEqual([good.status, good.refunds.length], [200, 0]);
  const limit = await callFunction(answer(AI_OK), { quota: "user_limit" });
  assert.deepEqual([limit.status, limit.refunds.length], [429, 0]);
  const down = await callFunction(() => Response.json({}, { status: 503 }), { refundFails: true });
  assert.deepEqual([down.status, down.json.error], [502, "upstream"], "돌려주기가 실패해도 원래 답은 가야 해요");
});

test("8. 서버는 설명만 와도 답하고, 본 적 없는 사진 이야기는 버려요", async () => {
  const text = await callFunction(answer({ ...AI_OK, productGuess: "지어낸 제품", label: { maker: "지어낸 회사", tel: null, kcNumber: null } }), { input: { itemId: "kettle", symptom: "불이 안 들어와요 010-1234-5678" } });
  assert.deepEqual([text.status, text.json.candidates[0].faultId, text.json.observation, text.json.productGuess, text.json.label], [200, "kettle-switch", "", null, null]);
  assert.match(text.sent, /사진: 없음/);
  assert.doesNotMatch(text.sent, /1234-5678|inline_data/);
  for (const input of [{ itemId: "kettle", symptom: "  " }, { itemId: "kettle", symptom: "불이 안 들어와요", media: [{ data: "AAAA", type: "text/html" }] }]) {
    const bad = await callFunction(answer(AI_OK), { input });
    assert.deepEqual([bad.status, bad.json.error, bad.quota], [400, "bad_request", 0]);
  }
});

test("13. 첫 AI 모델이 막히거나 엉뚱한 답을 하면 다음 모델에 묻고, 가능성이 높은 원인을 먼저 줘요", async () => {
  const good = { ...AI_OK, candidates: [{ faultId: "kettle-leak", likelihood: "low", reason: "" }, { faultId: "kettle-switch", likelihood: "high", reason: "" }] };
  for (const first of [() => Response.json({ error: { message: "quota" } }, { status: 429 }), answer("모르겠어요")]) {
    const r = await callFunction((url) => (url.includes("/m1:") ? first() : answer(good)()), { GEMINI_MODELS: "m1,m2" });
    assert.deepEqual([r.status, r.json.model, r.json.candidates[0].faultId, r.refunds.length], [200, "google/m2", "kettle-switch", 0]);
  }
});

// ───────── 12-28: 가격 바로잡기, 세탁기·냉장고, 남은 AI 횟수, 멀쩡한 물건 제목 ─────────
const SCREEN = "[data-hint='화면이 깨졌어요']";
const verdictText = (page) => page.locator(".verdict").innerText();
test("11. 기종을 모르면 어떤 기종 기준인지와 기종 묶음별 값을 보여 주고, 결과에서 기종을 고르면 그 기종 값으로 바뀌어요", async (t) => {
  const { page } = await open(t);
  await toSymptom(page, { item: "smartphone" }); await page.click(SCREEN); await page.click("#run"); await page.waitForSelector(".compare");
  const none = await verdictText(page);
  assert.match(none, /고치는 값 \(갤럭시 S 기준\):\s*19\.8만원 ~ 39\.7만원/); assert.match(none, /아이폰 15 이후/); assert.match(none, /48\.8만원 ~ 75\.1만원/); assert.match(none, /갤럭시 A/);
  await page.selectOption("#modelPick", { label: "아이폰 15" });
  const picked = await verdictText(page);
  assert.match(picked, /고치는 값 \(아이폰 15 기준\):\s*51\.6만원(?! ~)/); assert.equal(await page.locator(".verdict .cost-groups").count(), 0); assert.match(picked, /큐에이드/);
  await page.click("#brand"); await page.click(".hist-btn"); await page.waitForSelector(".compare");
  assert.match(await verdictText(page), /51\.6만원/);  // 지난 진단에서도 고른 기종 값
  await page.selectOption("#modelPick", ""); assert.match(await verdictText(page), /갤럭시 S 기준/);
});
test("11. 제품 이름에 모델명을 적으면 그 기종 값이 나오고, 표에 없는 기종은 비슷한 기종 범위라고 알려요", async (t) => {
  const run = async (name, brand) => {
    const { page } = await open(t);
    await page.click("[data-go='s1']"); await page.click("[data-cat='appliance']"); await page.click("[data-item='smartphone']"); if (brand) await page.click(`[data-brand='${brand}']`);
    await page.fill("#productName", name);
    const note = await page.locator("#modelNote").innerText();
    await page.click("#s1Next"); await page.click(".next[data-go='s3']"); await page.click(SCREEN); await page.click("#run"); await page.waitForSelector(".compare");
    return [note, await verdictText(page)];
  };
  const [n1, v1] = await run("SM-S921N"); assert.match(n1, /갤럭시 S24/); assert.match(v1, /20만원 ~ 26\.3만원/); assert.match(v1, /반납하면 20만원/);
  const [n2, v2] = await run("갤럭시 A54"); assert.match(n2, /아직 없어요/); assert.match(v2, /갤럭시 A 기준/);
  const [, v3] = await run("15 프로", "apple"); assert.match(v3, /60\.5만원/);
});
test("11. AI가 사진에서 알아본 기종은 짐작이라고 밝혀요", async (t) => {
  const { page } = await open(t, (c) => (c.path === "ai-diagnose" ? { json: { ...AI_OK, candidates: [{ faultId: "phone-screen", likelihood: "high", reason: "시험" }], productGuess: "삼성 갤럭시 S24" } } : null), stored(true));
  await toSymptom(page, { item: "smartphone", photo: true }); await page.click(SCREEN); await page.click("#run"); await page.waitForSelector(".compare");
  const v = await verdictText(page);
  assert.match(v, /갤럭시 S24 기준/); assert.match(v, /AI가 사진에서 짐작한 기종/);
  await page.selectOption("#modelPick", ""); assert.match(await verdictText(page), /갤럭시 S 기준/);
});
test("11. 기종 고르기는 휴대폰·이어폰에서만 보여요", async (t) => {
  const { page } = await open(t);
  await page.click("[data-go='s1']"); await page.click("[data-cat='appliance']"); await page.click("[data-item='kettle']");
  assert.equal(await page.locator("#modelPick").count(), 0);
  await page.click("[data-item='earbuds']"); assert.equal(await page.locator("#modelPick").count(), 1);
  await page.click("[data-brand='lg']"); assert.equal(await page.locator("#modelPick").count(), 0);
});
// AI가 안 될 때: 어떤 이유든 고른 물건의 고장별 수리비가 나와요
const costTable = (page) => page.locator(".costs").innerText();
test("15. 고장을 알아보지 못해도 이 물건의 고장별 수리비를 보여 주고, 진단 결과가 아니라고 밝혀요", async (t) => {
  const { page } = await open(t, (c) => (c.path === "ai-diagnose" ? { json: { ...AI_OK, candidates: [], unsure: true } } : null), stored(true));
  await toSymptom(page, { photo: true }); await page.click("#run"); await page.waitForSelector(".costs");
  const c = await costTable(page);
  assert.match(c, /전기포트 고장별 고치는 값/); assert.match(c, /전원 스위치 고장/); assert.match(c, /3만원 ~ 5만원/); assert.match(c, /진단 결과가 아니에요/);
  assert.doesNotMatch(await page.locator("main").innerText(), /알려 드리지 않아요/);
});
test("15. 인터넷이 끊겨도, '잘 모르겠어요'만 골라도 수리비가 나오고, 기종을 고를 수 있어요", async (t) => {
  const off = await open(t);
  await toSymptom(off.page, { item: "smartphone" }); await off.page.click(SCREEN);
  await off.page.context().setOffline(true); await off.page.click("#run"); await off.page.waitForSelector(".costs");
  assert.match(await costTable(off.page), /화면\(액정\) 깨짐/);
  await off.page.selectOption("#modelPick", { label: "아이폰 13" });
  assert.match(await costTable(off.page), /51만원/); assert.match(await costTable(off.page), /14\.1만원/);
  const un = await open(t);
  await toSymptom(un.page); await un.page.click("[data-hint='잘 모르겠어요']"); await un.page.click("#run"); await un.page.waitForSelector(".costs");
});
test("15. AI 횟수를 다 써서 기본 방식으로 본 결과에도 수리비가 나와요", async (t) => {
  const { page } = await open(t, (c) => (c.path === "ai-diagnose" ? { status: 429, json: { error: "user_limit" } } : null), stored(true));
  await toSymptom(page); await page.click(POWER); await page.click("#run"); await page.waitForSelector(".compare");
  const v = await page.locator("main").innerText(); assert.match(v, /오늘 AI 분석을 다 쓰셨어요/); assert.match(v, /고치는 값:\s*3만원 ~ 5만원/);
});
test("15. 직접 해 볼 고장은 직접 하는 값과 맡길 때 값을 나눠서 보여 줘요", async (t) => {
  const { page } = await open(t);
  await toSymptom(page, { item: "smartphone" }); await page.click("[data-hint='충전이 안 돼요']"); await page.click("#run"); await page.waitForSelector(".compare");
  const v = await verdictText(page);
  assert.match(v, /직접 고치는 값/); assert.match(v, /맡겨서 충전 단자를 바꾸면/); assert.match(v, /5만원 ~ 9만원/); assert.doesNotMatch(v, /0원 ~ 9만원/);
});
test("11. 애플은 휴대폰·이어폰에서만 보이고, 다른 물건으로 바꾸면 풀려요", async (t) => {
  const { page } = await open(t);
  await page.click("[data-go='s1']"); await page.click("[data-cat='appliance']"); await page.click("[data-item='smartphone']"); await page.click("[data-brand='apple']");
  await page.click("[data-item='kettle']");
  assert.equal(await page.locator("[data-brand='apple']").count(), 0);
  assert.equal(await page.locator("[data-brand='other']").getAttribute("aria-pressed"), "true");
});
test("11. 가족에게 보내는 글에도 예시 가격이라고 적혀요", async (t) => {
  const { page } = await open(t, undefined, stored(), { permissions: ["clipboard-read", "clipboard-write"] });
  await page.evaluate(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); });
  await toSymptom(page); await page.click(POWER); await page.click("#run"); await page.waitForSelector(".compare");
  await page.click("[data-go='share']"); await page.getByText("복사했어요").waitFor();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /새로 사는 값 \(예시 가격\)/);
});
test("12. 세탁기·냉장고를 바로 고르고, 참고 범위와 할 일, 전기 사용량을 보여 줘요", async (t) => {
  const { page, count } = await open(t);
  await toSymptom(page, { item: "washer", brand: "lg" });
  await page.click("[data-hint='물이 안 빠져요']"); await page.click("#run"); await page.waitForSelector(".verdict");
  const v = await page.locator(".verdict").innerText();
  assert.match(v, /세탁기 진단 결과/); assert.match(v, /배수 필터/); assert.match(v, /4만원 ~ 15만원/); assert.match(v, /참고 범위, 공식 가격 아님/); assert.match(v, /출장비/); assert.doesNotMatch(v, /청소해 보세요|이득이에요|바꾸는 걸 추천해요/);
  await page.getByRole("heading", { name: "세탁기 전기 사용량 (참고)" }).waitFor();
  assert.equal(count("POST", "diagnoses"), 0);
  await page.click("#brand"); assert.match(await page.locator(".hist-btn").innerText(), /세탁기/);
});
test("12. 회사를 고르면 그 회사 출장비를 알려 줘요", async (t) => {
  const { page } = await open(t);
  await toSymptom(page, { item: "washer", brand: "skmagic" });
  await page.fill("#symptom", "물이 안 빠져요"); await page.click("#run");
  const v = page.locator(".verdict"); await v.getByText("SK매직 출장비는 2.8만원", { exact: false }).waitFor();
  assert.doesNotMatch(await v.innerText(), /삼성·LG 공식 출장비/);
});
test("13. 결과 맨 위에서 직접 고칠지 서비스센터(AS)에 맡길지 한 가지만 분명하게 추천해요", async (t) => {
  const run = async (o, symptom) => {
    const { page } = await open(t); await toSymptom(page, o);
    await page.fill("#symptom", symptom); await page.click("#run"); await page.waitForSelector(".verdict");
    return page;
  };
  const self = await run({ item: "washer", brand: "lg" }, "물이 안 빠져요");
  assert.match(await self.locator(".verdict .rec[data-who=self]").innerText(), /직접 고치는 걸 추천해요/);
  const pro = await run({ item: "washer", brand: "samsung" }, "통이 안 돌아가고 윙 소리만 나요");
  assert.match(await pro.locator(".verdict .rec[data-who=pro]").innerText(), /서비스센터\(AS\)에 맡기는 걸 추천해요/);
  const danger = await run({ item: "washer", brand: "lg" }, "탄 냄새가 나고 물이 안 빠져요");
  assert.equal(await danger.locator(".rec[data-who=self]").count(), 0, "위험하면 직접 고치라고 하지 않음");
  assert.equal(await danger.locator(".rec[data-who=pro]").count(), 1);
  const phone = await run({ item: "smartphone" }, "액정이 깨졌어요");
  assert.match(await phone.locator(".verdict .rec[data-who=pro]").innerText(), /서비스센터\(AS\)에 맡기는 걸 추천해요/);
});
test("12. LG 세탁기에서 직접 고칠 수 있는 고장이면 공식몰 부품값을 한 줄로 보여 주고, 삼성이거나 위험한 증상이면 보여 주지 않아요", async (t) => {
  const run = async (brand, symptom) => {
    const { page } = await open(t); await toSymptom(page, { item: "washer", brand });
    await page.fill("#symptom", symptom); await page.click("#run"); await page.waitForSelector(".verdict");
    return page.locator(".verdict");
  };
  const lg = await run("lg", "물이 안 빠져요"); assert.match(await lg.innerText(), /배수펌프 거름망 5,400원부터/);
  assert.equal(await lg.locator(".part a").getAttribute("href"), "https://www.lge.co.kr/care-accessories/front-load-washer/383EER2001A");
  assert.match(await (await run(undefined, "물이 안 빠져요")).innerText(), /LG 드럼 세탁기라면/);
  assert.equal(await (await run("samsung", "물이 안 빠져요")).locator(".part").count(), 0);
  assert.equal(await (await run("lg", "탄 냄새가 나고 물이 안 빠져요")).locator(".part").count(), 0);
});
test("12. 냉장고는 김치냉장고로 바꿔 전기 사용량을 찾을 수 있어요", async (t) => {
  const { page, calls } = await open(t, (c) => (c.path === "energy-info" ? { json: { exact: false, items: [] } } : null));
  await toSymptom(page, { item: "fridge" });
  await page.click("[data-hint='소리가 커요']"); await page.click("#run"); await page.waitForSelector(".energy");
  await page.click("[data-enkind='kimchi']"); await page.fill("[data-model=my]", "DOH222DF1"); await page.click("[data-enfind=my]");
  await page.getByText("찾지 못했어요").waitFor();
  assert.deepEqual(calls.filter((c) => c.path === "energy-info").map((c) => c.body), [{ kind: "kimchi", model: "DOH222DF1" }]);
});
const leftText = (page) => page.locator("[data-aileft]");
test("13. 진단하기 전에 남은 AI 횟수를 보여 주고, 쓰고 나면 다시 물어봐요", async (t) => {
  let left = 3;
  const { page } = await open(t, (c) => (c.path === "ai_quota_left" ? { json: left } : c.path === "ai-diagnose" ? (left--, { json: AI_OK }) : null), stored(true));
  await toSymptom(page); await leftText(page).getByText("오늘 3번 더 쓸 수 있어요").waitFor();
  await page.fill("#symptom", "전원이 안 켜져요"); await page.click("#run"); await page.waitForSelector(".compare");
  await page.locator("summary", { hasText: "자세히 보기" }).click(); await page.click("[data-go='retry']");
  await leftText(page).getByText("오늘 2번 더 쓸 수 있어요").waitFor();
});
test("13. 다 썼거나 횟수를 모를 때도 틀린 숫자를 보여 주지 않아요", async (t) => {
  const zero = await open(t, (c) => (c.path === "ai_quota_left" ? { json: 0 } : null), stored(true));
  await toSymptom(zero.page); await leftText(zero.page).getByText("오늘은 AI 진단을 더 쓸 수 없어요").waitFor();
  const bad = await open(t, (c) => (c.path === "ai_quota_left" ? { status: 404, json: {} } : null), stored(true));
  await toSymptom(bad.page); await bad.page.waitForTimeout(300);
  assert.equal(await leftText(bad.page).innerText(), "AI 진단은 하루 5번까지 쓸 수 있어요.");
  const off = await open(t, undefined, stored(false));
  await toSymptom(off.page); assert.equal(await leftText(off.page).count(), 0); assert.equal(off.count("POST", "ai_quota_left"), 0);
});
test("14. 물건은 보이는데 고장이 안 보이면 그렇게 말하고, 못 알아본 경우와 구분해요", async (t) => {
  const title = async (unsureWhy) => {
    const { page } = await open(t, (c) => (c.path === "ai-diagnose" ? { json: { ...AI_OK, candidates: [], unsure: true, unsureWhy } } : null), stored(true));
    await toSymptom(page, { photo: true }); await page.click("#run"); await page.waitForSelector(".verdict h1");
    return page.locator(".verdict h1").innerText();
  };
  assert.equal(await title("looks_ok"), "사진에서는 고장이 안 보여요");
  assert.equal(await title(null), "어디가 고장 났는지 알아보지 못했어요");
});
test("14. 서버는 사진이 있을 때만 '멀쩡해 보임'을 전해요", async () => {
  const fine = { ...AI_OK, candidates: [], unsure: true, unsureWhy: "looks_ok" };
  const photo = await callFunction(answer(fine)), text = await callFunction(answer(fine), { input: { itemId: "washer", symptom: "이상해요" } });
  assert.deepEqual([photo.json.unsure, photo.json.unsureWhy], [true, "looks_ok"]);
  assert.deepEqual([text.status, text.json.unsureWhy], [200, null]);  // 세탁기도 서버가 받아요
});
