// RAG 검색 DB 점검: 임시 PostgreSQL + pgvector로 저장·검색·권한을 실제로 확인해요. 진짜 Supabase에는 닿지 않아요.
// 실행: node --test tests/rag-search-db.test.cjs  (PostgreSQL 15 이상과 pgvector 필요, 없으면 건너뜀)
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const { execFileSync } = require("node:child_process");
const base = "/usr/lib/postgresql", ver = fs.existsSync(base) ? fs.readdirSync(base).filter((v) => +v >= 15 && fs.existsSync(`/usr/share/postgresql/${v}/extension/vector.control`)).sort((a, b) => b - a)[0] : null;
const skip = ver ? false : "PostgreSQL이나 pgvector가 없어요";
const BIN = `${base}/${ver}/bin/`, root = process.getuid?.() === 0;
let dir;
const run = (cmd, args, input) => execFileSync(root ? "runuser" : cmd, root ? ["-u", "postgres", "--", cmd, ...args] : args, { input, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], cwd: "/" });
const sql = (q) => run(`${BIN}psql`, ["-h", dir, "-U", "postgres", "-qAtX", "-v", "ON_ERROR_STOP=1"], q).trim();
const fails = (q, re) => assert.throws(() => sql(q), (e) => re.test(e.stderr), q);
const J = (q) => JSON.parse(sql(q).split("\n").pop());
const lit = (o) => `'${JSON.stringify(o).replace(/'/g, "''")}'::jsonb`;

before(() => {
  if (skip) return;
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "rag-db-"));
  if (root) execFileSync("chown", ["postgres", dir]);
  run(`${BIN}initdb`, ["-D", `${dir}/d`, "-U", "postgres", "-A", "trust", "-E", "UTF8", "--locale=C.UTF-8"]);
  run(`${BIN}pg_ctl`, ["-D", `${dir}/d`, "-w", "-l", `${dir}/log`, "-o", `-k ${dir} -c listen_addresses=''`, "start"]);
  sql(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create schema extensions; create schema vault; create schema net; grant usage on schema public, extensions to anon, authenticated, service_role;
    create table vault.secrets (name text unique, secret text);
    create view vault.decrypted_secrets as select name, secret as decrypted_secret from vault.secrets;
    create function vault.create_secret(s text, n text, d text default '') returns void language sql as $$ insert into vault.secrets values (n, s) $$;
    create table auth.users (id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth to authenticated; create table public.consents (user_id uuid, purpose text, version text, withdrawn_at timestamptz);
    create table net.sent (url text, body jsonb, headers jsonb);
    create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds int) returns bigint language sql as $$ insert into net.sent values (url, body, headers); select 7::bigint $$;`);
  for (const f of ["20261231_rag_search.sql", "20261231_rag_assistant.sql", "20261231_rag_index_info.sql"]) sql(fs.readFileSync(path.join(__dirname, "../supabase/migrations", f), "utf8"));
});
after(() => { if (dir) { try { run(`${BIN}pg_ctl`, ["-D", `${dir}/d`, "-m", "immediate", "stop"]); } catch {} fs.rmSync(dir, { recursive: true, force: true }); } });

const M = "gemini-embedding-2";
const vec = (...on) => { const v = Array(768).fill(0); on.forEach(([i, x]) => (v[i] = x)); return JSON.stringify(v); };
const DOCS = [{ id: "A", title: "설명서", source: "코드", version: "1.0.0", access: "public" }, { id: "B", title: "운영", source: "문서", version: "1.0.0", access: "operator" }];
const chunk = (id, embedding, hash = "h1") => ({ id, document_id: id.split("#")[0], heading: id, content: `${id} 본문`, status: "confirmed", needs_check: [], sources: [{ path: "x" }], hash, embedding });
const save = (docs, chunks, m = M) => J(`select public.rag_save('${m}', ${lit(docs)}, ${lit(chunks)})`);
const search = (v, access = "{public}", n = 3, m = M) => J(`select coalesce(jsonb_agg(r), '[]') from public.rag_search('${m}', '${v}', '${access}', ${n}) r`);
const ALL = [chunk("A#1", vec([0, 1])), chunk("A#2", vec([0, 1], [1, 1])), chunk("A#3", vec([1, 1])), chunk("A#4", vec([2, 1])), chunk("B#1", vec([0, 1]))];

test("가까운 순서로 정해진 개수만, 문서 ID·출처·점수와 함께 찾아요", { skip }, () => {
  assert.deepEqual(save(DOCS, ALL), { saved: 5, removed: 0 });
  const r = search(vec([0, 1]));
  assert.deepEqual(r.map((x) => x.chunk_id), ["A#1", "A#2", "A#3"]);
  assert.equal(r[0].document_id, "A"); assert.equal(r[0].source, "코드"); assert.equal(r[0].score, 1); assert.ok(Math.abs(r[1].score - 0.7071) < 0.001);
});
test("운영자 문서는 권한을 줄 때만 나와요", { skip }, () => {
  save(DOCS, ALL);
  assert.ok(!search(vec([0, 1]), "{public}", 10).some((x) => x.document_id === "B"));
  assert.ok(search(vec([0, 1]), "{public,operator}", 10).some((x) => x.document_id === "B"));
});
test("다시 저장하면 빠진 청크는 지우고, 벡터가 없는 청크는 예전 벡터를 써요", { skip }, () => {
  save(DOCS, ALL);
  const kept = { ...chunk("A#1", null), heading: "새 제목" };
  assert.deepEqual(save([DOCS[0]], [kept]), { saved: 1, removed: 4 });
  const r = search(vec([0, 1]), "{public,operator}", 10);
  assert.deepEqual(r.map((x) => [x.chunk_id, x.heading, x.score]), [["A#1", "새 제목", 1]]);
  assert.deepEqual(J(`select public.rag_hashes('${M}')`), { "A#1": "h1" });
});
test("다른 모델의 벡터와는 비교하지 않고, 768차원이 아니면 저장하지 않아요", { skip }, () => {
  save(DOCS, ALL);
  assert.deepEqual(search(vec([0, 1]), "{public}", 3, "other-model"), []);
  assert.deepEqual(J("select public.rag_hashes('other-model')"), {});
  fails(`select public.rag_save('${M}', ${lit(DOCS)}, ${lit([chunk("A#9", "[1,2,3]")])})`, /768/);
  fails(`select public.rag_save('${M}', ${lit(DOCS)}, ${lit([chunk("A#9", null)])})`, /null value/);
  fails(`select public.rag_save('other-model', ${lit(DOCS)}, ${lit([chunk("A#1", null)])})`, /null value/);
  fails(`select public.rag_save('${M}', '[]', '[]')`, /비어/);
  assert.equal(search(vec([0, 1])).length, 3);
});
test("저장된 벡터의 모델 ID와 차원을 알려 줘요", { skip }, () => {
  save(DOCS, ALL);
  assert.deepEqual(J("set role service_role; select public.rag_index_info()"), [{ model: M, dimensions: 768, chunks: 5 }]);
  sql("begin; delete from public.rag_chunks; commit"); assert.deepEqual(J("select public.rag_index_info()"), []);
});
test("로컬 JSON 검색은 pgvector와 같은 순서와 점수를 돌려줘요", { skip }, async () => {
  const { localStore } = await import("../rag/search/local.js"), rpc = localStore(path.join(dir, "local.json"));
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5, rv = () => JSON.stringify(Array.from({ length: 768 }, () => +rnd().toFixed(4)));
  const many = Array.from({ length: 30 }, (_, i) => chunk(`${i % 5 ? "A" : "B"}#${i}`, rv())); save(DOCS, many);
  await rpc("rag_save", { p_model: M, p_documents: DOCS, p_chunks: many });
  for (const access of [["public"], ["public", "operator"]]) for (const n of [1, 3, 20]) {
    const q = rv(), db = search(q, `{${access}}`, n), local = await rpc("rag_search", { p_model: M, p_embedding: q, p_access: access, p_limit: n });
    assert.deepEqual(local.map(({ score, ...r }) => r), db.map(({ score, ...r }) => r));
    local.forEach((r, i) => assert.ok(Math.abs(r.score - db[i].score) < 1e-5));
  }
});
test("화면에서는 표와 함수를 쓸 수 없고 서버만 써요", { skip }, () => {
  for (const role of ["anon", "authenticated"]) {
    for (const q of ["select * from public.rag_chunks", "select * from public.rag_documents", `select public.rag_hashes('${M}')`, "select public.rag_secret_ok('x')", "select public.rag_index_info()", "select public.rag_invoke('{}')", `select public.rag_save('${M}','[]','[]')`, `select * from public.rag_search('${M}','${vec([0, 1])}','{public}',3)`])
      fails(`set role ${role}; ${q}`, /permission denied/);
  }
  assert.equal(J(`set role service_role; select count(*) from public.rag_search('${M}','${vec([0, 1])}','{public}',3)`), 3);
});
test("비밀 값은 DB가 만들고, 맞을 때만 통과해요", { skip }, () => {
  const s = sql("select secret from vault.secrets where name='rag_secret'"); assert.match(s, /^[0-9a-f]{64}$/);
  assert.equal(sql(`select public.rag_secret_ok('${s}'), public.rag_secret_ok('x'), public.rag_secret_ok(null)`), "t|f|f");
  assert.equal(sql(`select public.rag_invoke('{"question":"무료예요?"}')`), "7");
  assert.equal(sql("select headers->>'x-rag-secret' from net.sent"), s);
});

const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const take = (n) => sql(`begin; select set_config('request.uid','${n ? uid(n) : ""}',true); set local role authenticated; select public.ask_quota_take(); commit;`).split("\n").pop();
const user = (n, version = "v5", withdrawn = "null") => sql(`insert into auth.users values ('${uid(n)}') on conflict do nothing; insert into public.consents values ('${uid(n)}','ai_analysis','${version}',${withdrawn})`);
test("도우미: 로그인과 새 동의(v5부터)가 있어야 하고, 철회하면 막아요", { skip }, () => {
  user(1); user(2, "v4"); user(3, "v5", "now()"); user(4, "v12");
  assert.deepEqual([0, 1, 2, 3, 4].map(take), ["no_user", "ok", "no_consent", "no_consent", "ok"]);
});
test("도우미: 한 사람 하루 10번, 전체 40번까지. 실패하면 서버만 돌려줄 수 있어요", { skip }, () => {
  sql("delete from public.ask_usage"); for (let i = 10; i < 15; i++) user(i);
  for (let i = 0; i < 10; i++) assert.equal(take(10), "ok");
  assert.equal(take(10), "user_limit");
  assert.equal(sql(`set role service_role; select public.ask_quota_refund('${uid(10)}')`), "t"); assert.equal(take(10), "ok"); assert.equal(take(10), "user_limit");
  for (const u of [11, 12, 13]) for (let i = 0; i < 10; i++) assert.equal(take(u), "ok");
  assert.equal(take(14), "global_limit");
  for (const role of ["anon", "authenticated"]) { fails(`set role ${role}; select public.ask_quota_refund('${uid(10)}')`, /permission denied/); fails(`set role ${role}; select * from public.ask_usage`, /permission denied/); }
  fails("set role anon; select public.ask_quota_take()", /permission denied/);
  sql(`delete from auth.users where id='${uid(10)}'`); assert.equal(sql(`select count(*) from public.ask_usage where user_id='${uid(10)}'`), "0");
});
