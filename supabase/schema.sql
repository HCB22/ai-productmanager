-- 고칠지도 Supabase 스키마 (Day 04, 12-21 DB·개인정보 점검 반영) — 실제 프로젝트 gochiljido와 같은 최종 상태
-- 사진·위치는 저장하지 않고, 진단 결과 텍스트와 👍/👎만 저장한다.
-- 로그인 화면 없이 Supabase 익명 로그인(Authentication > Allow anonymous sign-ins)을 쓰고,
-- RLS로 자기 user_id 행만 읽고 쓰게 한다.

create table public.diagnoses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category text not null check (category in ('appliance','clothing')),
  item text not null check (char_length(item) between 1 and 40),        -- 품목 ID (예: kettle)
  brand text check (char_length(brand) <= 40),                           -- 브랜드 ID, 모르면 null
  symptom text not null check (char_length(symptom) between 1 and 200),
  age text not null default '1to3' check (age in ('lt1','1to3','3to5','gt5')),
  verdict text not null check (verdict in ('repair','diy','replace','consider')),
  repair_min int check (repair_min >= 0),
  repair_max int check (repair_max >= 0),
  created_at timestamptz not null default now()
);
create index diagnoses_user_created_idx on public.diagnoses (user_id, created_at desc);

create table public.feedback (
  diagnosis_id uuid primary key references public.diagnoses(id) on delete cascade, -- 진단 1건에 피드백 1건
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  helpful boolean not null,                                                      -- 👍 true / 👎 false
  updated_at timestamptz not null default now()
);
create index feedback_user_idx on public.feedback (user_id);

alter table public.diagnoses enable row level security;
alter table public.feedback enable row level security;

create policy "own diagnoses select" on public.diagnoses for select to authenticated using ((select auth.uid()) = user_id);
create policy "own diagnoses insert" on public.diagnoses for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own diagnoses delete" on public.diagnoses for delete to authenticated using ((select auth.uid()) = user_id);

create policy "own feedback select" on public.feedback for select to authenticated using ((select auth.uid()) = user_id);
create policy "own feedback insert" on public.feedback for insert to authenticated with check (
  (select auth.uid()) = user_id
  and exists (select 1 from public.diagnoses d where d.id = diagnosis_id and d.user_id = (select auth.uid()))
);
-- (수정 정책은 아래 2026-12-21 후속에서 진단 소유 확인을 넣어 다시 만든다)
create policy "own feedback update" on public.feedback for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own feedback delete" on public.feedback for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.diagnoses, public.feedback from anon;
grant select, insert, delete on public.diagnoses to authenticated;
grant select, insert, update, delete on public.feedback to authenticated;  -- update는 👍/👎 바꾸기(upsert)에 필요

-- ───────── 2026-12-21 DB·개인정보 점검 반영 (docs/08_db-privacy-checklist.md) ─────────

-- 1) 무결성: 수리비 범위가 뒤집히지 않게
alter table public.diagnoses
  add constraint diagnoses_repair_range_chk
  check (repair_min is null or repair_max is null or repair_min <= repair_max);

-- 2) 최소 수집: 증상 칸에 실수로 적은 전화번호·이메일은 저장 전에 가린다
create or replace function public.mask_contact_info(t text)
returns text language sql immutable set search_path = '' as $$
  select regexp_replace(
           regexp_replace(t, '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '[이메일 가림]', 'g'),
           '0\d{1,2}[ .-]?\d{3,4}[ .-]?\d{4}', '[전화번호 가림]', 'g')
$$;

create or replace function public.diagnoses_before_write()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.symptom := public.mask_contact_info(new.symptom);
  return new;
end $$;

create trigger diagnoses_mask_contact
  before insert or update of symptom on public.diagnoses
  for each row execute function public.diagnoses_before_write();

-- 3) 갱신 규칙: feedback.updated_at은 DB가 직접 채운다 (클라이언트 시각을 믿지 않음)
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger feedback_touch_updated_at
  before insert or update on public.feedback
  for each row execute function public.touch_updated_at();

-- 4) 지표용 events: 개인 식별 정보 없음(user_id 없음), 서버(service role)만 쓴다
create table if not exists public.events (
  id bigint generated always as identity primary key,
  type text not null check (type in ('diagnose','helpful','next_action','share','wrong_number','quote_check')),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  diagnosis_id uuid references public.diagnoses(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists events_type_created_idx on public.events (type, created_at desc);
create index if not exists events_diagnosis_idx on public.events (diagnosis_id) where diagnosis_id is not null;
alter table public.events enable row level security;  -- 정책 없음 = anon·authenticated 접근 불가
revoke all on public.events from anon, authenticated;

-- 5) 보유기간과 파기: 진단 기록·이벤트 1년, 1년 동안 쓰지 않은 익명 계정은 계정째 삭제(cascade로 기록도 삭제)
create or replace function public.purge_expired_data()
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.diagnoses where created_at < now() - interval '1 year';
  delete from public.events    where created_at < now() - interval '1 year';
  delete from auth.users
   where is_anonymous
     and coalesce(last_sign_in_at, created_at) < now() - interval '1 year';
end $$;
revoke all on function public.purge_expired_data() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('purge-expired-data', '0 18 * * *', 'select public.purge_expired_data()');  -- 매일 03:00 KST

-- 6) 테이블 정의서를 DB 안에도 남긴다
comment on table  public.diagnoses is '진단 기록. 개인정보: 익명 user_id(기기 식별). 목적: 지난 진단 다시 보기. 보유: 1년 또는 사용자 삭제 시 즉시';
comment on column public.diagnoses.symptom is '증상(200자). 전화번호·이메일은 트리거가 가림';
comment on column public.diagnoses.repair_min is '예상 수리비 하한(원, KRW)';
comment on column public.diagnoses.repair_max is '예상 수리비 상한(원, KRW)';
comment on table  public.feedback  is '진단 1건당 👍/👎 1개. 목적: 결정 도움 비율 지표. 진단 삭제 시 함께 삭제';
comment on table  public.events    is '지표 이벤트. user_id·사진·증상 원문 없음. service role만 접근. 보유 1년';

-- ───────── 2026-12-21 DB 점검 후속 (저장 횟수 제한, 권한 회수, 피드백 수정 정책) ─────────
-- 1) 한 사용자당 24시간 진단 저장 50건까지 (봇 대량 저장으로 무료 용량이 차는 것 방지)
create or replace function public.diagnoses_rate_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.diagnoses
       where user_id = new.user_id and created_at > now() - interval '24 hours') >= 50 then
    raise exception 'daily diagnosis limit reached' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.diagnoses_rate_limit() from public, anon, authenticated;

create trigger diagnoses_rate_limit
  before insert on public.diagnoses
  for each row execute function public.diagnoses_rate_limit();

-- 2) 로그인 사용자 권한은 앱이 쓰는 것만 남긴다
revoke update, truncate, references, trigger on public.diagnoses from authenticated;
revoke truncate, references, trigger on public.feedback from authenticated;

-- 3) 👍/👎 수정할 때도 "그 진단이 내 것인지" 확인
drop policy "own feedback update" on public.feedback;
create policy "own feedback update" on public.feedback for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.diagnoses d where d.id = diagnosis_id and d.user_id = (select auth.uid()))
  );

-- ───────── 2026-12-21 DB 설계 리뷰 반영 (진단 근거, 결론 재현 값, 진단→이벤트 순서) ─────────

-- ① 왜 그 결론인지: AI(또는 데모 규칙)가 고른 고장 후보와 수리처
alter table public.diagnoses
  add column fault_ids text[] not null default '{}'
    check (cardinality(fault_ids) <= 5),
  add column route text
    check (route in ('service_center','local_shop','diy')),
-- ③ 결론(verdict) 재현: 새 제품 가격 범위와 출처, 소유 형태, 규칙 버전
  add column new_price_min int check (new_price_min >= 0),
  add column new_price_max int check (new_price_max >= 0),
  add column price_source text check (price_source in ('user','ai','table')),
  add column ownership text not null default 'own'
    check (ownership in ('own','rental_option','rental_sub')),
  add column rule_version text check (char_length(rule_version) <= 20),
  add constraint diagnoses_new_price_range_chk
    check (new_price_min is null or new_price_max is null or new_price_min <= new_price_max);

comment on column public.diagnoses.fault_ids is '고장 후보 ID (app/src/data/faults.ts, 가능성 높은 순). 한 번 쓴 ID는 바꾸거나 지우지 않음';
comment on column public.diagnoses.route is '추천 수리처: service_center | local_shop | diy';
comment on column public.diagnoses.new_price_min is '결론 계산에 쓴 새 제품 가격 하한(원)';
comment on column public.diagnoses.new_price_max is '결론 계산에 쓴 새 제품 가격 상한(원)';
comment on column public.diagnoses.price_source is '새 제품 가격 출처: user(직접 입력) | ai(사진 추정) | table(평균표)';
comment on column public.diagnoses.ownership is '소유 형태: own | rental_option(월세 옵션) | rental_sub(렌탈·구독)';
comment on column public.diagnoses.rule_version is '결론 규칙 버전 (app/src/lib/verdict.ts RULE_VERSION)';
comment on column public.diagnoses.item is '품목 ID (app/src/data/faults.ts ITEMS). category는 코드가 item에서 정해 저장. 한 번 쓴 ID는 바꾸거나 지우지 않음';
comment on column public.diagnoses.brand is '브랜드 ID (app/src/data/repair-links.ts). 한 번 쓴 ID는 바꾸거나 지우지 않음';

-- ② 진단 → 이벤트 순서: 브라우저가 진단 UUID를 먼저 만들고, 진단을 저장한 "다음에" 그 ID로 diagnose 이벤트를 남긴다.
--    로그인 사용자는 "내 진단"에 대한 diagnose 이벤트 1건만 등록할 수 있다(조회는 불가).
--    저장에 실패한 진단은 서버(service role)가 diagnosis_id 없이 남긴다.
alter table public.events
  add constraint events_data_size_chk check (pg_column_size(data) <= 4000);
create unique index events_one_diagnose_per_diagnosis
  on public.events (diagnosis_id) where type = 'diagnose';

grant insert on public.events to authenticated;
create policy "own diagnose event insert" on public.events for insert to authenticated with check (
  type = 'diagnose'
  and diagnosis_id is not null
  and exists (select 1 from public.diagnoses d where d.id = diagnosis_id and d.user_id = (select auth.uid()))
);
comment on table public.events is '지표 이벤트. user_id·사진·증상 원문 없음. 조회는 service role만, 로그인 사용자는 내 진단의 diagnose 이벤트만 등록. 👍/👎 집계 기준은 feedback 테이블. 보유 1년';

-- ───────── 2026-12-21 2차 점검 반영 (시각 고정, 지워도 줄지 않는 하루 카운터, 이벤트 항목 제한, +82 가림, 기본 권한 닫기) ─────────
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

-- ───────── 2026-12-21 개인정보 수집·이용 동의 기록 (consents) ─────────

create table public.consents (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  purpose text not null check (purpose in ('history_storage')),
  version text not null check (char_length(version) between 1 and 20),
  agreed_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  primary key (user_id, purpose, version)
);
comment on table public.consents is '수집·이용 동의 이력. 동의·철회 시각은 DB가 정함. 사용자 삭제 시 함께 삭제';

-- 시각은 DB가 정한다: 철회 요청이면 withdrawn_at = now(), 다시 동의(철회 없음)면 agreed_at = now()
create or replace function public.consents_before_write()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.withdrawn_at is null then
    new.agreed_at := now();
  else
    new.withdrawn_at := now();
    if tg_op = 'UPDATE' then new.agreed_at := old.agreed_at; end if;
  end if;
  return new;
end $$;
create trigger consents_set_times
  before insert or update on public.consents
  for each row execute function public.consents_before_write();

alter table public.consents enable row level security;
revoke all on public.consents from anon, authenticated;
grant select, insert, update on public.consents to authenticated;
create policy "own consents select" on public.consents for select to authenticated using ((select auth.uid()) = user_id);
create policy "own consents insert" on public.consents for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own consents update" on public.consents for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- 동의가 살아 있는 사용자만 진단을 서버에 저장할 수 있다
drop policy "own diagnoses insert" on public.diagnoses;
create policy "own diagnoses insert" on public.diagnoses for insert to authenticated with check (
  (select auth.uid()) = user_id
  and exists (select 1 from public.consents c
              where c.user_id = (select auth.uid()) and c.purpose = 'history_storage' and c.withdrawn_at is null)
);

-- ───────── 2026-12-21 닉네임(profiles) + 익명 계정 스스로 삭제 ─────────

create table public.profiles (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  nickname   text not null check (
    char_length(nickname) between 2 and 12
    and nickname = btrim(nickname)
    and nickname !~ '[@<>/\\]'                                              -- 이메일·태그·주소 모양 막기
    and nickname !~* '(https?:|www\.|\.com|\.kr|\.net)'                    -- 링크 막기
    and regexp_replace(nickname, '[^0-9]', '', 'g') !~ '[0-9]{7,}'          -- 숫자 7개 이상(전화번호 등) 막기
    and nickname !~ '[[:cntrl:]]'
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.profiles is '닉네임(화면 인사용 별명, 중복 허용, 로그인 수단 아님). 기록 저장 동의자만. 계정 삭제 시 함께 삭제';

-- 시각은 DB가 정한다
create or replace function public.profiles_before_write()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then new.created_at := now(); else new.created_at := old.created_at; end if;
  new.updated_at := now();
  return new;
end $$;
create trigger profiles_set_times
  before insert or update on public.profiles
  for each row execute function public.profiles_before_write();

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
create policy "own profile select" on public.profiles for select to authenticated using ((select auth.uid()) = user_id);
-- 등록·수정은 "기록 저장 동의"가 살아 있을 때만
create policy "own profile insert" on public.profiles for insert to authenticated with check (
  (select auth.uid()) = user_id
  and exists (select 1 from public.consents c
              where c.user_id = (select auth.uid()) and c.purpose = 'history_storage' and c.withdrawn_at is null)
);
create policy "own profile update" on public.profiles for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.consents c
                where c.user_id = (select auth.uid()) and c.purpose = 'history_storage' and c.withdrawn_at is null)
  );

-- 익명 계정 스스로 삭제: 동의 철회("기록 저장 없이") 때 호출. 내 계정 1개만, 익명 계정만 지울 수 있어요.
-- auth.users를 지우면 diagnoses·feedback·consents·profiles·usage_daily가 함께 지워지고, events는 diagnosis_id만 비워져요(개인 식별 정보 없음).
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.users u where u.id = uid and u.is_anonymous) then
    raise exception 'only anonymous accounts can be deleted here' using errcode = '42501';
  end if;
  delete from auth.users where id = uid;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
-- ───────── 2026-12-21 AI 사진 분석 (12-22부터 Google Gemini 무료 등급 먼저, 예비 OpenRouter 무료 모델) ─────────
-- 사진은 DB에 저장하지 않아요. 여기서는 ① AI 분석 동의(국외 이전 동의)와 ② 하루 사용 횟수만 다뤄요.

-- 1) 동의 목적에 'ai_analysis'(사진·증상을 국외 AI로 보내 분석) 추가
alter table public.consents drop constraint consents_purpose_check;
alter table public.consents add constraint consents_purpose_check
  check (purpose in ('history_storage', 'ai_analysis'));

-- 2) 하루 사용 횟수 (KST 날짜 × 익명 사용자). 무료 등급은 계정(Gemini는 Google Cloud 프로젝트) 전체 하루 한도가 있어서 서비스 전체 상한도 둬요. 실패한 호출도 세요.
create table public.ai_usage (
  day     date not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  n       int  not null default 0 check (n >= 0),
  primary key (day, user_id)
);
comment on table public.ai_usage is 'AI 분석 하루 사용 횟수. 사진·증상 없음. 30일 뒤 자동 삭제. 사용자 삭제 시 함께 삭제';
alter table public.ai_usage enable row level security;   -- 정책 없음 = 화면에서 직접 읽기·쓰기 불가
revoke all on public.ai_usage from anon, authenticated;

-- 3) 한 번 쓸 때마다 부르는 함수 (Edge Function이 사용자 토큰으로 호출).
--    동의가 없으면 'no_consent', 한 사람 하루 5번을 넘으면 'user_limit', 서비스 전체 하루 40번을 넘으면 'global_limit'.
--    상한을 바꾸려면 아래 숫자 두 개만 고쳐 다시 실행하세요 (Gemini 무료 한도는 aistudio.google.com/rate-limit 에서 확인. 유료 등급으로 바꾸면 더 올려도 돼요).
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
  select coalesce(sum(n), 0) into total from public.ai_usage where day = d;
  if total >= per_day then return 'global_limit'; end if;
  select n into used from public.ai_usage where day = d and user_id = uid;
  if coalesce(used, 0) >= per_user then return 'user_limit'; end if;
  insert into public.ai_usage (day, user_id, n) values (d, uid, 1)
    on conflict (day, user_id) do update set n = public.ai_usage.n + 1;
  delete from public.ai_usage where day < d - 30;
  return 'ok';
end $$;
revoke all on function public.ai_quota_take() from public, anon;
grant execute on function public.ai_quota_take() to authenticated;

-- ───────── 2026-12-22 익명 계정 자동 삭제 = 마지막 사용(로그인 연장 포함) 후 1년 ─────────
create or replace function public.purge_expired_data()
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.diagnoses where created_at < now() - interval '1 year';
  delete from public.events    where created_at < now() - interval '1 year';
  delete from public.usage_daily where day < current_date - 7;
  delete from auth.users
   where is_anonymous
     and greatest(created_at, last_sign_in_at, updated_at) < now() - interval '1 year';
end $$;
revoke all on function public.purge_expired_data() from public, anon, authenticated;

-- ───────── 2026-12-23 AI가 실패하면 하루 횟수 돌려주기 ─────────
-- 전에는 AI가 바쁘거나 늦어서 답을 못 줘도 하루 5번에서 1번이 줄었어요. 이제 Edge Function(ai-diagnose)이 실패를 확인하면 돌려줘요.
-- 돌려주는 것도 한 사람 하루 5번까지: AI가 계속 실패할 때 끝없이 다시 보내 무료 한도를 다 쓰는 것을 막아요.
alter table public.ai_usage add column refunds int not null default 0 check (refunds >= 0);
comment on column public.ai_usage.refunds is 'AI가 실패해서 돌려준 횟수 (하루 5번까지)';

-- 서버(service role)만 부를 수 있어요. 사용자가 직접 부르면 자기 횟수를 되돌릴 수 있으니까요.
create or replace function public.ai_quota_refund(p_user uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.ai_usage set n = n - 1, refunds = refunds + 1
   where day = (now() at time zone 'Asia/Seoul')::date and user_id = p_user and n > 0 and refunds < 5;
  return found;
end $$;
revoke all on function public.ai_quota_refund(uuid) from public, anon, authenticated;
grant execute on function public.ai_quota_refund(uuid) to service_role;

-- ───────── 2026-12-23 "전화번호가 틀렸어요" 신고 받기 ─────────
-- 전에는 시험판에서 눌러도 고맙다는 글만 나오고 아무것도 보내지 않았어요.
-- 로그인(익명 계정)이나 기록 저장 동의가 없어도 신고할 수 있게 anon도 부를 수 있는 함수로 받아요. 누가 보냈는지는 남기지 않아요.
-- 받는 것은 물건 ID와 회사 ID 모양의 짧은 글자뿐이고, 서비스 전체 하루 100건까지만 받아요(도배 방지).
create or replace function public.report_wrong_number(p_item text, p_value text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_item is null or p_item !~ '^[a-z_]{1,40}$' or p_value is null or p_value !~ '^[a-z_]{1,40}$' then return false; end if;
  perform pg_advisory_xact_lock(hashtext('wrong_number'));   -- 동시에 눌러도 상한을 넘지 않게
  if (select count(*) from public.events
       where type = 'wrong_number' and created_at > now() - interval '24 hours') >= 100 then return false; end if;
  insert into public.events (type, data) values ('wrong_number', jsonb_build_object('item_id', p_item, 'value', p_value));
  return true;
end $$;
revoke all on function public.report_wrong_number(text, text) from public;
grant execute on function public.report_wrong_number(text, text) to anon, authenticated;

-- ───────── 2026-12-28 다른 팀용 API 하루 호출 횟수 ─────────
-- 접근 키를 받은 팀들이 우리 Gemini·카카오 사용량을 다 쓰지 않게 하루 상한을 둬요. 누가 불렀는지, 무엇을 보냈는지는 남기지 않아요.
create table public.partner_usage (
  day date not null,
  api text not null check (api in ('diagnose', 'centers')),
  n   int  not null default 0 check (n >= 0),
  primary key (day, api)
);
comment on table public.partner_usage is '다른 팀용 API 하루 호출 횟수(모든 팀 합계). 개인정보 없음. 30일 뒤 자동 삭제';
alter table public.partner_usage enable row level security;   -- 정책 없음 = 화면에서 직접 읽기·쓰기 불가
revoke all on public.partner_usage from anon, authenticated;

-- 횟수가 남았으면 하나 쓰고 true. 상한을 바꾸려면 아래 숫자만 고쳐 다시 실행하세요.
create or replace function public.partner_quota_take(p_api text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  d   date := (now() at time zone 'Asia/Seoul')::date;
  cap int  := case p_api when 'diagnose' then 20 when 'centers' then 200 end;
begin
  if cap is null then return false; end if;
  delete from public.partner_usage where day < d - 30;
  insert into public.partner_usage as u (day, api, n) values (d, p_api, 1)
    on conflict (day, api) do update set n = u.n + 1 where u.n < cap;
  return found;
end $$;
revoke all on function public.partner_quota_take(text) from public, anon, authenticated;
grant execute on function public.partner_quota_take(text) to service_role;

-- ───────── 2026-12-28 오늘 남은 AI 진단 횟수 보여 주기 ─────────
-- 진단하기 전에 화면이 물어봐요. 횟수를 세는 표(ai_usage)는 화면에서 직접 읽을 수 없어서 내 숫자 하나만 돌려줘요. 아무것도 바꾸지 않아요.
-- 내 남은 횟수와 서비스 전체 남은 횟수 중 작은 쪽. 숫자 5·40은 ai_quota_take()와 같게 맞춰요.
create or replace function public.ai_quota_left()
returns int language sql stable security definer set search_path = '' as $$
  select case when (select auth.uid()) is null then null else greatest(0, least(
    5  - coalesce(sum(u.n) filter (where u.user_id = (select auth.uid())), 0),
    40 - coalesce(sum(u.n), 0)))::int end
    from public.ai_usage u
   where u.day = (now() at time zone 'Asia/Seoul')::date;
$$;
revoke all on function public.ai_quota_left() from public, anon;
grant execute on function public.ai_quota_left() to authenticated;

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

-- ───────── 2026-12-30 새 제품 가격 (docs/14_data-collection.md) ─────────
-- 국가데이터처 온라인 수집 가격(data.go.kr 15080757)을 하루 한 번 받아 물건마다 한 줄만 둬요. 진단 화면의 "예시 가격" 대신 써요.
create table public.market_prices (
  item       text primary key check (item ~ '^[a-z_]{1,30}$'),   -- faults.ts의 물건 ID. 고유 키라 다시 받아도 한 줄
  price_date date not null,                                       -- 가격을 잰 날 (자료가 열흘쯤 늦게 나와요)
  products   int  not null check (products >= 50),                -- 계산에 쓴 상품 수. 적으면 저장하지 않음
  price_min  int  not null check (price_min >= 1000),             -- 가운데 절반(25~75%)의 범위
  price_max  int  not null check (price_max <= 10000000),
  updated_at timestamptz not null default now(),
  check (price_max >= price_min)
);
comment on table public.market_prices is '물건별 온라인 판매 가격의 가운데 절반. 상품 이름은 저장하지 않음. 누구나 읽고 서버만 씀';
alter table public.market_prices enable row level security;
revoke all on public.market_prices from anon, authenticated;
grant select on public.market_prices to anon, authenticated;
create policy "anyone reads prices" on public.market_prices for select to anon, authenticated using (true);

insert into public.collect_sources (id, name, enabled, every_hours) values ('price_online', '새 제품 가격 (국가데이터처)', true, 24);

-- 저장 함수에 가격 자료를 더함. 나머지는 20261229와 같아요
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
  elsif src = 'price_online' then
    with w as (
      insert into public.market_prices as t (item, price_date, products, price_min, price_max)
      select item, price_date, products, price_min, price_max from jsonb_to_recordset(p_rows) as x(item text, price_date date, products int, price_min int, price_max int)
      on conflict (item) do update set price_date = excluded.price_date, products = excluded.products, price_min = excluded.price_min, price_max = excluded.price_max, updated_at = now()
        where excluded.price_date >= t.price_date   -- 더 오래된 자료로 덮지 않아요
          and (t.price_date, t.products, t.price_min, t.price_max) is distinct from (excluded.price_date, excluded.products, excluded.price_min, excluded.price_max)
      returning (xmax = 0) as is_new)
    select count(*) filter (where is_new), count(*) filter (where not is_new) into ins, upd from w;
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
