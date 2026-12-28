import { test } from "node:test";
import assert from "node:assert/strict";
import { FAULTS } from "../data/faults.ts";
import type { DiagnoseResult } from "./diagnose.ts";
import type { Place, searchPlaces } from "./kakao.ts";
import { handleCenters } from "./v1/centers.ts";
import { checkKey } from "./v1/common.ts";
import { handleDiagnose, MAX_DIAGNOSE_BYTES } from "./v1/diagnose.ts";
import { handleVerdict } from "./v1/verdict.ts";
import { decide } from "./verdict.ts";

const post = (body: unknown, type = "application/json") =>
  new Request("http://x/api", { method: "POST", headers: { "Content-Type": type }, body: typeof body === "string" ? body : JSON.stringify(body) });
// 시험에서는 응답 본문 모양을 하나하나 적지 않음
const bodyOf = (r: { body: unknown }) => r.body as any;

const yes = async () => true, no = async () => false; // 하루 횟수가 남음 / 다 씀

// ── 판정
const ok = { repairMax: 20000, newPriceMin: 30000, newPriceMax: 30000, age: "1to3", diy: "normal" };
test("판정: 앱의 decide()와 결론이 같음", async () => {
  for (const diy of ["easy", "normal", "pro"] as const) for (const age of ["lt1", "1to3", "3to5", "gt5"] as const) for (let r = 0; r <= 80; r++) {
    const v = { diy, age, repairMax: r * 1000, newPriceMin: 80000, newPriceMax: 120000 };
    assert.equal(bodyOf(await handleVerdict(post(v))).verdict, decide(v));
  }
});
test("판정: 기준값 바로 앞뒤", async () => {
  for (const [diy, age, repairMax, want] of [
    ["easy", "1to3", 20000, "diy"], ["easy", "1to3", 20001, "repair"], ["pro", "1to3", 40000, "repair"], ["pro", "1to3", 40001, "consider"],
    ["pro", "1to3", 59999, "consider"], ["pro", "1to3", 60000, "replace"], ["pro", "gt5", 29999, "repair"], ["pro", "gt5", 30000, "replace"],
  ] as const) assert.equal(bodyOf(await handleVerdict(post({ diy, age, repairMax, newPriceMin: 80000, newPriceMax: 120000 }))).verdict, want, `${diy} ${age} ${repairMax}`);
});
test("판정: 잘못된 입력은 400이고 보낸 값을 되돌려 주지 않음", async () => {
  for (const b of [{ ...ok, repairMax: -1 }, { ...ok, repairMax: 1.5 }, { ...ok, repairMax: "20000" }, { ...ok, newPriceMin: 999 }, { ...ok, newPriceMax: 100_000_001 },
    { ...ok, newPriceMin: 40000 }, { ...ok, age: "2" }, { ...ok, phone: "010-1234-5678" }, {}, [], null]) {
    const r = await handleVerdict(post(b));
    assert.deepEqual([r.status, bodyOf(r).code], [400, "INVALID_INPUT"]);
    assert.doesNotMatch(JSON.stringify(r.body), /010-1234|phone/);
  }
  assert.equal((await handleVerdict(post("{"))).status, 400);
  assert.equal((await handleVerdict(post("{}", "text/plain"))).status, 415);
  assert.equal((await handleVerdict(post(" ".repeat(2049)))).status, 413);
});

// ── 접근 키
test("접근 키: 정하지 않으면 닫혀 있고, 맞을 때만 통과", () => {
  const req = (k?: string) => new Request("http://x/", { headers: k ? { "X-API-Key": k } : {} });
  assert.equal(checkKey(req("a"), "")?.status, 503);
  assert.equal(checkKey(req(), "secret")?.status, 401);
  assert.equal(checkKey(req("secreT"), "secret")?.status, 401);
  assert.equal(checkKey(req("secret"), "secret"), null);
});

// ── 진단
const photo = { type: "image/jpeg", data: "/9j/4AAQ" };
const ai = (faultIds: string[], more: Partial<DiagnoseResult> = {}) => async (): Promise<DiagnoseResult> => ({
  candidates: faultIds.map((faultId) => ({ faultId, likelihood: "high", reason: "이유" })), unsure: faultIds.length === 0, route: "diy",
  observation: "본 것", productGuess: null, priceGuess: null, label: null, mode: "ai", ...more,
});
test("진단: 원인 후보만 주고 판정은 하지 않음", async () => {
  const r = await handleDiagnose(post({ itemId: "kettle", images: [photo] }), ai(["kettle-scale"]), yes, true), b = bodyOf(r);
  assert.equal(r.status, 200);
  assert.ok(!("verdict" in b) && !("route" in b));
  assert.deepEqual([b.candidates[0].faultId, b.candidates[0].diy, b.candidates[0].repairMax], ["kettle-scale", "easy", 3000]);
  assert.deepEqual(b.newPrice, { min: 20000, max: 60000, source: "table" });
});
test("진단 → 판정: 모든 고장의 진단 응답을 판정 API에 그대로 넣을 수 있음", async () => {
  for (const f of FAULTS) {
    const d = bodyOf(await handleDiagnose(post({ itemId: f.itemId, images: [photo] }), ai([f.id]), yes, true)), c = d.candidates[0];
    const r = await handleVerdict(post({ repairMax: c.repairMax, newPriceMin: d.newPrice.min, newPriceMax: d.newPrice.max, diy: c.diy, age: "1to3" }));
    assert.equal(r.status, 200, f.id);
  }
});
test("진단: 탄 냄새면 직접 고치기 쪽으로 보내지 않음", async () => {
  const b = bodyOf(await handleDiagnose(post({ itemId: "hairdryer", images: [photo], symptom: "탄 냄새가 나요" }), ai(["hairdryer-filter"]), yes, true));
  assert.equal(b.candidates[0].diy, "pro");
});
test("진단: 알아보지 못하면 후보와 가격이 없음", async () => {
  const b = bodyOf(await handleDiagnose(post({ itemId: "kettle", images: [photo] }), ai([]), yes, true));
  assert.deepEqual([b.unsure, b.candidates, b.newPrice], [true, [], null]);
});
test("진단: 증상 속 전화번호는 가려서 AI에 보냄", async () => {
  let sent = "";
  await handleDiagnose(post({ itemId: "kettle", images: [photo], symptom: "안 켜져요 010-1234-5678" }), async (x) => { sent = x.symptom; return ai([])(); }, yes, true);
  assert.equal(sent, "안 켜져요 [전화번호 가림]");
});
test("진단: 잘못된 입력, AI 없음, AI 실패", async () => {
  const run = ai(["kettle-scale"]);
  for (const b of [{ itemId: "kettle", images: [] }, { itemId: "kettle" }, { itemId: "other_appliance", images: [photo] }, { itemId: "kettle", images: Array(5).fill(photo) },
    { itemId: "kettle", images: [{ type: "image/png", data: photo.data }] }, { itemId: "kettle", images: [{ type: "image/gif", data: "R0lG" }] },
    { itemId: "kettle", images: [photo], symptom: "가".repeat(201) }, { itemId: "kettle", images: [photo], name: "홍길동" }])
    assert.equal((await handleDiagnose(post(b), run, yes, true)).status, 400);
  assert.equal((await handleDiagnose(post({ itemId: "kettle", images: [photo] }), run, yes, false)).status, 503);
  assert.equal((await handleDiagnose(post(" ".repeat(MAX_DIAGNOSE_BYTES + 1)), run, yes, true)).status, 413);
  const r = await handleDiagnose(post({ itemId: "kettle", images: [photo] }), async () => { throw new Error("gemini 429"); }, yes, true);
  assert.deepEqual([r.status, bodyOf(r).code], [502, "AI_FAILED"]);
  // 큰 사진도 읽을 수 있어야 함
  assert.equal((await handleDiagnose(post({ itemId: "kettle", images: [{ type: "image/jpeg", data: "/9j/" + "A".repeat(3_900_000) }] }), run, yes, true)).status, 200);
});

// ── 수리점 검색
const place: Place = { name: "수리점", address: "대구", phone: null, url: "http://place.map.kakao.com/1", distanceM: null };
const centers = async (q: string, search?: typeof searchPlaces, key = "k", take = yes) => {
  const calls: unknown[][] = [];
  const r = await handleCenters(new Request(`http://x/api?${q}`), search ?? (async (...a) => { calls.push(a); return [place]; }), take, key);
  return { r, calls, b: bodyOf(r) };
};
test("수리점: 동네 이름이나 좌표로 찾음", async () => {
  const a = await centers("itemId=microwave&region=" + encodeURIComponent("대명동"));
  assert.equal(a.r.status, 200);
  assert.deepEqual(a.calls[0], ["대명동 전자레인지 수리", "k", undefined]);
  assert.deepEqual(a.b.places, [place]);
  const c = await centers("itemId=microwave&brand=lg&lat=35.871435&lng=128.601445");
  assert.deepEqual(c.calls[0], ["LG전자 서비스센터", "k", { lat: 35.871, lng: 128.601 }]);
  assert.equal((await centers("itemId=padding&brand=lg&region=" + encodeURIComponent("대명동"))).calls[0][0], "대명동 옷 수선"); // 옷은 브랜드를 보지 않음
});
test("수리점: 잘못된 입력은 400", async () => {
  const r = encodeURIComponent("대명동");
  for (const q of ["", "itemId=microwave", `region=${r}`, "itemId=microwave&lat=35.8", "itemId=microwave&lat=&lng=", "itemId=microwave&lat=10&lng=128",
    `itemId=microwave&region=${r}&lat=35.8&lng=128.6`, `itemId=nope&region=${r}`, `itemId=microwave&brand=nope&region=${r}`, "itemId=microwave&region=01012345678", `itemId=microwave&region=${r}&phone=1`])
    assert.equal((await centers(q)).r.status, 400, q);
});
test("수리점: 키가 없거나 카카오가 실패하면 지도 링크를 함께 줌", async () => {
  const q = "itemId=microwave&region=" + encodeURIComponent("대명동");
  const a = await centers(q, undefined, ""), b = await centers(q, async () => { throw new Error("kakao 401"); });
  assert.deepEqual([a.r.status, b.r.status], [503, 502]);
  assert.match(a.b.mapUrl, /^https:\/\/map\.kakao\.com/); assert.match(b.b.mapUrl, /^https:\/\/map\.kakao\.com/);
});

// ── 하루 횟수
test("하루 횟수를 다 쓰면 429이고 Gemini·카카오를 부르지 않음", async () => {
  let ran = false;
  const d = await handleDiagnose(post({ itemId: "kettle", images: [photo] }), async () => { ran = true; return ai([])(); }, no, true);
  const c = await centers("itemId=kettle&region=" + encodeURIComponent("대명동"), undefined, "k", no);
  assert.deepEqual([d.status, bodyOf(d).code, ran, c.r.status, c.calls.length], [429, "RATE_LIMITED", false, 429, 0]);
});
test("입력이 틀리면 하루 횟수를 쓰지 않음", async () => {
  let taken = 0;
  const take = async () => { taken++; return true; };
  await handleDiagnose(post({ itemId: "kettle" }), ai([]), take, true);
  await centers("itemId=kettle", undefined, "k", take);
  assert.equal(taken, 0);
});
