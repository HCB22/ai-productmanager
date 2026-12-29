-- ───────── 2026-12-29 자동 데이터 수집 (docs/14_data-collection.md) ─────────
-- 1시간마다 pg_cron → pg_net → Edge Function collect → 외부 API → 검증 → 아래 표에 upsert → collect_runs에 기록.
-- 모으는 것은 공개된 날씨·제품·리콜 자료뿐이고, 사용자 정보는 없어요.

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
  next_page int not null default 1 check (next_page >= 1)   -- 나눠 받는 자료의 다음 차례
);
comment on table public.collect_sources is '수집할 외부 API 목록. enabled=false면 자동 수집하지 않음';
insert into public.collect_sources (id, name, enabled) values
  ('weather',       '시·도 날씨 (Open-Meteo)', true),
  ('energy_fridge', '냉장고 전기 사용량 (한국에너지공단)', true),
  ('energy_kimchi', '김치냉장고 전기 사용량 (한국에너지공단)', true),
  ('recalls',       '가전 리콜 (제품안전정보센터)', false);  -- 인증키를 받은 뒤 켜기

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

-- 4) 모은 자료. 기본 키가 고유 키라서 같은 자료는 두 줄이 되지 않아요
create table public.collected_weather (
  region_id  text not null check (region_id ~ '^[a-z]{2,20}$'),
  day        date not null,
  temp_min   numeric(4,1) not null check (temp_min between -60 and 60),
  temp_max   numeric(4,1) not null check (temp_max between -60 and 60),
  rain_mm    numeric(6,1) not null check (rain_mm between 0 and 3000),
  snow_cm    numeric(6,1) not null check (snow_cm between 0 and 1000),
  rain_prob  smallint not null check (rain_prob between 0 and 100),
  kind       text not null check (kind in ('good','rain','snow','hot','cold')),
  fetched_at timestamptz not null default now(),
  primary key (region_id, day),
  check (temp_min <= temp_max)
);
comment on table public.collected_weather is '시·도별 하루 낮(9~18시) 날씨. 출처 Open-Meteo.com, CC BY 4.0. 400일 뒤 자동 삭제';

create table public.collected_energy (
  kind       text not null check (kind in ('fridge','kimchi')),
  model_key  text not null check (model_key = upper(model_key) and char_length(model_key) between 2 and 80),  -- 빈칸 없는 대문자 모델명
  company    text not null default '' check (char_length(company) <= 60),
  model      text not null check (char_length(model) between 1 and 80),
  use_kwh    numeric(8,2) not null check (use_kwh > 0 and use_kwh < 10000),   -- 한 달 소비전력량
  size_l     numeric(8,2) check (size_l > 0 and size_l < 10000),
  grade      smallint check (grade between 1 and 5),
  fetched_at timestamptz not null default now(),
  primary key (kind, model_key, company)
);
create index collected_energy_size_idx on public.collected_energy (kind, size_l);
comment on table public.collected_energy is '냉장고·김치냉장고 등록 제품의 한 달 전기 사용량. 출처 한국에너지공단 (공공데이터포털 15100647)';

create table public.collected_recalls (
  recall_uid   text primary key check (recall_uid ~ '^[0-9A-Za-z_-]{1,40}$'),
  item_id      text not null check (item_id ~ '^[a-z_]{1,40}$'),   -- 고칠지도 품목 ID (app/src/data/faults.ts)
  product_name text not null check (char_length(product_name) between 1 and 200),
  brand        text check (char_length(brand) <= 100),
  model        text check (char_length(model) <= 500),
  company      text check (char_length(company) <= 100),
  published_on date not null check (published_on >= date '1990-01-01'),
  defect       text check (char_length(defect) <= 500),
  action       text check (char_length(action) <= 500),
  fetched_at   timestamptz not null default now()
);
create index collected_recalls_item_idx on public.collected_recalls (item_id, published_on desc);
comment on table public.collected_recalls is '국내 가전 리콜. 출처 국가기술표준원 제품안전정보센터. 연락처·사업자번호는 저장하지 않음';

-- 누구나 읽기만 (공개 자료). 쓰기 권한은 아무에게도 주지 않아요
alter table public.collected_weather enable row level security;
alter table public.collected_energy  enable row level security;
alter table public.collected_recalls enable row level security;
revoke all on public.collected_weather, public.collected_energy, public.collected_recalls from anon, authenticated;
grant select on public.collected_weather, public.collected_energy, public.collected_recalls to anon, authenticated;
create policy "anyone reads weather" on public.collected_weather for select to anon, authenticated using (true);
create policy "anyone reads energy"  on public.collected_energy  for select to anon, authenticated using (true);
create policy "anyone reads recalls" on public.collected_recalls for select to anon, authenticated using (true);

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

  if src = 'weather' then
    -- 예보는 늘 새로 받은 시각을 남겨요 (화면이 오래된 예보를 거르게)
    with w as (
      insert into public.collected_weather as t (region_id, day, temp_min, temp_max, rain_mm, snow_cm, rain_prob, kind)
      select region_id, day, temp_min, temp_max, rain_mm, snow_cm, rain_prob, kind
        from jsonb_to_recordset(p_rows) as x(region_id text, day date, temp_min numeric, temp_max numeric, rain_mm numeric, snow_cm numeric, rain_prob smallint, kind text)
      on conflict (region_id, day) do update set temp_min = excluded.temp_min, temp_max = excluded.temp_max, rain_mm = excluded.rain_mm,
        snow_cm = excluded.snow_cm, rain_prob = excluded.rain_prob, kind = excluded.kind, fetched_at = now()
      returning (xmax = 0) as is_new)
    select count(*) filter (where is_new), count(*) filter (where not is_new) into ins, upd from w;
  elsif src in ('energy_fridge', 'energy_kimchi') then
    with w as (
      insert into public.collected_energy as t (kind, model_key, company, model, use_kwh, size_l, grade)
      select substr(src, 8), model_key, company, model, use_kwh, size_l, grade
        from jsonb_to_recordset(p_rows) as x(model_key text, company text, model text, use_kwh numeric(8,2), size_l numeric(8,2), grade smallint)
      on conflict (kind, model_key, company) do update set model = excluded.model, use_kwh = excluded.use_kwh, size_l = excluded.size_l, grade = excluded.grade, fetched_at = now()
        where (t.model, t.use_kwh, t.size_l, t.grade) is distinct from (excluded.model, excluded.use_kwh, excluded.size_l, excluded.grade)
      returning (xmax = 0) as is_new)
    select count(*) filter (where is_new), count(*) filter (where not is_new) into ins, upd from w;
  elsif src = 'recalls' then
    with w as (
      insert into public.collected_recalls as t (recall_uid, item_id, product_name, brand, model, company, published_on, defect, action)
      select recall_uid, item_id, product_name, brand, model, company, published_on, defect, action
        from jsonb_to_recordset(p_rows) as x(recall_uid text, item_id text, product_name text, brand text, model text, company text, published_on date, defect text, action text)
      on conflict (recall_uid) do update set item_id = excluded.item_id, product_name = excluded.product_name, brand = excluded.brand, model = excluded.model,
        company = excluded.company, published_on = excluded.published_on, defect = excluded.defect, action = excluded.action, fetched_at = now()
        where (t.item_id, t.product_name, t.brand, t.model, t.company, t.published_on, t.defect, t.action)
          is distinct from (excluded.item_id, excluded.product_name, excluded.brand, excluded.model, excluded.company, excluded.published_on, excluded.defect, excluded.action)
      returning (xmax = 0) as is_new)
    select count(*) filter (where is_new), count(*) filter (where not is_new) into ins, upd from w;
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
        'id', s.id, 'name', s.name, 'enabled', s.enabled,
        'last_success', x.last_success, 'last_run', (select to_jsonb(r) - 'requested_by' from public.collect_runs r where r.source_id = s.id order by r.started_at desc, r.id desc limit 1),
        'day_new', x.day_new, 'day_updated', x.day_updated, 'day_unchanged', x.day_unchanged, 'week_ok', x.week_ok, 'week_failed', x.week_failed,
        'total', case s.id when 'weather' then (select count(*) from public.collected_weather)
                           when 'recalls' then (select count(*) from public.collected_recalls)
                           else (select count(*) from public.collected_energy e where e.kind = substr(s.id, 8)) end) order by s.id = 'recalls', s.id)
      from public.collect_sources s
      cross join lateral (select
          max(r.finished_at) filter (where r.status = 'success') as last_success,
          coalesce(sum(r.inserted)  filter (where r.started_at > now() - interval '1 day'), 0) as day_new,
          coalesce(sum(r.updated)   filter (where r.started_at > now() - interval '1 day'), 0) as day_updated,
          coalesce(sum(r.unchanged) filter (where r.started_at > now() - interval '1 day'), 0) as day_unchanged,
          count(*) filter (where r.status = 'success' and r.started_at > now() - interval '7 days') as week_ok,
          count(*) filter (where r.status = 'failed'  and r.started_at > now() - interval '7 days') as week_failed
        from public.collect_runs r where r.source_id = s.id) x),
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
  delete from public.collected_weather where day < current_date - 400;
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
