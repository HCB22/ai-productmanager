-- ───────── 2026-12-31 AI 도우미 하루 횟수 (rag/assistant/README.md) ─────────
-- AI 진단 횟수(ai_usage)와 따로 세요. 도우미에게 물어도 진단 5번은 줄지 않아요. 질문과 답은 저장하지 않아요.
create table public.ask_usage (
  day     date not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  n       int  not null default 0 check (n >= 0),
  refunds int  not null default 0 check (refunds >= 0),
  primary key (day, user_id)
);
comment on table public.ask_usage is 'AI 도우미 하루 사용 횟수. 30일 뒤 삭제. 질문 내용은 없음';
alter table public.ask_usage enable row level security;  -- 정책 없음 = 화면에서 접근 불가
revoke all on public.ask_usage from anon, authenticated;

-- Edge Function이 사용자 토큰으로 불러요. 로그인, AI 동의, 횟수를 한 번에 확인해요.
-- 동의는 v5부터: "결과 화면에서 적은 질문"을 보낸다고 알리기 시작한 버전이에요
create or replace function public.ask_quota_take()
returns text language plpgsql security definer set search_path = '' as $$
declare
  uid   uuid := auth.uid();
  d     date := (now() at time zone 'Asia/Seoul')::date;
  per_user constant int := 10;
  per_day  constant int := 40;
begin
  if uid is null then return 'no_user'; end if;
  if not exists (select 1 from public.consents c where c.user_id = uid and c.purpose = 'ai_analysis' and c.withdrawn_at is null
                    and substring(c.version from '^v([0-9]+)$')::int >= 5) then return 'no_consent'; end if;
  perform pg_advisory_xact_lock(hashtext('ask_quota'));   -- 동시에 눌러도 상한을 넘지 않게
  if (select coalesce(sum(n), 0) from public.ask_usage where day = d) >= per_day then return 'global_limit'; end if;
  if (select coalesce(sum(n), 0) from public.ask_usage where day = d and user_id = uid) >= per_user then return 'user_limit'; end if;
  insert into public.ask_usage (day, user_id, n) values (d, uid, 1) on conflict (day, user_id) do update set n = public.ask_usage.n + 1;
  delete from public.ask_usage where day < d - 30;
  return 'ok';
end $$;
revoke all on function public.ask_quota_take() from public, anon;
grant execute on function public.ask_quota_take() to authenticated;

-- AI가 답하지 못하면 돌려줘요 (서버만, 한 사람 하루 10번까지)
create or replace function public.ask_quota_refund(p_user uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.ask_usage set n = n - 1, refunds = refunds + 1
   where day = (now() at time zone 'Asia/Seoul')::date and user_id = p_user and n > 0 and refunds < 10;
  return found;
end $$;
revoke all on function public.ask_quota_refund(uuid) from public, anon, authenticated;
grant execute on function public.ask_quota_refund(uuid) to service_role;
