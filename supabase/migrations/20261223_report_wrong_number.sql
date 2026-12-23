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
