// 전기 사용량 규칙 점검 (인터넷 없이). 실행: node --test tests/energy.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
global.window = {};
require("../preview/diagnose/energy.js");
const E = global.window.FXEnergy;
const logic = import("../supabase/functions/energy-info/logic.js");
// 공공데이터포털 명세서의 예시 값
const FRIDGE = { ENTE_TERM: "LG전자(주)", MODEL_TERM: "R-L274YT", OLDX_MODEL_TERM: "R-L274JT", MONTH_CONS_PWR: "55.68", CAPA: "264.8", GRADE: "3" };
const WASH = { ENTE_TERM: "LG전자(주)", MODEL_TERM: "TR16SK", STANDARD_CAPA: "16(kg)", CONS_PWR: "88.9(1회)(wh)", GRADE: "2" };
const ok = (item) => ({ response: { header: { resultCode: "00", resultMsg: "NORMAL_CODE" }, body: { items: { item }, totalCount: 1 } } });

test("제품 이름에서 품목을 골라요", () => {
  for (const [n, k] of [["냉장고", "fridge"], ["김치 냉장고", "kimchi"], ["드럼세탁기", "washer"], ["공기청정기", ""], ["식기세척기", ""], ["업소용 냉장고", ""], ["", ""]]) assert.equal(E.kindOf(n), k, n);
});
test("모델명만 골라내고 이름·전화번호·용량은 고르지 않아요", async () => {
  const { cleanModel } = await logic;
  assert.equal(E.modelIn("LG 디오스 r-l274yt 냉장고"), "R-L274YT");
  for (const t of ["010-1234-5678", "홍길동", "냉장고", "", "SAMSUNG", "850L"]) assert.equal(E.modelIn(t), "", t);
  for (const t of ["010-1234-5678", "홍길동123", "AB1", "TR16SK&q1=1", "A1".repeat(30), null, 5]) assert.equal(cleanModel(t), null, String(t));
  assert.equal(cleanModel(" tr16 sk "), "TR16SK");
});
test("명세서 예시 값을 읽어요", async () => {
  const { KINDS, parseList } = await logic;
  assert.deepEqual(parseList(ok([FRIDGE]), KINDS.fridge[0]), [{ type: "냉장고", model: "R-L274YT", company: "LG전자(주)", grade: 3, use: 55.68, unit: "kWh_month", size: 264.8, sizeUnit: "L" }]);
  const [w] = parseList(ok(WASH), KINDS.washer[0]);
  assert.deepEqual([w.use, w.size, w.grade], [88.9, 16, 2]);
  assert.deepEqual(parseList(ok([{ ...FRIDGE, MONTH_CONS_PWR: "NULL" }]), KINDS.fridge[0]), []);  // 값이 없으면 지어내지 않음
  assert.deepEqual(parseList({ response: { header: { resultCode: "00" }, body: { items: "" } } }, KINDS.fridge[0]), []);
  assert.throws(() => parseList({ response: { header: { resultCode: "30", resultMsg: "SERVICE KEY IS NOT REGISTERED" } } }, KINDS.fridge[0]), /30/);
  assert.throws(() => parseList({}, KINDS.fridge[0]));
});
test("키는 두 모양 모두 한 번만 바꿔 넣어요", async () => {
  const { listUrl } = await logic;
  for (const k of ["a+b/c==", "a%2Bb%2Fc%3D%3D"]) assert.equal(new URL(listUrl("EEP_20_LIST", k, "TR16SK")).searchParams.get("serviceKey"), "a+b/c==");
});
test("똑같은 모델이 먼저, 없으면 뒷글자를 떼고 찾되 같은 모델이라고 하지 않아요", async () => {
  const { findModel } = await logic, asked = [];
  const get = async (op, name) => { asked.push(`${op} ${name}`); return ok(op === "EEP_01_LIST" && name === "TR16SK" ? [WASH, { ...WASH, MODEL_TERM: "TR16SK2" }] : []); };
  let r = await findModel("washer", "TR16SK", get);
  assert.deepEqual([r.exact, r.items.length], [true, 1]);
  asked.length = 0; r = await findModel("washer", "TR16SK.AKOR", get);
  assert.deepEqual([r.exact, r.items[0].model, asked.length], [false, "TR16SK", 4]);
  assert.deepEqual(await findModel("washer", "ZZ99", get), { exact: false, items: [] });
});
test("같은 방식으로 잰 것끼리만 비교해요", () => {
  const f = (use, size = 800) => ({ type: "냉장고", unit: "kWh_month", use, size });
  assert.equal(E.compare(f(40), f(25)).text, "새 제품이 한 달에 약 15kWh, 1년이면 약 180kWh 덜 써요.");
  assert.match(E.compare(f(25), f(40)).text, /더 써요/);
  assert.match(E.compare(f(40), f(39.5)).text, /거의 같아요/);
  assert.match(E.compare(f(40, 300), f(25, 800)).size, /크기가 달라요/);
  assert.equal(E.compare({ type: "일반 세탁기", unit: "Wh_wash", use: 89 }, { type: "드럼 세탁기", unit: "Wh_wash", use: 420 }).ok, false);
});
