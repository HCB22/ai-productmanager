-- 고칠지도: 닉네임(profiles) + 익명 계정 스스로 삭제 (2026-12-21)
-- 로그인은 그대로 Supabase 익명 로그인(UUID). 닉네임은 화면 인사용 별명일 뿐, 로그인 수단이 아니에요(비밀번호 없음).
-- 서버에는 "기록 저장"에 동의한 사람의 닉네임만 저장해요. 실명·전화번호·이메일처럼 보이는 값은 DB가 거부해요.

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
