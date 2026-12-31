// RAG 검색 모듈의 규칙. 저장소는 DB(Supabase)와 로컬 JSON(local.js) 둘 다 돼요. 인터넷·저장소·키는 deps로 받아서 node로 시험해요 (tests/rag-search.test.cjs).
// 모델과 차원은 여기 한 곳에서만 정해요. 바꾸면 DB의 vector(768)도 함께 바꾸고 다시 색인해야 해요.
export const MODEL = "gemini-embedding-2", DIM = 768, TOP_K = 3;
export const MIN_SCORE = 0.68;  // 첫째 점수가 이보다 낮으면 "결과 없음". 실제 질문으로 정한 값이라 모델이나 자료를 크게 바꾸면 다시 재요 (README)
const MAX_QUESTION = 300, MAX_TOP_K = 20, BATCH = 50, ONE_MS = 20_000;

// 청크는 build-knowledge.mjs가 문서의 "## 제목"마다 나눠 둔 것을 써요. input이 임베딩할 글이에요 (모델이 권하는 문서 형식)
export const toRows = ({ chunks }) => chunks.map((c) => ({
  id: c.id, document_id: c.documentId, heading: c.heading, content: c.content, status: c.status, needs_check: c.needsCheck, sources: c.sources,
  input: `title: ${c.documentTitle} - ${c.heading} | text: ${c.tags.join(", ")}\n${c.content}`,
}));
export async function hash({ input }) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

const failed = (why) => Object.assign(new Error(why), { code: "embedding_failed" });
async function embedBatch(texts, { fetch, env, sleep }) {
  const key = env("GEMINI_API_KEY");
  if (!key) throw Object.assign(new Error("no key"), { code: "no_key" });
  let why;
  for (let i = 0; i < 2; i++) {
    if (i) await sleep(1500);
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:batchEmbedContents`, {
        method: "POST", signal: AbortSignal.timeout(ONE_MS), headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({ requests: texts.map((text) => ({ model: `models/${MODEL}`, content: { parts: [{ text }] }, output_dimensionality: DIM })) }),
      });
      if (r.ok) {
        const v = ((await r.json()).embeddings ?? []).map((e) => e.values);
        if (v.length !== texts.length || v.some((x) => x?.length !== DIM)) throw failed("wrong shape");
        return v.map((x) => JSON.stringify(x));
      }
      why = `HTTP ${r.status}`;
      if (r.status !== 429 && r.status < 500) break;
    } catch (e) { if (e.code) throw e; why = e?.name ?? "error"; }
  }
  throw failed(why);
}

export async function index(deps) {
  const rows = toRows(deps.knowledge), old = await deps.rpc("rag_hashes", { p_model: MODEL });
  for (const r of rows) r.hash = await hash(r);
  const changed = rows.filter((r) => old[r.id] !== r.hash);
  for (let i = 0; i < changed.length; i += BATCH) {
    const part = changed.slice(i, i + BATCH), v = await embedBatch(part.map((r) => r.input), deps);
    part.forEach((r, j) => (r.embedding = v[j]));
  }
  const done = await deps.rpc("rag_save", {
    p_model: MODEL, p_documents: deps.knowledge.documents.map(({ id, title, source, version, access }) => ({ id, title, source, version, access })),
    p_chunks: rows.map(({ input, ...r }) => ({ ...r, embedding: r.embedding ?? null })),
  });
  return { model: MODEL, dimensions: DIM, total: rows.length, embedded: changed.length, removed: done.removed };
}

// 질문(여러 개면 가장 높은 점수로 합침)과 가까운 청크를 점수순으로
export async function nearest(questions, access, limit, deps) {
  const vectors = await embedBatch(questions.map((q) => `task: search result | query: ${q}`), deps), best = new Map();
  const found = await Promise.all(vectors.map((v) => deps.rpc("rag_search", { p_model: MODEL, p_embedding: v, p_access: access, p_limit: limit })));
  for (const r of found.flat()) if (!(best.get(r.chunk_id)?.score >= r.score)) best.set(r.chunk_id, r);
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}
// 저장된 벡터가 지금 모델·차원으로 만든 것인지 먼저 봐요. 다르면 점수가 뜻이 없어서 멈춰요
async function verify({ rpc }) {
  const saved = await rpc("rag_index_info", {});
  if (!saved.length) throw Object.assign(new Error("empty index"), { code: "not_indexed" });
  const other = saved.find((x) => x.model !== MODEL || x.dimensions !== DIM);
  if (other) throw Object.assign(new Error(`saved ${other.model}/${other.dimensions}, code ${MODEL}/${DIM}`), { code: "index_mismatch" });
}
export async function search(question, access, deps, topK = TOP_K) {
  await verify(deps);
  const rows = await nearest([question], access, topK, deps);
  if (!rows.length) throw Object.assign(new Error("no rows"), { code: "not_indexed" });
  const results = (rows[0].score >= MIN_SCORE ? rows : []).map((r) => ({
    documentId: r.document_id, chunkId: r.chunk_id, title: r.document_title, heading: r.heading, score: Math.round(r.score * 1000) / 1000,
    source: r.source, sourceFiles: r.sources, status: r.status, needsCheck: r.needs_check, content: r.content,
  }));
  return { model: MODEL, dimensions: DIM, results, ...(results.length ? {} : { reason: "no_match", message: "자료에서 관련 내용을 찾지 못했어요.", bestScore: Math.round(rows[0].score * 1000) / 1000 }) };
}

// 부르는 방법: x-rag-secret(Vault 값) 또는 관리자 로그인. body는 {"action":"index"} 또는 {"question":"...", "access":"operator"(선택), "topK":5(선택)}
const no = (status, error, message) => ({ status, body: { error, ...(message ? { message } : {}) } });
export async function handle({ secret, bearer, body }, deps) {
  if (secret) { if (!(await deps.rpc("rag_secret_ok", { p_secret: secret }))) return no(401, "bad_secret"); }
  else if (!bearer) return no(401, "no_auth");
  else if (!(await deps.adminId(bearer))) return no(403, "not_admin");
  return run(body, deps);
}
// 권한을 확인한 뒤의 일. 내 컴퓨터에서는 cli.mjs가 바로 불러요
export async function run(body, deps) {
  const indexing = body?.action === "index", q = typeof body?.question === "string" ? body.question.trim() : "";
  if (!indexing && !q) return no(400, "empty_question", "질문을 적어 주세요.");
  if (q.length > MAX_QUESTION) return no(400, "too_long", `질문은 ${MAX_QUESTION}자까지 쓸 수 있어요.`);
  const topK = body.topK === undefined ? TOP_K : body.topK;
  if (!Number.isInteger(topK) || topK < 1 || topK > MAX_TOP_K) return no(400, "bad_top_k", `결과 개수는 1~${MAX_TOP_K} 사이의 정수로 적어 주세요.`);
  try {
    return { status: 200, body: indexing ? await index(deps) : await search(q, body.access === "operator" ? ["public", "operator"] : ["public"], deps, topK) };
  } catch (e) {
    const [status, message] = { no_key: [503, "환경변수에 GEMINI_API_KEY가 없어요."], not_indexed: [503, "자료를 아직 넣지 않았어요. 색인을 먼저 해 주세요."], index_mismatch: [503, "저장된 벡터의 모델이나 차원이 지금 코드와 달라요. 다시 색인해 주세요."], embedding_failed: [502, "AI 서버가 답하지 않았어요. 1분 뒤에 다시 해 주세요."] }[e.code] ?? [];
    if (!status) throw e;
    deps.log({ at: "rag_failed", code: e.code, why: e.message });  // 질문은 기록하지 않아요
    return no(status, e.code, message);
  }
}
