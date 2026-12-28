-- ───────── 2026-12-28 다른 팀용 API 하루 호출 횟수 ─────────
-- 접근 키를 받은 팀들이 우리 Gemini·카카오 사용량을 다 쓰지 않게 하루 상한을 둬요. 누가 불렀는지, 무엇을 보냈는지는 남기지 않아요.
create table public.partner_usage (
  day date not null,
  api text not null check (api in ('diagnose', 'centers')),
  n   int  not null default 0 check (n >= 0),
  primary key (day, api)
);
comment on table public.partner_usage is '다른 팀용 API 하루 호출 횟수(모든 팀 합계). 개인정보 없음. 30일 뒤 자동 삭제';
alter table public.partner_usage enable row level security;   -- 정책 없음 = 화면에서 직접 읽기·쓰기 불가
revoke all on public.partner_usage from anon, authenticated;

-- 횟수가 남았으면 하나 쓰고 true. 상한을 바꾸려면 아래 숫자만 고쳐 다시 실행하세요.
create or replace function public.partner_quota_take(p_api text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  d   date := (now() at time zone 'Asia/Seoul')::date;
  cap int  := case p_api when 'diagnose' then 20 when 'centers' then 200 end;
begin
  if cap is null then return false; end if;
  delete from public.partner_usage where day < d - 30;
  insert into public.partner_usage as u (day, api, n) values (d, p_api, 1)
    on conflict (day, api) do update set n = u.n + 1 where u.n < cap;
  return found;
end $$;
revoke all on function public.partner_quota_take(text) from public, anon, authenticated;
grant execute on function public.partner_quota_take(text) to service_role;
