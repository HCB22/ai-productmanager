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
