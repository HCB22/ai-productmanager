-- 고칠지도: 2차 점검 반영 (2026-12-21)

-- ① 시각은 DB가 정한다: 클라이언트가 보낸 created_at은 무시 (하루 제한 우회 방지)
create or replace function public.diagnoses_before_write()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
  end if;
  new.symptom := public.mask_contact_info(new.symptom);
  return new;
end $$;
drop trigger diagnoses_mask_contact on public.diagnoses;
create trigger diagnoses_mask_contact
  before insert or update of symptom on public.diagnoses
  for each row execute function public.diagnoses_before_write();

create or replace function public.events_before_insert()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.created_at := now();
  return new;
end $$;
create trigger events_set_created_at
  before insert on public.events
  for each row execute function public.events_before_insert();

-- ③ 하루 50건 제한을 "지워도 줄지 않는" 카운터로 (기록 지우기 반복으로 events가 쌓이는 것 방지)
create table public.usage_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  n int not null default 0 check (n >= 0),
  primary key (user_id, day)
);
alter table public.usage_daily enable row level security;  -- 정책 없음 = 사용자 접근 불가
revoke all on public.usage_daily from anon, authenticated;
comment on table public.usage_daily is '사용자별 하루 진단 저장 횟수(삭제해도 줄지 않음). 7일 뒤 파기';

create or replace function public.diagnoses_rate_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare used int;
begin
  insert into public.usage_daily as u (user_id, day, n)
  values (new.user_id, (now() at time zone 'Asia/Seoul')::date, 1)
  on conflict (user_id, day) do update set n = u.n + 1
  returning n into used;
  if used > 50 then
    raise exception 'daily diagnosis limit reached' using errcode = 'P0001';
  end if;
  return new;
end $$;

create or replace function public.purge_expired_data()
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.diagnoses where created_at < now() - interval '1 year';
  delete from public.events    where created_at < now() - interval '1 year';
  delete from public.usage_daily where day < current_date - 7;
  delete from auth.users
   where is_anonymous
     and coalesce(last_sign_in_at, created_at) < now() - interval '1 year';
end $$;

-- ④ 사용자가 남기는 diagnose 이벤트는 정해진 항목만, 1KB 이하
drop policy "own diagnose event insert" on public.events;
create policy "own diagnose event insert" on public.events for insert to authenticated with check (
  type = 'diagnose'
  and diagnosis_id is not null
  and pg_column_size(data) <= 1000
  and not exists (
    select 1 from jsonb_object_keys(data) k
    where k <> all (array['item_id','verdict','route','fault_ids','mode','input_kind','age_band','price_source','rule_version'])
  )
  and exists (select 1 from public.diagnoses d where d.id = diagnosis_id and d.user_id = (select auth.uid()))
);

-- ⑥ 국가번호(+82) 형식 전화번호도 가림
create or replace function public.mask_contact_info(t text)
returns text language sql immutable set search_path = '' as $$
  select regexp_replace(
           regexp_replace(
             regexp_replace(t, '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '[이메일 가림]', 'g'),
             '\+?82[ .-]?\(?0?\)?\d{1,2}[ .)-]?\d{3,4}[ .-]?\d{4}', '[전화번호 가림]', 'g'),
           '0\d{1,2}[ .-]?\d{3,4}[ .-]?\d{4}', '[전화번호 가림]', 'g')
$$;

-- ⑧ 앞으로 public에 만드는 테이블·시퀀스는 기본으로 anon·authenticated 권한 없음 (필요할 때 명시적으로 grant)
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
