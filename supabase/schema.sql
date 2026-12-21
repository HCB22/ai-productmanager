-- 고칠지도 Supabase 스키마 (Day 04)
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
create policy "own feedback update" on public.feedback for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own feedback delete" on public.feedback for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.diagnoses, public.feedback from anon;
grant select, insert, delete on public.diagnoses to authenticated;
grant select, insert, update, delete on public.feedback to authenticated;
