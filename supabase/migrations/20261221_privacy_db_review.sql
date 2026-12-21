-- 고칠지도: "DB 테이블 설계와 개인정보 보호" 강의 기준 점검 반영 (2026-12-21)
-- 기존 행은 그대로 두고, 제약·자동 갱신·보유기간·events 테이블만 더한다.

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
