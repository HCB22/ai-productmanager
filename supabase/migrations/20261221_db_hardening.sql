-- 고칠지도: DB 점검 후속 (2026-12-21) — 저장 횟수 제한, 불필요 권한 회수, 피드백 수정 정책 보강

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
