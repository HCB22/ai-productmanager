-- ───────── 2027-01-02 계정을 지워도 하루 전체 횟수가 줄지 않게 ─────────
-- 전에는 하루 전체 횟수를 ai_usage·ask_usage의 합으로 셌어요. 계정을 지우면 그 줄도 지워져서, 가입 → 사용 → 탈퇴를 되풀이하면 하루 40번을 넘길 수 있었어요.
-- 이제 전체 합은 따로 세요. 누가 썼는지는 없고 날짜와 횟수만 있어서, 계정을 지워도 남겨 둘 수 있어요.
-- 20261230_monitor_status.sql과 20261231_rag_assistant.sql 다음에 실행해요.
create table public.quota_days (
  day date not null,
  api text not null check (api in ('ai_usage', 'ask_usage')),
  n   int  not null default 0 check (n >= 0),
  primary key (day, api)
);
comment on table public.quota_days is 'AI 진단·AI 도우미의 하루 전체 횟수. 개인정보 없음. 30일 뒤 삭제';
alter table public.quota_days enable row level security;   -- 정책 없음 = 화면에서 직접 읽기·쓰기 불가
revoke all on public.quota_days from anon, authenticated;

-- 사람별 횟수가 늘거나(사용) 줄면(AI 실패로 돌려줌) 전체도 같이 바꿔요. 줄이 지워질 때는 일부러 아무것도 하지 않아요.
create function public.quota_days_add()
returns trigger language plpgsql security definer set search_path = '' as $$
declare diff int := new.n - case when tg_op = 'UPDATE' then old.n else 0 end;
begin
  insert into public.quota_days as q (day, api, n) values (new.day, tg_table_name, greatest(diff, 0))
    on conflict (day, api) do update set n = greatest(q.n + diff, 0);
  delete from public.quota_days where day < new.day - 30;
  return null;
end $$;
revoke all on function public.quota_days_add() from public, anon, authenticated;

-- 이미 쓴 횟수를 옮기는 사이에 새 사용이 끼어들지 않게 잠가요
do $$ begin
  lock table public.ai_usage, public.ask_usage in share row exclusive mode;
  insert into public.quota_days (day, api, n)
    select day, 'ai_usage', sum(n) from public.ai_usage group by day
    union all select day, 'ask_usage', sum(n) from public.ask_usage group by day;
  create trigger quota_days_add after insert or update of n on public.ai_usage  for each row execute function public.quota_days_add();
  create trigger quota_days_add after insert or update of n on public.ask_usage for each row execute function public.quota_days_add();
end $$;

-- 아래 네 함수는 전체 횟수를 읽는 곳만 quota_days로 바꿨어요. 한도 숫자와 나머지는 그대로예요.
create or replace function public.ai_quota_take()
returns text language plpgsql security definer set search_path = '' as $$
declare
  uid   uuid := auth.uid();
  d     date := (now() at time zone 'Asia/Seoul')::date;
  per_user constant int := 5;
  per_day  constant int := 40;
  used  int;
  total int;
begin
  if uid is null then return 'no_user'; end if;
  if not exists (select 1 from public.consents c
                  where c.user_id = uid and c.purpose = 'ai_analysis' and c.withdrawn_at is null) then
    return 'no_consent';
  end if;
  perform pg_advisory_xact_lock(hashtext('ai_quota'));   -- 동시에 눌러도 상한을 넘지 않게
  select coalesce(sum(n), 0) into total from public.quota_days where day = d and api = 'ai_usage';
  if total >= per_day then return 'global_limit'; end if;
  select n into used from public.ai_usage where day = d and user_id = uid;
  if coalesce(used, 0) >= per_user then return 'user_limit'; end if;
  insert into public.ai_usage (day, user_id, n) values (d, uid, 1)
    on conflict (day, user_id) do update set n = public.ai_usage.n + 1;
  delete from public.ai_usage where day < d - 30;
  return 'ok';
end $$;

create or replace function public.ai_quota_left()
returns int language sql stable security definer set search_path = '' as $$
  select case when (select auth.uid()) is null then null else greatest(0, least(
    5  - coalesce((select n from public.ai_usage   where day = t.d and user_id = (select auth.uid())), 0),
    40 - coalesce((select n from public.quota_days where day = t.d and api = 'ai_usage'), 0)))::int end
    from (select (now() at time zone 'Asia/Seoul')::date as d) t;
$$;

create or replace function public.ask_quota_take()
returns text language plpgsql security definer set search_path = '' as $$
declare
  uid   uuid := auth.uid();
  d     date := (now() at time zone 'Asia/Seoul')::date;
  per_user constant int := 10;
  per_day  constant int := 40;
begin
  if uid is null then return 'no_user'; end if;
  if not exists (select 1 from public.consents c where c.user_id = uid and c.purpose = 'ai_analysis' and c.withdrawn_at is null
                    and substring(c.version from '^v([0-9]+)$')::int >= 5) then return 'no_consent'; end if;
  perform pg_advisory_xact_lock(hashtext('ask_quota'));   -- 동시에 눌러도 상한을 넘지 않게
  if (select coalesce(sum(n), 0) from public.quota_days where day = d and api = 'ask_usage') >= per_day then return 'global_limit'; end if;
  if (select coalesce(sum(n), 0) from public.ask_usage where day = d and user_id = uid) >= per_user then return 'user_limit'; end if;
  insert into public.ask_usage (day, user_id, n) values (d, uid, 1) on conflict (day, user_id) do update set n = public.ask_usage.n + 1;
  delete from public.ask_usage where day < d - 30;
  return 'ok';
end $$;

-- 모니터링 화면의 "AI 진단 사용량"도 탈퇴한 사람이 쓴 횟수까지 보여 줘요. 실패와 사람 수는 남아 있는 계정만 세요
create or replace function public.monitor_status()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare d date := (now() at time zone 'Asia/Seoul')::date;
begin
  if public.collect_admin_id() is null then raise exception 'admin only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'today', d,
    -- 하루 한도는 ai_quota_take()에 적힌 숫자를 그대로 읽어요. 한도를 바꿔도 여기는 고치지 않아도 돼요. 못 읽으면 null
    'limit', (select substring(p.prosrc from 'per_day\s+constant\s+int\s*:=\s*(\d+)')::int from pg_catalog.pg_proc p where p.oid = 'public.ai_quota_take()'::regprocedure),
    -- 오늘과 지난 7일. used = AI가 답한 횟수, failed = 답하지 못해 돌려준 횟수
    'days', (select jsonb_agg(jsonb_build_object('day', g::date, 'used', coalesce(q.n, 0), 'failed', coalesce(u.failed, 0), 'people', coalesce(u.people, 0)) order by g)
      from generate_series(d - 7, d, interval '1 day') g
      left join (select day, sum(refunds) as failed, count(*) as people from public.ai_usage where day >= d - 7 group by day) u on u.day = g::date
      left join public.quota_days q on q.day = g::date and q.api = 'ai_usage'),
    'prices', (select coalesce(jsonb_agg(jsonb_build_object('item', m.item, 'price_date', m.price_date) order by m.item), '[]') from public.market_prices m),
    'price_run', (select jsonb_build_object('enabled', s.enabled,
        'status', r.status, 'error_code', r.error_code, 'hours_ago', round(extract(epoch from now() - r.started_at) / 3600))
      from public.collect_sources s
      left join lateral (select c.status, c.error_code, c.started_at from public.collect_runs c where c.source_id = s.id order by c.started_at desc, c.id desc limit 1) r on true
      where s.id = 'price_online'));
end $$;
