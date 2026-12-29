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
const fridge = (use) => `[{"model_key":"R-L274YT","company":"LG전자(주)","model":"R-L274YT","use_kwh":${use},"size_l":264.8,"grade":3},{"model_key":"RF85","company":"삼성전자","model":"RF85","use_kwh":40.123,"size_l":null,"grade":null}]`;
const saveFridge = (use, next = 3) => { const { run_id } = begin("energy_fridge"); return J(`select public.collect_save(${run_id}, '${fridge(use)}', ${next}, ${STATS})`); };

test("마이그레이션 파일과 schema.sql의 수집 부분이 같아요", () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, "../supabase", f), "utf8").trim();
  assert.ok(read("schema.sql").includes(read("migrations/20261229_data_collection.sql")));
});
test("같은 자료를 다시 저장해도 줄이 늘지 않고, 바뀐 것만 바뀜으로 세요", { skip }, () => {
  assert.deepEqual(saveFridge(55.68), { inserted: 2, updated: 0, unchanged: 0 });
  assert.deepEqual(saveFridge(55.68), { inserted: 0, updated: 0, unchanged: 2 });
  assert.deepEqual(saveFridge(50), { inserted: 0, updated: 1, unchanged: 1 });
  assert.equal(sql("select count(*) from public.collected_energy where kind='fridge'"), "2");
  assert.equal(sql("select next_page from public.collect_sources where id='energy_fridge'"), "3");
  const w = `[{"region_id":"seoul","day":"2026-12-29","temp_min":-1,"temp_max":3,"rain_mm":0,"snow_cm":0,"rain_prob":2,"kind":"good"}]`;
  for (const want of [{ inserted: 1, updated: 0, unchanged: 0 }, { inserted: 0, updated: 1, unchanged: 0 }]) assert.deepEqual(J(`select public.collect_save(${begin("weather").run_id}, '${w}', 1, ${STATS})`), want);
  const r = `[{"recall_uid":"3802","item_id":"kettle","product_name":"전기포트","published_on":"2026-01-02"}]`;
  J(`select public.collect_save(${begin("recalls", "manual").run_id}, '${r}', 2, ${STATS})`);
  assert.equal(sql("select item_id from public.collected_recalls"), "kettle");
});
test("이상한 값은 DB도 막고, 그때는 아무것도 저장하지 않아요", { skip }, () => {
  clear();
  const { run_id } = begin("energy_kimchi");
  fails(`select public.collect_save(${run_id}, '[{"model_key":"OK1","company":"","model":"OK1","use_kwh":10},{"model_key":"BAD","company":"","model":"BAD","use_kwh":-1}]', 2, ${STATS})`, /use_kwh/);
  assert.equal(sql("select count(*) from public.collected_energy where kind='kimchi'"), "0");
  assert.equal(sql(`select status from public.collect_runs where id=${run_id}`), "running");
});
test("동시에 두 번 돌지 않고, 멈춘 기록은 10분 뒤 실패로 닫아요", { skip }, () => {
  clear();
  begin("weather");
  assert.equal(begin("weather").refused, "running");
  sql("update public.collect_runs set started_at = now() - interval '11 minutes'");
  assert.equal(sql("select * from public.collect_retry_due()"), "weather");
  assert.ok(begin("weather", "retry").run_id);
  assert.equal(sql("select error_code from public.collect_runs where status='failed'"), "stopped");
});
test("자동 재시도는 1시간에 2번까지, 키 문제는 다시 하지 않아요", { skip }, () => {
  clear();
  const fail = (t, code) => sql(`select public.collect_fail(${begin("weather", t).run_id}, 'failed', '${code}', '시험', ${STATS})`);
  const due = () => sql("select * from public.collect_retry_due()");
  fail("cron", "http"); assert.equal(due(), "weather");
  fail("retry", "http"); assert.equal(due(), "weather");
  fail("retry", "http"); assert.equal(due(), "");
  clear(); fail("cron", "bad_key"); assert.equal(due(), "");
});
test("직접 다시 수집은 2분에 한 번, 꺼 둔 곳은 자동으로 돌지 않아요", { skip }, () => {
  clear();
  sql(`select public.collect_fail(${begin("weather", "manual").run_id}, 'failed', 'http', '시험', ${STATS})`);
  assert.equal(begin("weather", "manual").refused, "too_soon");
  assert.equal(begin("recalls").refused, "disabled");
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
test("모은 자료는 누구나 읽기만, 기록은 관리자만 봐요", { skip }, () => {
  clear(); begin("weather");
  const count = (role, uid, t) => sql(as(role, uid, `select count(*) from public.${t}`)).split("\n").pop();
  assert.equal(count("anon", "", "collected_energy"), "2");
  for (const t of ["collected_weather", "collected_energy", "collected_recalls"]) for (const [role, uid] of [["anon", ""], ["authenticated", USER], ["authenticated", ADMIN]]) {
    fails(as(role, uid, `delete from public.${t}`), /permission denied/);
    fails(as(role, uid, `insert into public.${t} default values`), /permission denied/);
  }
  assert.equal(count("authenticated", ADMIN, "collect_runs"), "1");
  for (const uid of [USER, ANON]) assert.equal(count("authenticated", uid, "collect_runs"), "0");   // 익명 계정은 관리자 표에 있어도 안 됨
  fails(as("anon", "", "select * from public.collect_runs"), /permission denied/);
  for (const uid of [USER, ADMIN]) { fails(as("authenticated", uid, "select * from public.collect_admins"), /permission denied/); fails(as("authenticated", uid, "delete from public.collect_runs"), /permission denied/); }
});
test("서버용 함수는 화면에서 부를 수 없어요", { skip }, () => {
  for (const [role, uid] of [["anon", ""], ["authenticated", USER], ["authenticated", ADMIN]])
    for (const f of ["collect_secret_ok('x')", "collect_retry_due()", "collect_begin('weather','cron')", "collect_save(1,'[]',1,'{}')", "collect_fail(1,'failed','x','x','{}')", "collect_invoke('run')", "collect_purge()"])
      fails(as(role, uid, `select public.${f}`), /permission denied for function/);
  assert.equal(sql(`begin; set local role service_role; select public.collect_secret_ok('x'); commit;`), "f");
});
test("관리자 화면 숫자: 성공률은 성공과 실패만으로, 관리자만", { skip }, () => {
  clear();
  const fail = (s) => sql(`select public.collect_fail(${begin("energy_kimchi").run_id}, '${s}', 'x', '시험', ${STATS})`);
  saveFridge(50); saveFridge(51); fail("failed"); fail("skipped");
  const d = J(as("authenticated", ADMIN, "select public.collect_dashboard()").replace("; commit;", ""));
  const by = Object.fromEntries(d.sources.map((s) => [s.id, s]));
  assert.deepEqual([by.energy_fridge.week_ok, by.energy_fridge.week_failed, by.energy_fridge.total, by.energy_fridge.day_updated, by.energy_fridge.day_unchanged], [2, 0, 2, 1, 3]);
  assert.deepEqual([by.energy_kimchi.week_ok, by.energy_kimchi.week_failed, by.energy_kimchi.last_success, by.energy_kimchi.last_run.status], [0, 1, null, "skipped"]);
  assert.equal(d.days.length, 7); assert.deepEqual([d.days[6].ok, d.days[6].failed], [2, 1]);
  assert.ok(!("requested_by" in by.energy_fridge.last_run));
  for (const uid of [USER, ANON]) fails(as("authenticated", uid, "select public.collect_dashboard()"), /admin only/);
  fails(as("anon", "", "select public.collect_dashboard()"), /permission denied/);
});
test("오래된 기록만 지워요", { skip }, () => {
  clear(); begin("weather"); sql("update public.collect_runs set started_at = now() - interval '91 days'"); begin("energy_fridge");
  sql("select public.collect_purge()");
  assert.equal(sql("select source_id from public.collect_runs"), "energy_fridge");
});
