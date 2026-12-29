-- ───────── 2026-12-29 자동 데이터 수집 (docs/14_data-collection.md) ─────────
-- 1시간마다 pg_cron → pg_net → Edge Function collect → 바깥 자료 → 검증 → 아래 표에 upsert → collect_runs에 기록.
-- 목적은 더 정확한 가격과 고장 원인이에요. ① 공식 요금표가 바뀌었는지 확인 ② 고친 사람이 알려 준 실제 원인과 낸 돈(맨 아래).

create extension if not exists pg_net with schema extensions;   -- pg_cron과 supabase_vault는 이미 켜져 있음

-- 1) 관리자: 여기에 있는 계정만 수집 기록을 보고 다시 수집할 수 있어요. 화면에서는 이 표를 읽거나 바꿀 수 없어요.
create table public.collect_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
comment on table public.collect_admins is '수집 관리자. SQL Editor에서만 넣고 뺌. 익명 계정은 넣어도 관리자가 되지 않음';
alter table public.collect_admins enable row level security;  -- 정책 없음 = 화면에서 접근 불가
revoke all on public.collect_admins from anon, authenticated;

-- 부른 사람이 관리자면 그 사용자 번호, 아니면 null
create or replace function public.collect_admin_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select a.user_id from public.collect_admins a join auth.users u on u.id = a.user_id
   where a.user_id = auth.uid() and coalesce(u.is_anonymous, false) = false;
$$;
revoke all on function public.collect_admin_id() from public, anon;
grant execute on function public.collect_admin_id() to authenticated;

-- 2) 수집할 곳
create table public.collect_sources (
  id        text primary key check (id ~ '^[a-z_]{1,30}$'),
  name      text not null,
  enabled   boolean not null default true,
  next_page int not null default 1 check (next_page >= 1),  -- 나눠 받는 자료의 다음 차례
  every_hours int not null default 1 check (every_hours between 1 and 168)  -- 성공한 뒤 이 시간이 지나야 다시 (자주 바뀌지 않는 곳은 드물게)
);
comment on table public.collect_sources is '수집할 곳 목록. enabled=false면 자동 수집하지 않음';
insert into public.collect_sources (id, name, enabled, every_hours) values
  ('page_samsung', '삼성전자서비스 요금 안내', true, 24),
  ('page_lg', 'LG전자 요금 안내', true, 24),
  ('page_cuckoo', '쿠쿠 요금 안내', false, 24),  -- 서버 접속을 막음(403)
  ('page_cuchen', '쿠첸 요금 안내', true, 24),
  ('page_skmagic', 'SK매직 요금 안내', true, 24),
  ('page_winia', '위니아 요금 안내 (큐에이드)', true, 24),
  ('page_uniqlo', '유니클로 옷 수선 요금', false, 24),  -- 서버 접속을 막음(403)
  ('page_laundry', '런드리24 옷 수선 요금', true, 24),
  ('page_samsonite', '쌤소나이트 가방 수리 요금', true, 24),
  ('page_apple', '애플 수리비 표 (큐에이드)', false, 24);  -- 서버에서 열리는지 확인한 뒤 켜기

-- 3) 수집 기록(로그): 한 번 돌 때마다 한 줄
create table public.collect_runs (
  id            bigint generated always as identity primary key,
  source_id     text not null references public.collect_sources(id),
  trigger       text not null check (trigger in ('cron','retry','manual')),
  status        text not null default 'running' check (status in ('running','success','failed','skipped')),
  started_at    timestamptz not null default now(),
  finished_at   timestamptz,
  http_calls    int not null default 0 check (http_calls >= 0),   -- 외부 API를 부른 횟수(재시도 포함)
  retries       int not null default 0 check (retries >= 0),      -- 그 가운데 다시 부른 횟수
  fetched       int not null default 0 check (fetched >= 0),      -- 받은 건수
  rejected      int not null default 0 check (rejected >= 0),     -- 검증에서 버린 건수
  inserted      int not null default 0 check (inserted >= 0),
  updated       int not null default 0 check (updated >= 0),
  unchanged     int not null default 0 check (unchanged >= 0),
  http_status   int,
  error_code    text check (char_length(error_code) <= 40),
  error_message text check (char_length(error_message) <= 300),
  requested_by  uuid references auth.users(id) on delete set null
);
comment on table public.collect_runs is '수집 기록: 시각, 성공 여부, 건수, 오류. API 키는 남기지 않음. 90일 뒤 자동 삭제';
create index collect_runs_source_idx on public.collect_runs (source_id, started_at desc);
create index collect_runs_started_idx on public.collect_runs (started_at desc);
create index collect_runs_requested_by_idx on public.collect_runs (requested_by) where requested_by is not null;
-- 같은 곳을 동시에 두 번 수집하지 않게
create unique index collect_runs_one_running on public.collect_runs (source_id) where status = 'running';

-- 관리자만 읽기. 쓰기는 아래 함수(서버)만
alter table public.collect_sources enable row level security;
alter table public.collect_runs    enable row level security;
revoke all on public.collect_sources, public.collect_runs from anon, authenticated;
grant select on public.collect_sources, public.collect_runs to authenticated;
create policy "admin reads sources" on public.collect_sources for select to authenticated using ((select public.collect_admin_id()) is not null);
create policy "admin reads runs"    on public.collect_runs    for select to authenticated using ((select public.collect_admin_id()) is not null);

-- 4) 지켜보는 요금표. 값을 베껴 두지 않고 "금액들의 지문"만 남겨 바뀌었는지만 알아내요. 바뀌면 사람이 보고 app/src/data를 고쳐요
create table public.watched_pages (
  source_id   text primary key references public.collect_sources(id),
  url         text not null check (url ~ '^https://'),
  fingerprint text not null check (fingerprint ~ '^[0-9a-f]{64}$'),
  amounts     int not null check (amounts > 0),            -- 찾은 금액 개수
  checked_at  timestamptz not null default now(),
  changed_at  timestamptz,                                 -- 마지막으로 바뀐 것을 알아낸 시각
  reviewed_at timestamptz                                  -- 관리자가 확인한 시각
);
comment on table public.watched_pages is '공개 요금표가 바뀌었는지 확인용. 가격 자체는 저장하지 않음';
alter table public.watched_pages enable row level security;
revoke all on public.watched_pages from anon, authenticated;
grant select on public.watched_pages to authenticated;
create policy "admin reads pages" on public.watched_pages for select to authenticated using ((select public.collect_admin_id()) is not null);

-- 관리자가 "확인했어요"를 누름
create or replace function public.collect_reviewed(p_source text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if public.collect_admin_id() is null then raise exception 'admin only' using errcode = '42501'; end if;
  update public.watched_pages set reviewed_at = now() where source_id = p_source;
  return found;
end $$;
revoke all on function public.collect_reviewed(text) from public, anon;
grant execute on function public.collect_reviewed(text) to authenticated;

-- 5) Vault: Cron이 수집 함수를 부를 때 쓰는 비밀 값. DB가 스스로 만들어 아무도 볼 필요가 없어요
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'collect_cron_secret') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'collect_cron_secret', '자동 수집 호출용 (DB가 만든 값)');
  end if;
  if not exists (select 1 from vault.secrets where name = 'collect_function_url') then
    perform vault.create_secret('https://mxyagiomvtgwhjmnpfuq.supabase.co/functions/v1/collect', 'collect_function_url', '자동 수집 함수 주소');
  end if;
end $$;

-- 함수가 받은 비밀 값이 맞는지 (서버만 물어볼 수 있음)
create or replace function public.collect_secret_ok(p_secret text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select sha256(convert_to(p_secret, 'UTF8')) = sha256(convert_to(s.decrypted_secret, 'UTF8'))
                     from vault.decrypted_secrets s where s.name = 'collect_cron_secret'), false);
$$;

-- 6) 지금 다시 시도할 곳: 마지막 수집이 실패했고, 최근 1시간 자동 재시도가 2번보다 적은 곳.
--    키가 없거나 틀린 것처럼 다시 해도 똑같은 오류는 빼요
create or replace function public.collect_retry_due()
returns setof text language sql stable security definer set search_path = '' as $$
  select s.id from public.collect_sources s
  cross join lateral (select r.status, r.error_code, r.started_at from public.collect_runs r where r.source_id = s.id order by r.started_at desc, r.id desc limit 1) last
   where s.enabled and last.started_at > now() - interval '1 hour'
     and (last.status = 'failed' and last.error_code not in ('no_key','bad_key','quota')
          or last.status = 'running' and last.started_at < now() - interval '10 minutes')
     and (select count(*) from public.collect_runs r where r.source_id = s.id and r.trigger = 'retry' and r.started_at > now() - interval '1 hour') < 2;
$$;

-- 7) 수집 시작: 기록 한 줄을 만들고 번호와 이번 차례를 돌려줘요. 시작할 수 없으면 까닭을 돌려줘요
create or replace function public.collect_begin(p_source text, p_trigger text, p_user uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.collect_sources; new_id bigint;
begin
  select * into s from public.collect_sources where id = p_source for update;
  if not found then return jsonb_build_object('refused', 'unknown_source'); end if;
  if not s.enabled and p_trigger <> 'manual' then return jsonb_build_object('refused', 'disabled'); end if;
  -- 하루에 한 번이면 되는 곳은 성공한 뒤 그만큼 쉬어요 (Cron이 몇 분 일찍 돌아도 되게 30분 여유)
  if p_trigger = 'cron' and exists (select 1 from public.collect_runs where source_id = p_source and status = 'success'
      and started_at > now() - make_interval(hours => s.every_hours) + interval '30 minutes') then return jsonb_build_object('refused', 'not_due'); end if;
  -- 함수가 도중에 꺼져 10분 넘게 "수집 중"인 기록은 실패로 닫아요
  update public.collect_runs set status = 'failed', finished_at = now(), error_code = 'stopped', error_message = '수집 함수가 끝까지 돌지 못했어요'
   where source_id = p_source and status = 'running' and started_at < now() - interval '10 minutes';
  if exists (select 1 from public.collect_runs where source_id = p_source and status = 'running') then return jsonb_build_object('refused', 'running'); end if;
  if p_trigger = 'manual' then
    if exists (select 1 from public.collect_runs where source_id = p_source and trigger = 'manual' and started_at > now() - interval '2 minutes') then return jsonb_build_object('refused', 'too_soon'); end if;
    if (select count(*) from public.collect_runs where source_id = p_source and trigger = 'manual' and started_at > now() - interval '1 day') >= 20 then return jsonb_build_object('refused', 'daily_limit'); end if;
  end if;
  insert into public.collect_runs (source_id, trigger, requested_by) values (p_source, p_trigger, p_user) returning id into new_id;
  return jsonb_build_object('run_id', new_id, 'page', s.next_page);
end $$;

-- 8) 저장: 자료 upsert와 성공 기록을 한 번에(중간에 실패하면 둘 다 취소)
create or replace function public.collect_save(p_run bigint, p_rows jsonb, p_next_page int, p_stats jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare src text; ins int := 0; upd int := 0; n int := jsonb_array_length(p_rows);
begin
  select source_id into src from public.collect_runs where id = p_run and status = 'running' for update;
  if src is null then raise exception 'run % is not running', p_run; end if;

  if src like 'page\_%' then
    with w as (
      insert into public.watched_pages as t (source_id, url, fingerprint, amounts)
      select src, url, fingerprint, amounts from jsonb_to_recordset(p_rows) as x(url text, fingerprint text, amounts int)
      on conflict (source_id) do update set url = excluded.url, fingerprint = excluded.fingerprint, amounts = excluded.amounts, changed_at = now()
        where t.fingerprint <> excluded.fingerprint
      returning (xmax = 0) as is_new)
    select count(*) filter (where is_new), count(*) filter (where not is_new) into ins, upd from w;
    update public.watched_pages set checked_at = now() where source_id = src;
  else
    raise exception '저장할 곳을 모르는 자료예요: %', src;
  end if;

  update public.collect_sources set next_page = greatest(1, p_next_page) where id = src;
  update public.collect_runs set status = 'success', finished_at = clock_timestamp(), inserted = ins, updated = upd, unchanged = n - ins - upd,
    http_calls = (p_stats->>'http_calls')::int, retries = (p_stats->>'retries')::int, fetched = (p_stats->>'fetched')::int,
    rejected = (p_stats->>'rejected')::int, http_status = (p_stats->>'http_status')::int
   where id = p_run;
  return jsonb_build_object('inserted', ins, 'updated', upd, 'unchanged', n - ins - upd);
end $$;

-- 9) 실패(또는 키가 없어 건너뜀) 기록
create or replace function public.collect_fail(p_run bigint, p_status text, p_code text, p_message text, p_stats jsonb)
returns void language sql security definer set search_path = '' as $$
  update public.collect_runs set status = case when p_status = 'skipped' then 'skipped' else 'failed' end, finished_at = clock_timestamp(),
    error_code = left(p_code, 40), error_message = left(p_message, 300),
    http_calls = (p_stats->>'http_calls')::int, retries = (p_stats->>'retries')::int, fetched = (p_stats->>'fetched')::int,
    rejected = (p_stats->>'rejected')::int, http_status = (p_stats->>'http_status')::int
   where id = p_run and status = 'running';
$$;

-- 10) 관리자 화면에 필요한 숫자를 한 번에. 부른 사람의 권한으로 돌아서 위 RLS가 그대로 적용돼요
--     성공률 = 성공 / (성공 + 실패). 건너뜀과 수집 중은 빼요
create or replace function public.collect_dashboard()
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
begin
  if public.collect_admin_id() is null then raise exception 'admin only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'now', now(),
    'sources', (select jsonb_agg(jsonb_build_object(
        'id', s.id, 'name', s.name, 'enabled', s.enabled, 'every_hours', s.every_hours,
        'last_success', x.last_success, 'last_run', (select to_jsonb(r) - 'requested_by' from public.collect_runs r where r.source_id = s.id order by r.started_at desc, r.id desc limit 1),
        'day_new', x.day_new, 'day_updated', x.day_updated, 'day_unchanged', x.day_unchanged, 'week_ok', x.week_ok, 'week_failed', x.week_failed,
        'page', (select jsonb_build_object('url', w.url, 'amounts', w.amounts, 'changed_at', w.changed_at, 'to_review', w.changed_at is not null and w.changed_at > coalesce(w.reviewed_at, '-infinity')) from public.watched_pages w where w.source_id = s.id)) order by not s.enabled, s.id)
      from public.collect_sources s
      cross join lateral (select
          max(r.finished_at) filter (where r.status = 'success') as last_success,
          coalesce(sum(r.inserted)  filter (where r.started_at > now() - interval '1 day'), 0) as day_new,
          coalesce(sum(r.updated)   filter (where r.started_at > now() - interval '1 day'), 0) as day_updated,
          coalesce(sum(r.unchanged) filter (where r.started_at > now() - interval '1 day'), 0) as day_unchanged,
          count(*) filter (where r.status = 'success' and r.started_at > now() - interval '7 days') as week_ok,
          count(*) filter (where r.status = 'failed'  and r.started_at > now() - interval '7 days') as week_failed
        from public.collect_runs r where r.source_id = s.id) x),
    'reports', public.repair_report_summary(),
    'days', (select jsonb_agg(jsonb_build_object('day', d.day, 'ok', d.ok, 'failed', d.failed) order by d.day) from (
        select g::date as day, count(r.id) filter (where r.status = 'success') as ok, count(r.id) filter (where r.status = 'failed') as failed
          from generate_series((now() at time zone 'Asia/Seoul')::date - 6, (now() at time zone 'Asia/Seoul')::date, interval '1 day') g
          left join public.collect_runs r on (r.started_at at time zone 'Asia/Seoul')::date = g::date
         group by 1) d));
end $$;
revoke all on function public.collect_dashboard() from public, anon;
grant execute on function public.collect_dashboard() to authenticated;

-- 11) 자동 실행: Vault에서 주소와 비밀 값을 꺼내 함수를 불러요. 비밀 값은 이 함수를 시작하게만 할 수 있어요
create or replace function public.collect_invoke(p_action text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare u text; k text;
begin
  if p_action = 'retry' and not exists (select 1 from public.collect_retry_due()) then return null; end if;
  select decrypted_secret into u from vault.decrypted_secrets where name = 'collect_function_url';
  select decrypted_secret into k from vault.decrypted_secrets where name = 'collect_cron_secret';
  if u is null or k is null then raise exception 'Vault에 collect_function_url 또는 collect_cron_secret이 없어요'; end if;
  return net.http_post(url := u, body := jsonb_build_object('action', p_action),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-collect-secret', k), timeout_milliseconds := 140000);
end $$;

create or replace function public.collect_purge()
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.collect_runs where started_at < now() - interval '90 days';
  delete from cron.job_run_details where end_time < now() - interval '14 days';
end $$;

-- 서버만 쓰는 함수: 화면에서 부르지 못하게
revoke all on function public.collect_secret_ok(text), public.collect_retry_due(), public.collect_begin(text, text, uuid), public.collect_save(bigint, jsonb, int, jsonb),
  public.collect_fail(bigint, text, text, text, jsonb), public.collect_invoke(text), public.collect_purge() from public, anon, authenticated;
grant execute on function public.collect_secret_ok(text), public.collect_retry_due(), public.collect_begin(text, text, uuid), public.collect_save(bigint, jsonb, int, jsonb),
  public.collect_fail(bigint, text, text, text, jsonb) to service_role;

select cron.schedule('collect-hourly', '7 * * * *',     $$select public.collect_invoke('run')$$);    -- 매시 7분
select cron.schedule('collect-retry',  '22,37 * * * *', $$select public.collect_invoke('retry')$$);  -- 실패한 곳만 (없으면 부르지 않음)
select cron.schedule('collect-purge',  '30 18 * * *',   $$select public.collect_purge()$$);          -- 매일 03:30 KST

-- ───────── 실제 고장 원인과 낸 돈 (지난 진단에서 고친 사람이 알려 줌) ─────────
-- 진단 1건에 답 1건. 진단 기록을 지우거나 1년이 지나면 함께 지워져요
create table public.repair_reports (
  diagnosis_id uuid primary key references public.diagnoses(id) on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  outcome      text not null check (outcome in ('fixed','replaced')),       -- 고쳤어요 / 못 고치고 바꿨어요
  fault_id     text check (fault_id ~ '^[a-z0-9-]{1,40}$'),                  -- 실제 원인(faults.ts ID). other = 목록에 없음, null = 모름
  paid         int check (paid between 0 and 3000000),                       -- 낸 돈(원). null = 안 적음, 0 = 무상
  updated_at   timestamptz not null default now(),
  check (outcome = 'fixed' or paid is null)
);
comment on table public.repair_reports is '수리한 뒤 알려 준 실제 원인과 낸 돈. 선택 입력. 5명 이상 모인 값만 통계로 씀';
create index repair_reports_user_idx on public.repair_reports (user_id);
alter table public.repair_reports enable row level security;
revoke all on public.repair_reports from anon, authenticated;
grant select, insert, update, delete on public.repair_reports to authenticated;
create policy "own report select" on public.repair_reports for select to authenticated using ((select auth.uid()) = user_id);
create policy "own report insert" on public.repair_reports for insert to authenticated with check (
  (select auth.uid()) = user_id and exists (select 1 from public.diagnoses d where d.id = diagnosis_id and d.user_id = (select auth.uid())));
create policy "own report update" on public.repair_reports for update to authenticated using ((select auth.uid()) = user_id) with check (
  (select auth.uid()) = user_id and exists (select 1 from public.diagnoses d where d.id = diagnosis_id and d.user_id = (select auth.uid())));
create policy "own report delete" on public.repair_reports for delete to authenticated using ((select auth.uid()) = user_id);

-- 누구나 볼 수 있는 통계: 서로 다른 5명 이상이 돈을 낸 고장만, 가운데 절반의 범위로. 한 사람은 고장마다 가장 최근 답 하나만 세요
create or replace function public.repair_stats()
returns table (item text, fault_id text, people int, paid_min int, paid_max int)
language sql stable security definer set search_path = '' as $$
  select x.item, x.fault_id, count(*)::int,
         (floor(percentile_cont(0.25) within group (order by x.paid) / 1000) * 1000)::int,
         (ceil(percentile_cont(0.75) within group (order by x.paid) / 1000) * 1000)::int
    from (select distinct on (r.user_id, d.item, r.fault_id) d.item, r.fault_id, r.paid
            from public.repair_reports r join public.diagnoses d on d.id = r.diagnosis_id
           where r.outcome = 'fixed' and r.paid > 0 and r.fault_id <> 'other'
           order by r.user_id, d.item, r.fault_id, r.updated_at desc) x
   group by x.item, x.fault_id having count(*) >= 5;
$$;
revoke all on function public.repair_stats() from public;
grant execute on function public.repair_stats() to anon, authenticated;

-- 관리 화면용 숫자만: 답이 몇 건이고 첫 번째 추정 원인이 몇 건 맞았는지. 누가 무엇을 적었는지는 관리자도 볼 수 없어요
create or replace function public.repair_report_summary()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if public.collect_admin_id() is null then raise exception 'admin only' using errcode = '42501'; end if;
  return (select jsonb_build_object('total', count(*), 'paid', count(r.paid), 'known', count(r.fault_id),
                 'matched', count(*) filter (where r.fault_id = d.fault_ids[1]))
            from public.repair_reports r join public.diagnoses d on d.id = r.diagnosis_id);
end $$;
revoke all on function public.repair_report_summary() from public, anon;
grant execute on function public.repair_report_summary() to authenticated;
