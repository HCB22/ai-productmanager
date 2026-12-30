// 자동 수집 DB 점검: 임시 PostgreSQL에 schema.sql을 통째로 넣고 Upsert·로그·재시도·권한(RLS)을 실제로 확인해요. 진짜 Supabase에는 닿지 않아요.
// 실행: node --test tests/collect-db.test.cjs  (PostgreSQL 15 이상 필요, 없으면 건너뜀)
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const { execFileSync } = require("node:child_process");
const base = "/usr/lib/postgresql", ver = fs.existsSync(base) ? fs.readdirSync(base).filter((v) => +v >= 15).sort((a, b) => b - a)[0] : null;
const skip = ver ? false : "PostgreSQL이 없어요";
const BIN = `${base}/${ver}/bin/`, root = process.getuid?.() === 0;
let dir;
const run = (cmd, args, input) => execFileSync(root ? "runuser" : cmd, root ? ["-u", "postgres", "--", cmd, ...args] : args, { input, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], cwd: "/" });
const sql = (q) => run(`${BIN}psql`, ["-h", dir, "-U", "postgres", "-qAtX", "-v", "ON_ERROR_STOP=1"], q).trim();
const fails = (q, re) => assert.throws(() => sql(q), (e) => re.test(e.stderr), q);
const J = (q) => JSON.parse(sql(q).split("\n").pop());
const as = (role, uid, q) => `begin; select set_config('request.uid','${uid}',true); set local role ${role}; ${q}; commit;`;
const ADMIN = "00000000-0000-4000-8000-000000000001", USER = "00000000-0000-4000-8000-000000000002", ANON = "00000000-0000-4000-8000-000000000003";

// Supabase에만 있는 것들의 가짜
const STUB = `
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema extensions; create schema vault; create schema cron; create schema net;
create table auth.users (id uuid primary key, email text, is_anonymous boolean default false, created_at timestamptz default now(), last_sign_in_at timestamptz, updated_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role; grant execute on function auth.uid() to public;
create table vault.secrets (name text unique, secret text);
create view vault.decrypted_secrets as select name, secret as decrypted_secret from vault.secrets;
create function vault.create_secret(s text, n text, d text default '') returns void language sql as $$ insert into vault.secrets values (n, s) $$;
create table cron.job (jobname text primary key, schedule text, command text);
create table cron.job_run_details (end_time timestamptz);
create function cron.schedule(n text, s text, c text) returns bigint language sql as $$ insert into cron.job values (n, s, c) on conflict (jobname) do update set schedule = s, command = c; select 1::bigint $$;
create table net.sent (url text, body jsonb, headers jsonb);
create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds int) returns bigint language sql as $$ insert into net.sent values (url, body, headers); select 1::bigint $$;
grant usage on schema public to anon, authenticated, service_role;`;

before(() => {
  if (skip) return;
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "collect-db-"));
  if (root) execFileSync("chown", ["postgres", dir]);
  run(`${BIN}initdb`, ["-D", `${dir}/d`, "-U", "postgres", "-A", "trust", "-E", "UTF8", "--locale=C.UTF-8"]);
  run(`${BIN}pg_ctl`, ["-D", `${dir}/d`, "-w", "-l", `${dir}/log`, "-o", `-k ${dir} -c listen_addresses=''`, "start"]);
  sql(STUB);
  sql(fs.readFileSync(path.join(__dirname, "../supabase/schema.sql"), "utf8").replace(/^create extension.*$/gm, ""));
  sql(`insert into auth.users (id, email, is_anonymous) values ('${ADMIN}','a@test',false),('${USER}','b@test',false),('${ANON}',null,true);
       insert into public.collect_admins (user_id) values ('${ADMIN}'),('${ANON}');`);
});
after(() => { if (dir) { try { run(`${BIN}pg_ctl`, ["-D", `${dir}/d`, "-m", "immediate", "stop"]); } catch {} fs.rmSync(dir, { recursive: true, force: true }); } });

const STATS = `'{"http_calls":1,"retries":0,"fetched":2,"rejected":0,"http_status":200}'`;
const begin = (s, t = "cron") => J(`select public.collect_begin('${s}','${t}')`);
const clear = () => sql("delete from public.collect_runs");
const FP = (c) => c.repeat(64), row = (c) => `[{"url":"https://x.test/","fingerprint":"${FP(c)}","amounts":8}]`;
const save = (src, c) => J(`select public.collect_save(${begin(src, "retry").run_id}, '${row(c)}', 1, ${STATS})`);

test("마이그레이션 파일과 schema.sql의 수집 부분이 같아요", () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, "../supabase", f), "utf8").trim();
  assert.ok(read("schema.sql").includes(read("migrations/20261229_data_collection.sql")));
  assert.ok(read("schema.sql").includes(read("migrations/20261230_market_prices.sql")));
});
test("요금표: 한 줄만 두고, 바뀐 때와 확인한 때를 적어요", { skip }, () => {
  clear();
  assert.deepEqual(save("page_lg", "a"), { inserted: 1, updated: 0, unchanged: 0 });
  assert.deepEqual(save("page_lg", "a"), { inserted: 0, updated: 0, unchanged: 1 });
  assert.equal(sql("select changed_at is null from public.watched_pages"), "t");
  assert.deepEqual(save("page_lg", "b"), { inserted: 0, updated: 1, unchanged: 0 });
  assert.equal(sql("select count(*), bool_and(changed_at is not null) from public.watched_pages"), "1|t");
  const review = () => J(as("authenticated", ADMIN, "select public.collect_dashboard()").replace("; commit;", "")).sources.find((x) => x.id === "page_lg").page.to_review;
  assert.equal(review(), true);
  for (const uid of [USER, ANON]) fails(as("authenticated", uid, "select public.collect_reviewed('page_lg')"), /admin only/);
  sql(as("authenticated", ADMIN, "select public.collect_reviewed('page_lg')")); assert.equal(review(), false);
});
test("이상한 값은 DB도 막고, 그때는 아무것도 저장하지 않아요", { skip }, () => {
  clear(); const { run_id } = begin("page_samsung");
  fails(`select public.collect_save(${run_id}, '[{"url":"https://x.test/","fingerprint":"zz","amounts":8}]', 1, ${STATS})`, /fingerprint/);
  assert.equal(sql("select count(*) from public.watched_pages where source_id='page_samsung'"), "0");
  assert.equal(sql(`select status from public.collect_runs where id=${run_id}`), "running");
});
test("하루에 한 번이면 되는 곳은 성공한 뒤 쉬고, 실패하면 다음 시간에 다시 해요", { skip }, () => {
  clear(); save("page_lg", "b");
  assert.equal(begin("page_lg").refused, "not_due");
  sql("update public.collect_runs set started_at = now() - interval '24 hours'"); assert.ok(begin("page_lg").run_id);
  clear(); sql(`select public.collect_fail(${begin("page_lg").run_id}, 'failed', 'http', '시험', ${STATS})`); assert.ok(begin("page_lg").run_id);
});
test("동시에 두 번 돌지 않고, 멈춘 기록은 10분 뒤 실패로 닫아요", { skip }, () => {
  clear();
  begin("page_lg");
  assert.equal(begin("page_lg").refused, "running");
  sql("update public.collect_runs set started_at = now() - interval '11 minutes'");
  assert.equal(sql("select * from public.collect_retry_due()"), "page_lg");
  assert.ok(begin("page_lg", "retry").run_id);
  assert.equal(sql("select error_code from public.collect_runs where status='failed'"), "stopped");
});
test("자동 재시도는 1시간에 2번까지, 키 문제는 다시 하지 않아요", { skip }, () => {
  clear();
  const fail = (t, code) => sql(`select public.collect_fail(${begin("page_lg", t).run_id}, 'failed', '${code}', '시험', ${STATS})`);
  const due = () => sql("select * from public.collect_retry_due()");
  fail("cron", "http"); assert.equal(due(), "page_lg");
  fail("retry", "http"); assert.equal(due(), "page_lg");
  fail("retry", "http"); assert.equal(due(), "");
  clear(); fail("cron", "bad_key"); assert.equal(due(), "");
});
test("직접 다시 수집은 2분에 한 번, 꺼 둔 곳은 자동으로 돌지 않아요", { skip }, () => {
  clear();
  sql(`select public.collect_fail(${begin("page_lg", "manual").run_id}, 'failed', 'http', '시험', ${STATS})`);
  assert.equal(begin("page_lg", "manual").refused, "too_soon");
  assert.equal(begin("page_apple").refused, "disabled");
  assert.equal(begin("없는곳").refused, "unknown_source");
});
test("Cron은 Vault 값을 담아 부르고, 실패가 없으면 재시도 호출을 보내지 않아요", { skip }, () => {
  clear();
  assert.equal(sql("select string_agg(jobname||' '||schedule, ',' order by jobname) from cron.job where jobname like 'collect%'"), "collect-hourly 7 * * * *,collect-purge 30 18 * * *,collect-retry 22,37 * * * *");
  sql("delete from net.sent; select public.collect_invoke('retry')");
  assert.equal(sql("select count(*) from net.sent"), "0");
  sql("select public.collect_invoke('run')");
  assert.equal(sql("select body->>'action' from net.sent"), "run");
  const k = sql("select headers->>'x-collect-secret' from net.sent");
  assert.match(k, /^[0-9a-f]{64}$/);
  assert.equal(sql(`select public.collect_secret_ok('${k}'), public.collect_secret_ok('x'), public.collect_secret_ok(null)`), "t|f|f");
});
test("요금표와 기록은 관리자만 보고, 아무도 화면에서 고칠 수 없어요", { skip }, () => {
  clear(); begin("page_lg");
  const count = (role, uid, t) => sql(as(role, uid, `select count(*) from public.${t}`)).split("\n").pop();
  fails(as("anon", "", "select * from public.watched_pages"), /permission denied/);
  assert.equal(count("authenticated", USER, "watched_pages"), "0"); assert.equal(count("authenticated", ADMIN, "watched_pages"), "1");
  fails(as("authenticated", ADMIN, "delete from public.watched_pages"), /permission denied/);
  assert.equal(count("authenticated", ADMIN, "collect_runs"), "1");
  for (const uid of [USER, ANON]) assert.equal(count("authenticated", uid, "collect_runs"), "0");   // 익명 계정은 관리자 표에 있어도 안 됨
  fails(as("anon", "", "select * from public.collect_runs"), /permission denied/);
  for (const uid of [USER, ADMIN]) { fails(as("authenticated", uid, "select * from public.collect_admins"), /permission denied/); fails(as("authenticated", uid, "delete from public.collect_runs"), /permission denied/); }
});
test("서버용 함수는 화면에서 부를 수 없어요", { skip }, () => {
  for (const [role, uid] of [["anon", ""], ["authenticated", USER], ["authenticated", ADMIN]])
    for (const f of ["collect_secret_ok('x')", "collect_retry_due()", "collect_begin('page_lg','cron')", "collect_save(1,'[]',1,'{}')", "collect_fail(1,'failed','x','x','{}')", "collect_invoke('run')", "collect_purge()"])
      fails(as(role, uid, `select public.${f}`), /permission denied for function/);
  assert.equal(sql(`begin; set local role service_role; select public.collect_secret_ok('x'); commit;`), "f");
});
test("관리자 화면 숫자: 성공률은 성공과 실패만으로, 관리자만", { skip }, () => {
  clear();
  const fail = (s) => sql(`select public.collect_fail(${begin("page_lg").run_id}, '${s}', 'x', '시험', ${STATS})`);
  save("page_samsung", "c"); save("page_samsung", "d"); fail("failed"); fail("skipped");
  const d = J(as("authenticated", ADMIN, "select public.collect_dashboard()").replace("; commit;", ""));
  const by = Object.fromEntries(d.sources.map((s) => [s.id, s]));
  assert.deepEqual([by.page_samsung.week_ok, by.page_samsung.week_failed, by.page_samsung.day_new, by.page_samsung.day_updated], [2, 0, 1, 1]);
  assert.deepEqual([by.page_lg.week_ok, by.page_lg.week_failed, by.page_lg.last_success, by.page_lg.last_run.status], [0, 1, null, "skipped"]);
  assert.equal(d.days.length, 7); assert.deepEqual([d.days[6].ok, d.days[6].failed], [2, 1]);
  assert.ok(!("requested_by" in by.page_samsung.last_run));
  for (const uid of [USER, ANON]) fails(as("authenticated", uid, "select public.collect_dashboard()"), /admin only/);
  fails(as("anon", "", "select public.collect_dashboard()"), /permission denied/);
});
test("오래된 기록만 지워요", { skip }, () => {
  clear(); begin("page_lg"); sql("update public.collect_runs set started_at = now() - interval '91 days'"); begin("page_samsung");
  sql("select public.collect_purge()");
  assert.equal(sql("select source_id from public.collect_runs"), "page_samsung");
});

// ── 고친 사람이 알려 주는 실제 원인과 낸 돈
const uid = (n) => `00000000-0000-4000-8000-0000000001${String(n).padStart(2, "0")}`, did = (n) => `00000000-0000-4000-8000-0000000002${String(n).padStart(2, "0")}`;
const CAUSE = "kettle-switch", put = (n, paid, { fault = `'${CAUSE}'`, outcome = "fixed", d = n } = {}) => as("authenticated", uid(n), `insert into public.repair_reports (diagnosis_id, outcome, fault_id, paid) values ('${did(d)}','${outcome}',${fault},${paid}) on conflict (diagnosis_id) do update set outcome=excluded.outcome, fault_id=excluded.fault_id, paid=excluded.paid, updated_at=now()`);
test("수리 결과: 내 진단에만 적고, 남의 것은 보거나 고칠 수 없어요", { skip }, () => {
  for (let n = 1; n <= 7; n++) sql(`insert into auth.users (id, is_anonymous) values ('${uid(n)}', true); insert into public.consents (user_id, purpose, version) values ('${uid(n)}','history_storage','v2');
    ${as("authenticated", uid(n), `insert into public.diagnoses (id, category, item, symptom, verdict, fault_ids) values ('${did(n)}','appliance','kettle','시험','repair','{${n === 1 ? "other-cause" : CAUSE}}')`)}`);
  sql(put(1, 30000)); sql(put(1, 31000));   // 다시 보내면 고쳐져요
  assert.equal(sql("select paid from public.repair_reports"), "31000");
  fails(put(2, 1000, { d: 1 }), /row-level security/); fails(put(2, 1000, { d: 3 }), /row-level security/);
  const see = (role, u) => sql(as(role, u, "select count(*) from public.repair_reports")).split("\n").pop();
  assert.equal(see("authenticated", uid(1)), "1"); assert.equal(see("authenticated", uid(2)), "0"); assert.equal(see("authenticated", ADMIN), "0");
  fails(as("anon", "", "select * from public.repair_reports"), /permission denied/);
  fails(put(2, -1), /check/); fails(put(2, 3000001), /check/); fails(put(2, 1000, { outcome: "replaced" }), /check/); fails(put(2, 1000, { fault: "'<b>'" }), /check/);
});
test("수리 결과: 서로 다른 5명이 모여야 통계가 나오고, 무료·모름·다른 원인은 빼요", { skip }, () => {
  const stats = () => sql(as("anon", "", "select * from public.repair_stats()")).split("\n").pop();
  for (const [n, paid] of [[2, 40000], [3, 50000], [4, 60500]]) sql(put(n, paid));
  sql(put(5, 0)); sql(put(6, 70000, { fault: "null" })); sql(put(7, 70000, { fault: "'other'" }));
  assert.equal(stats(), "");   // 돈을 낸 사람은 4명
  // 한 사람이 여러 번 적어도 한 명으로 세요
  sql(as("authenticated", uid(1), `insert into public.diagnoses (id, category, item, symptom, verdict) values ('${did(50)}','appliance','kettle','시험','repair')`)); sql(put(1, 900000, { d: 50 }));
  assert.equal(stats(), ""); sql(`delete from public.diagnoses where id='${did(50)}'`);
  sql(put(5, 100000));
  assert.equal(stats(), `kettle|${CAUSE}|5|40000|61000`);   // 31,000 40,000 50,000 60,500 100,000의 가운데 절반
  const r = J(as("authenticated", ADMIN, "select public.repair_report_summary()").replace("; commit;", ""));
  assert.deepEqual(r, { total: 7, paid: 7, known: 6, matched: 4 });
  fails(as("authenticated", uid(1), "select public.repair_report_summary()"), /admin only/);
  sql(as("authenticated", uid(2), `delete from public.diagnoses where id='${did(2)}'`));   // 기록을 지우면 답도 통계도 함께 사라져요
  assert.equal(sql(`select count(*) from public.repair_reports where diagnosis_id='${did(2)}'`), "0"); assert.equal(stats(), "");
});
test("새 제품 가격: 물건마다 한 줄만, 오래된 자료로 덮지 않고, 누구나 읽지만 서버만 써요", { skip }, () => {
  clear();
  const put = (o = {}) => J(`select public.collect_save(${begin("price_online", "retry").run_id}, '${JSON.stringify([{ item: "fan", price_date: "2026-12-18", products: 1312, price_min: 48000, price_max: 133000, ...o }])}', 1, ${STATS})`);
  const now = () => sql(as("anon", "", "select price_date, price_min from public.market_prices")).split("\n").pop();
  assert.deepEqual(put(), { inserted: 1, updated: 0, unchanged: 0 }); assert.deepEqual(put(), { inserted: 0, updated: 0, unchanged: 1 });
  assert.deepEqual(put({ price_date: "2026-12-19", price_min: 50000 }), { inserted: 0, updated: 1, unchanged: 0 });
  assert.deepEqual(put({ price_date: "2026-12-01", price_min: 9000 }), { inserted: 0, updated: 0, unchanged: 1 }); assert.equal(now(), "2026-12-19|50000");
  for (const bad of [{ products: 49 }, { price_min: 500 }, { price_max: 40000 }]) { fails(`select public.collect_save(${begin("price_online", "retry").run_id}, '${JSON.stringify([{ item: "fan", price_date: "2026-12-20", products: 90, price_min: 48000, price_max: 133000, ...bad }])}', 1, ${STATS})`, /check/); clear(); }
  for (const role of ["anon", "authenticated"]) for (const q of ["update public.market_prices set price_min=1000", "delete from public.market_prices", "insert into public.market_prices values ('x','2026-12-18',90,1000,2000)"]) fails(as(role, USER, q), /permission denied/);
});
