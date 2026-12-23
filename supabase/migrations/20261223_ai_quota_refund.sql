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
