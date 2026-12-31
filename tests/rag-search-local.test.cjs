// DB 없이 쓰는 로컬 JSON 벡터 검색 점검 (진짜 Gemini에는 보내지 않음). 실행: node --test tests/rag-search-local.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const { spawnSync } = require("node:child_process");
const KNOWLEDGE = {
  documents: [{ id: "A", title: "설명서", source: "코드", version: "1", access: "public" }, { id: "B", title: "운영", source: "문서", version: "1", access: "operator" }],
  chunks: ["A#물", "A#불", "A#바람", "A#흙", "B#물"].map((id) => ({ id, documentId: id[0], documentTitle: "설명서", heading: id, content: `${id} 본문`, tags: [], status: "confirmed", needsCheck: [], sources: [{ path: "a.ts" }] })),
};
// 가짜 임베딩: 글에 든 낱말이 그 자리의 값이 돼요. 물과 불은 조금 비슷하게 해요
const embed = (t) => { const v = Array(768).fill(0); if (t.includes("물")) v[0] = 1; if (t.includes("불")) { v[0] = 0.5; v[1] = 1; } if (t.includes("바람")) v[2] = 1; if (t.includes("흙")) v[3] = 1; if (!v.some(Boolean)) v[9] = 1; return v; };
async function setup(knowledge = KNOWLEDGE) {
  const core = await import("../rag/search/core.js"), { localStore } = await import("../rag/search/local.js");
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "rag-local-")), "index.json"), sent = [];
  const deps = {
    knowledge, rpc: localStore(file), env: () => "비밀키", sleep: async () => {}, log: () => {},
    fetch: async (_, o) => { const r = JSON.parse(o.body).requests; sent.push(...r); return { ok: true, status: 200, json: async () => ({ embeddings: r.map((x) => ({ values: embed(x.content.parts[0].text) })) }) }; },
  };
  return { core, deps, file, sent, run: (body) => core.run(body, deps), read: () => JSON.parse(fs.readFileSync(file, "utf8")), write: (x) => fs.writeFileSync(file, typeof x === "string" ? x : JSON.stringify(x)) };
}

test("로컬: 색인하면 모델 ID와 차원을 함께 적고, 가까운 순서로 문서 ID·출처·점수를 돌려줘요", async () => {
  const s = await setup();
  assert.deepEqual((await s.run({ action: "index" })).body, { model: "gemini-embedding-2", dimensions: 768, total: 5, embedded: 5, removed: 0 });
  assert.equal(s.read().model, "gemini-embedding-2"); assert.equal(s.read().dimensions, 768);
  assert.ok(!fs.readFileSync(s.file, "utf8").includes("비밀키"));
  const { status, body } = await s.run({ question: "물이 새요" });
  assert.equal(status, 200); assert.equal(body.results.length, 3);
  const [a, b] = body.results;
  assert.deepEqual([a.documentId, a.chunkId, a.source, a.score, a.sourceFiles], ["A", "A#물", "코드", 1, [{ path: "a.ts" }]]);
  assert.deepEqual([b.chunkId, b.score], ["A#불", 0.447]);
});
test("로컬: 운영자 문서는 요청할 때만 나와요", async () => {
  const s = await setup(); await s.run({ action: "index" });
  const ids = async (o) => (await s.run({ question: "물이 새요", topK: 20, ...o })).body.results.map((r) => r.chunkId);
  assert.ok(!(await ids()).includes("B#물")); assert.ok((await ids({ access: "operator" })).includes("B#물"));
});
test("로컬: 맞는 자료가 없으면 결과 없음, 색인 전이면 AI를 부르지 않고 알려요", async () => {
  const s = await setup();
  assert.equal((await s.run({ question: "물" })).body.error, "not_indexed"); assert.equal(s.sent.length, 0);
  await s.run({ action: "index" });
  const { body } = await s.run({ question: "점심" }); assert.deepEqual(body.results, []); assert.equal(body.reason, "no_match");
});
test("로컬: 바뀐 청크만 다시 임베딩하고 없어진 청크는 지워요", async () => {
  const s = await setup(); await s.run({ action: "index" }); s.sent.length = 0;
  s.deps.knowledge = { ...KNOWLEDGE, chunks: KNOWLEDGE.chunks.slice(1).map((c) => (c.id === "A#흙" ? { ...c, content: "새 흙" } : c)) };
  const { body } = await s.run({ action: "index" });
  assert.equal(body.embedded, 1); assert.equal(body.removed, 1); assert.equal(s.sent.length, 1); assert.equal(s.read().chunks.length, 4);
});
test("로컬: 모델 ID나 차원이 다르거나 파일이 깨졌으면 검색하지 않고, 다시 색인하면 나아요", async () => {
  const s = await setup();
  const broken = [(x) => ({ ...x, model: "other-model" }), (x) => ({ ...x, dimensions: 1536 }), (x) => { x.chunks[2].embedding.pop(); return x; }, () => "{깨진", () => "null"];
  for (const change of broken) {
    await s.run({ action: "index" }); s.write(change(s.read())); s.sent.length = 0;
    const { status, body } = await s.run({ question: "물" });
    assert.equal(status, 503); assert.equal(body.error, "index_mismatch"); assert.match(body.message, /다시 색인/); assert.equal(s.sent.length, 0);
  }
  await s.run({ action: "index" }); assert.equal((await s.run({ question: "물" })).status, 200);
});
test("명령: 키가 없거나 잘못 적으면 이유를 알리고 실패로 끝나요", () => {
  const cli = path.join(__dirname, "../rag/search/cli.mjs"), env = { ...process.env, GEMINI_API_KEY: "", RAG_INDEX_FILE: path.join(os.tmpdir(), "rag-none", "index.json") };
  const go = (...a) => spawnSync(process.execPath, [cli, ...a], { encoding: "utf8", env });
  for (const [args, re] of [[["index"], /GEMINI_API_KEY/], [["무료예요?"], /색인/], [[], /사용법/], [["무료예요?", "--top", "99"], /1~20/]]) {
    const r = go(...args); assert.equal(r.status, 1, args.join()); assert.match(r.stderr, re);
  }
});
