-- 고칠지도: 개인정보 수집·이용 동의 기록 (2026-12-21)
-- 동의 항목: history_storage = 진단 기록을 서버에 1년 보관 ("지난 진단 다시 보기"). 선택 동의 — 거부해도 진단은 그대로 사용.
-- 개인정보는 더 받지 않는다: 익명 user_id, 동의 항목·버전·시각만.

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
