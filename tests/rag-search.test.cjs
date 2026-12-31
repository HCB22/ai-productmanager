// RAG 검색 모듈 점검 (진짜 Gemini·Supabase에는 보내지 않음). 실행: node --test tests/rag-search.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const knowledge = require("../rag/knowledge.json");
const load = () => import("../rag/search/core.js");
const VEC = Array.from({ length: 768 }, (_, i) => (i ? 0 : 1));
const HIT = (id, score) => ({ chunk_id: id, document_id: id.split("#")[0], document_title: "자주 묻는 질문", heading: "제목", content: "본문", source: "코드", sources: [{ path: "a.ts" }], status: "confirmed", needs_check: [], score });
// 가짜 Gemini: 받은 글 수만큼 벡터를 돌려줘요. replies로 실패를 흉내 내요
async function setup({ rows = [HIT("GCJ-DOC-02#fee", 0.9)], hashes = {}, key = "비밀키", replies = [], secretOk = true, admin = null, dim = 768, info = [{ model: "gemini-embedding-2", dimensions: 768, chunks: 113 }] } = {}) {
  const core = await load(), sent = [], calls = [], logs = [];
  const deps = {
    env: (n) => (n === "GEMINI_API_KEY" ? key : undefined), sleep: async () => {}, log: (x) => logs.push(x), adminId: async () => admin, knowledge,
    fetch: async (url, o) => {
      sent.push({ url, headers: o.headers, body: JSON.parse(o.body) });
      const r = replies.shift(); if (r instanceof Error) throw r; if (r) return { ok: false, status: r, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => ({ embeddings: JSON.parse(o.body).requests.map(() => ({ values: VEC.slice(0, dim) })) }) };
    },
    rpc: async (name, args) => { calls.push({ name, args }); return { rag_secret_ok: secretOk, rag_hashes: hashes, rag_search: rows, rag_index_info: info, rag_save: { saved: args?.p_chunks?.length, removed: 0 } }[name]; },
  };
  return { core, deps, sent, calls, logs, ask: (body, o = { secret: "s" }) => core.handle({ secret: "", bearer: "", ...o, body }, deps) };
}

test("청크: 지식베이스의 청크 하나가 임베딩할 글 하나가 돼요", async () => {
  const { toRows } = await load(), rows = toRows(knowledge);
  assert.equal(rows.length, knowledge.chunks.length);
  const fee = rows.find((r) => r.id === "GCJ-DOC-02#fee");
  assert.equal(fee.document_id, "GCJ-DOC-02");
  assert.match(fee.input, /^title: 고칠지도 자주 묻는 질문 - .+ \| text: /);
  assert.ok(rows.every((r) => r.input.length < 2000 && r.content));
});
test("임베딩: 문서와 질문 모두 같은 모델과 768차원으로 요청해요", async () => {
  const s = await setup();
  await s.ask({ action: "index" }); await s.ask({ question: "무료예요?" });
  const reqs = s.sent.flatMap((x) => x.body.requests);
  assert.equal(reqs.length, knowledge.chunks.length + 1);
  assert.ok(reqs.every((r) => r.model === "models/gemini-embedding-2" && r.output_dimensionality === 768));
  assert.equal(reqs.at(-1).content.parts[0].text, "task: search result | query: 무료예요?");
  assert.equal(s.calls.find((c) => c.name === "rag_search").args.p_model, "gemini-embedding-2");
  assert.equal(s.calls.find((c) => c.name === "rag_save").args.p_model, "gemini-embedding-2");
});
test("임베딩: 차원이 다른 벡터가 오면 저장하지 않고 멈춰요", async () => {
  const s = await setup({ dim: 256 });
  assert.equal((await s.ask({ action: "index" })).body.error, "embedding_failed");
  assert.ok(!s.calls.some((c) => c.name === "rag_save"));
});
test("색인: 바뀌지 않은 청크는 임베딩을 다시 만들지 않아요", async () => {
  const { toRows } = await load(), rows = toRows(knowledge), hashes = Object.fromEntries(await Promise.all(rows.map(async (r) => [r.id, await (await load()).hash(r)])));
  delete hashes["GCJ-DOC-02#fee"];
  const s = await setup({ hashes }), r = await s.ask({ action: "index" });
  assert.equal(s.sent.flatMap((x) => x.body.requests).length, 1);
  assert.equal(r.body.embedded, 1); assert.equal(r.body.total, rows.length);
  const save = s.calls.find((c) => c.name === "rag_save").args;
  assert.equal(save.p_chunks.filter((c) => c.embedding).length, 1);
  assert.equal(save.p_chunks.length, rows.length);
});
test("검색: 상위 3개에 문서 ID, 출처, 유사도 점수를 붙여 돌려줘요", async () => {
  const s = await setup({ rows: [HIT("GCJ-DOC-02#fee", 0.91234), HIT("GCJ-DOC-01#start", 0.85), HIT("GCJ-DOC-03#ai", 0.8)] });
  const { status, body } = await s.ask({ question: " 무료예요? " });
  assert.equal(status, 200); assert.equal(body.results.length, 3);
  assert.equal(s.calls.find((c) => c.name === "rag_search").args.p_limit, 3);
  const r = body.results[0];
  assert.equal(r.documentId, "GCJ-DOC-02"); assert.equal(r.chunkId, "GCJ-DOC-02#fee"); assert.equal(r.source, "코드"); assert.deepEqual(r.sourceFiles, [{ path: "a.ts" }]); assert.equal(r.score, 0.912);
});
test("첫째가 기준을 넘으면 나머지 점수가 낮아도 3개를 모두 돌려줘요", async () => {
  const s = await setup({ rows: [HIT("A#1", 0.7), HIT("A#2", 0.6), HIT("A#3", 0.5)] });
  assert.equal((await s.ask({ question: "무료예요?" })).body.results.length, 3);
});
test("결과 없음: 점수가 기준보다 낮으면 빈 목록과 안내를 돌려줘요", async () => {
  const s = await setup({ rows: [HIT("GCJ-DOC-02#fee", 0.66)] }), { status, body } = await s.ask({ question: "오늘 점심 뭐 먹지" });
  assert.equal(status, 200); assert.deepEqual(body.results, []); assert.equal(body.reason, "no_match"); assert.match(body.message, /찾지 못했어요/);
});
test("결과 없음: 자료를 아직 넣지 않았으면 따로 알려요", async () => {
  const { status, body } = await (await setup({ rows: [], info: [] })).ask({ question: "무료예요?" });
  assert.equal(status, 503); assert.equal(body.error, "not_indexed");
});
test("잘못된 질문은 AI를 부르지 않고 거절해요", async () => {
  for (const [q, error] of [[undefined, "empty_question"], ["  ", "empty_question"], [123, "empty_question"], ["가".repeat(301), "too_long"]]) {
    const s = await setup(), r = await s.ask({ question: q });
    assert.equal(r.status, 400); assert.equal(r.body.error, error); assert.equal(s.sent.length, 0);
  }
});
test("권한: 비밀 값이나 관리자 로그인이 없으면 거절하고, 운영자 문서는 요청할 때만 찾아요", async () => {
  for (const [o, who, status] of [[{}, {}, 401], [{ secretOk: false }, { secret: "x" }, 401], [{ admin: null }, { bearer: "t" }, 403]]) {
    const s = await setup(o); assert.equal((await s.ask({ question: "무료예요?" }, who)).status, status); assert.equal(s.sent.length, 0);
  }
  const s = await setup({ admin: "id" });
  await s.ask({ question: "무료예요?" }, { bearer: "t" }); await s.ask({ question: "무료예요?", access: "operator" }, { bearer: "t" });
  assert.deepEqual(s.calls.filter((c) => c.name === "rag_search").map((c) => c.args.p_access), [["public"], ["public", "operator"]]);
});
test("키: 환경변수에서만 읽고, 주소·기록·답에 남기지 않아요. 없으면 503", async () => {
  const s = await setup({ replies: [500, 500] }), r = await s.ask({ question: "비밀 질문" });
  assert.equal(r.status, 502); assert.equal(r.body.error, "embedding_failed");
  assert.equal(s.sent[0].headers["x-goog-api-key"], "비밀키"); assert.ok(!s.sent[0].url.includes("비밀키"));
  assert.ok(!/비밀/.test(JSON.stringify([r.body, s.logs])));
  const n = await (await setup({ key: "" })).ask({ question: "무료예요?" }); assert.equal(n.status, 503); assert.equal(n.body.error, "no_key");
});
test("Gemini가 잠깐 붐비면 한 번 더 물어요", async () => {
  const s = await setup({ replies: [429] }); assert.equal((await s.ask({ question: "무료예요?" })).status, 200); assert.equal(s.sent.length, 2);
  const late = await setup({ replies: [new Error("timeout")] }); assert.equal((await late.ask({ question: "무료예요?" })).status, 200);
});
test("개수: topK로 1~20개를 고르고, 안 적으면 3개예요", async () => {
  for (const [topK, limit] of [[undefined, 3], [1, 1], [20, 20]]) { const s = await setup(); await s.ask({ question: "무료예요?", topK }); assert.equal(s.calls.find((c) => c.name === "rag_search").args.p_limit, limit); }
  for (const topK of [0, 21, 1.5, "3", null]) { const s = await setup(), r = await s.ask({ question: "무료예요?", topK }); assert.equal(r.status, 400); assert.equal(r.body.error, "bad_top_k"); assert.equal(s.sent.length, 0); }
});
test("모델 ID나 차원이 저장된 벡터와 다르면 AI를 부르지 않고 멈춰요", async () => {
  const ok = { model: "gemini-embedding-2", dimensions: 768, chunks: 1 };
  for (const info of [[{ ...ok, model: "other" }], [{ ...ok, dimensions: 1536 }], [ok, { ...ok, model: "other" }]]) {
    const s = await setup({ info }), r = await s.ask({ question: "무료예요?" });
    assert.equal(r.status, 503); assert.equal(r.body.error, "index_mismatch"); assert.equal(s.sent.length, 0);
  }
});
