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
