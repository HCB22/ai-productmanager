// 서비스 모니터링 DB 점검: 임시 PostgreSQL에 schema.sql과 새 마이그레이션을 넣고 권한과 숫자를 확인해요. 진짜 Supabase에는 닿지 않아요.
// 실행: node --test tests/monitor-db.test.cjs  (PostgreSQL 15 이상 필요, 없으면 건너뜀)
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const { execFileSync } = require("node:child_process");
const base = "/usr/lib/postgresql", ver = fs.existsSync(base) ? fs.readdirSync(base).filter((v) => +v >= 15).sort((a, b) => b - a)[0] : null;
const skip = ver ? false : "PostgreSQL이 없어요";
const BIN = `${base}/${ver}/bin/`, root = process.getuid?.() === 0;
let dir, before_ = "";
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
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "monitor-db-"));
  if (root) execFileSync("chown", ["postgres", dir]);
  run(`${BIN}initdb`, ["-D", `${dir}/d`, "-U", "postgres", "-A", "trust", "-E", "UTF8", "--locale=C.UTF-8"]);
  run(`${BIN}pg_ctl`, ["-D", `${dir}/d`, "-w", "-l", `${dir}/log`, "-o", `-k ${dir} -c listen_addresses=''`, "start"]);
  sql(STUB);
  sql(fs.readFileSync(path.join(__dirname, "../supabase/schema.sql"), "utf8").replace(/^create extension.*$/gm, ""));
  before_ = objects();
  sql(fs.readFileSync(path.join(__dirname, "../supabase/migrations/20261230_monitor_status.sql"), "utf8"));
  sql(`insert into auth.users (id, email, is_anonymous) values ('${ADMIN}','a@test',false),('${USER}','b@test',false),('${ANON}',null,true);
       insert into public.collect_admins (user_id) values ('${ADMIN}'),('${ANON}');`);
});
after(() => { if (dir) { try { run(`${BIN}pg_ctl`, ["-D", `${dir}/d`, "-m", "immediate", "stop"]); } catch {} fs.rmSync(dir, { recursive: true, force: true }); } });

// 있던 함수·표·정책이 바뀌지 않았는지 보려고 정의를 모아 둬요
function objects() { return sql(`select string_agg(x, E'\\n' order by x) from (select p.oid::regprocedure || md5(pg_get_functiondef(p.oid)) || coalesce(p.proacl::text,'') x from pg_proc p where pronamespace = 'public'::regnamespace and proname <> 'monitor_status' union all select c.relname || coalesce(c.relacl::text,'') from pg_class c where relnamespace = 'public'::regnamespace union all select polname || polrelid::regclass from pg_policy) t`); }
const status = () => J(`begin; select set_config('request.uid','${ADMIN}',true); set local role authenticated; select public.monitor_status()`);

test("관리자만 읽을 수 있어요", { skip }, () => {
  fails(as("authenticated", USER, "select public.monitor_status()"), /admin only/); fails(as("authenticated", ANON, "select public.monitor_status()"), /admin only/); fails(as("anon", "", "select public.monitor_status()"), /permission denied/);
});
test("자료가 없어도 날짜 8개와 한도를 돌려줘요", { skip }, () => {
  const s = status(); assert.equal(s.limit, 40); assert.equal(s.days.length, 8); assert.equal(s.days[7].day, s.today); assert.ok(s.days.every((d) => d.used === 0 && d.failed === 0)); assert.deepEqual(s.prices, []); assert.equal(s.price_run.enabled, true); assert.equal(s.price_run.status, null);
});
test("사용량·실패·가격을 합쳐서 돌려주고, 누가 썼는지는 주지 않아요", { skip }, () => {
  sql(`insert into public.ai_usage (day,user_id,n,refunds) values ((now() at time zone 'Asia/Seoul')::date,'${USER}',5,1),((now() at time zone 'Asia/Seoul')::date,'${ANON}',3,2),((now() at time zone 'Asia/Seoul')::date-7,'${USER}',4,0),((now() at time zone 'Asia/Seoul')::date-8,'${USER}',9,9);
    insert into public.market_prices (item,price_date,products,price_min,price_max) values ('fan','2026-12-19',100,30000,60000);
    insert into public.collect_runs (source_id,trigger,status,started_at,finished_at,error_code) values ('price_online','cron','failed',now()-interval '3 hours',now(),'timeout');`);
  const s = status(), t = s.days[7]; assert.deepEqual([t.used, t.failed, t.people], [8, 3, 2]); assert.equal(s.days[0].used, 4); assert.equal(s.days.reduce((a, d) => a + d.used, 0), 12);
  assert.deepEqual(s.prices, [{ item: "fan", price_date: "2026-12-19" }]); assert.deepEqual(s.price_run, { enabled: true, status: "failed", error_code: "timeout", hours_ago: 3 });
  assert.ok(![USER, ANON].some((u) => JSON.stringify(s).includes(u)));
  require("../preview/monitor/monitor-core.js"); assert.ok(globalThis.FXMonitor.judge(s).every((x) => !/모양이 달라요/.test(x.value)), "화면이 이 모양을 읽을 수 있어요");
});
test("하루 한도를 바꾸면 따라가요", { skip }, () => {
  const def = sql("select pg_get_functiondef('public.ai_quota_take()'::regprocedure)"); sql(def.replace(/(per_day\s+constant int := )40/, "$1100") + ";"); assert.equal(status().limit, 100); sql(def + ";"); assert.equal(status().limit, 40);
});
test("있던 표·함수·권한은 하나도 바뀌지 않아요", { skip }, () => { assert.ok(before_.length > 1000); assert.equal(objects(), before_); });
