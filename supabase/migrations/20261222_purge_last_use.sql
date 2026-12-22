-- 고칠지도: 익명 계정 자동 삭제를 "마지막 사용 후 1년"으로 바로잡기 (2026-12-22, 4차 점검)
-- Supabase는 로그인을 연장(refresh)해도 auth.users.last_sign_in_at을 바꾸지 않고 updated_at만 바꿔요.
-- 그래서 last_sign_in_at만 보면 계속 쓰는 사람도 "처음 만든 뒤 1년"에 지워졌어요. 셋 중 가장 늦은 시각을 마지막 사용으로 봐요.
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
