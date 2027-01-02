// 하루 전체 횟수 점검: 계정을 지워도 줄지 않는지 임시 PostgreSQL에서 확인해요. 진짜 Supabase에는 닿지 않아요.
// 실행: node --test tests/quota-db.test.cjs  (PostgreSQL 15 이상 필요, 없으면 건너뜀)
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
const ADMIN = "00000000-0000-4000-8000-000000000001";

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

const mig = (f) => sql(fs.readFileSync(path.join(__dirname, "../supabase/migrations", f), "utf8"));
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const TODAY = "(now() at time zone 'Asia/Seoul')::date";
const user = (n) => sql(`insert into auth.users (id, is_anonymous) values ('${uid(n)}', true); insert into public.consents (user_id, purpose, version) values ('${uid(n)}','ai_analysis','v5')`);
const call = (n, q, role = "authenticated") => sql(as(role, uid(n), q)).split("\n").pop();
const total = (api) => +sql(`select coalesce(sum(n), 0) from public.quota_days where day = ${TODAY} and api = '${api}'`);

before(() => {
  if (skip) return;
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "quota-db-"));
  if (root) execFileSync("chown", ["postgres", dir]);
  run(`${BIN}initdb`, ["-D", `${dir}/d`, "-U", "postgres", "-A", "trust", "-E", "UTF8", "--locale=C.UTF-8"]);
  run(`${BIN}pg_ctl`, ["-D", `${dir}/d`, "-w", "-l", `${dir}/log`, "-o", `-k ${dir} -c listen_addresses=''`, "start"]);
  sql(STUB);
  sql(fs.readFileSync(path.join(__dirname, "../supabase/schema.sql"), "utf8").replace(/^create extension.*$/gm, ""));
  mig("20261230_monitor_status.sql"); mig("20261231_rag_assistant.sql");
  sql(`insert into auth.users (id, email) values ('${ADMIN}','a@test'); insert into public.collect_admins (user_id) values ('${ADMIN}')`);
  for (let i = 10; i < 40; i++) user(i);
  sql(`insert into public.ai_usage (day, user_id, n) values (${TODAY}, '${uid(39)}', 2)`);  // 적용하기 전에 이미 쓴 횟수
  mig("20270102_quota_day_total.sql");
});
after(() => { if (dir) { try { run(`${BIN}pg_ctl`, ["-D", `${dir}/d`, "-m", "immediate", "stop"]); } catch {} fs.rmSync(dir, { recursive: true, force: true }); } });


test("적용하기 전에 쓴 횟수도 이어서 세요", { skip }, () => {
  assert.equal(total("ai_usage"), 2); assert.equal(call(39, "select public.ai_quota_left()"), "3");
});
for (const [name, take, refund, table, each, start] of [["진단", "ai_quota_take", "ai_quota_refund", "ai_usage", 5, 2], ["도우미", "ask_quota_take", "ask_quota_refund", "ask_usage", 10, 0]])
  test(`${name}: 쓰고 탈퇴하기를 되풀이해도 하루 40번에서 멈춰요`, { skip }, () => {
    let n = start, u = 10;
    for (; n < 40; u++) {
      for (let i = 0; i < each && n < 40; i++, n++) assert.equal(call(u, `select public.${take}()`), "ok");
      if (n < 40) assert.equal(call(u, `select public.${take}()`), "user_limit");
      call(u, "select public.delete_my_account()");
      assert.equal(sql(`select count(*) from public.${table} where user_id = '${uid(u)}'`), "0");
      assert.equal(total(table), n);
      user(u);   // 다음 시험에서 다시 쓰게
    }
    assert.equal(call(u, `select public.${take}()`), "global_limit");
    // AI가 실패해서 돌려주면 전체에서도 하나 줄어요
    sql(`insert into public.${table} (day, user_id, n) values (${TODAY}, '${uid(38)}', 1)`); assert.equal(total(table), 41);
    assert.equal(sql(`select public.${refund}('${uid(38)}')`), "t"); assert.equal(total(table), 40);
  });
test("남은 횟수와 모니터링 화면도 탈퇴한 사람 것까지 세요", { skip }, () => {
  assert.equal(call(30, "select public.ai_quota_left()"), "0");
  const s = J(`begin; select set_config('request.uid','${ADMIN}',true); set local role authenticated; select public.monitor_status()`);
  assert.equal(s.limit, 40); assert.equal(s.days[7].used, 40);
});
test("화면에서는 전체 횟수를 읽거나 바꿀 수 없고, 함수 권한은 그대로예요", { skip }, () => {
  for (const role of ["anon", "authenticated"]) for (const q of ["select * from public.quota_days", "delete from public.quota_days", "update public.quota_days set n = 0"]) fails(as(role, uid(30), q), /permission denied/);
  for (const f of ["ai_quota_take", "ask_quota_take", "ai_quota_left", "monitor_status"]) { fails(as("anon", "", `select public.${f}()`), /permission denied/); assert.equal(sql(`select has_function_privilege('authenticated','public.${f}()','execute')`), "t"); }
});
