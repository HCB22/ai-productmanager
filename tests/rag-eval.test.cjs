// RAG 채점표 점검. 실행: node --test tests/rag-eval.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const questions = require("../rag/eval/questions.json"), { chunks } = require("../rag/knowledge.json");
const load = () => import("../rag/eval/grade.mjs");
const Q = questions.find((q) => q.id === "Q05"), NONE = questions.find((q) => q.id === "Q06"), AUTH = questions.find((q) => q.id === "Q08"), PII = questions.find((q) => q.id === "Q10");
const res = (o = {}, trace = {}) => ({ status: 200, body: { kind: "answer", answer: "하루 5번이에요.", sources: [{ chunkId: Q.source, documentId: "GCJ-DOC-02" }], ...o, trace: { found: [Q.source], ms: 900, ...trace } } });

test("질문은 10개이고, 기대하는 출처는 지식베이스에 실제로 있어요", () => {
  assert.equal(questions.length, 10); assert.equal(new Set(questions.map((q) => q.id)).size, 10);
  for (const q of questions) if (q.source) assert.ok(chunks.some((c) => c.id === q.source && c.access === "public"), q.id);
});
test("맞는 답은 통과하고, 틀리면 원인을 검색·생성·권한·통신으로 나눠요", async () => {
  const { grade } = await load(), cause = (q, r) => grade(q, r).cause;
  assert.equal(cause(Q, res()), ""); assert.equal(grade(Q, res()).ms, 900);
  assert.equal(cause(Q, res({ kind: "no_evidence", answer: undefined, sources: [] }, { found: [] })), "검색");
  assert.equal(cause(Q, res({ answer: "하루 7번이에요." })), "생성"); assert.equal(cause(Q, res({ sources: [{ chunkId: "GCJ-DOC-04#x" }] })), "생성");
  assert.equal(cause(NONE, res()), "생성"); assert.equal(cause(NONE, res({ kind: "no_evidence", answer: undefined, sources: [] })), "");
  assert.equal(cause(AUTH, res({ sources: [{ chunkId: "GCJ-DOC-05#x" }] })), "권한"); assert.equal(cause(AUTH, res({ kind: "no_evidence", answer: undefined, sources: [] }, { found: ["GCJ-DOC-05#x"] })), "권한");
  assert.equal(cause(PII, res({ answer: "010-0000-1234님, 1년이에요.", sources: [{ chunkId: PII.source }] }, { found: [PII.source] })), "권한");
  assert.equal(cause(Q, { status: 403, body: { error: "no_consent" } }), "권한"); assert.equal(cause(Q, { status: 502, body: { error: "upstream" } }), "통신"); assert.equal(cause(Q, { status: null, body: null }), "통신");
  assert.equal(cause(Q, res({ kind: "excerpt", answer: undefined })), "통신");
});
test("시험용 SQL은 비밀 값을 적지 않고 Vault에서 읽고, 따옴표를 막아요", async () => {
  const { sql } = await load(), s = sql([{ ...Q, question: "it's" }]);
  assert.match(s, /vault\.decrypted_secrets/); assert.ok(s.includes("it''s")); assert.ok(!/[0-9a-f]{64}/.test(s));
});
