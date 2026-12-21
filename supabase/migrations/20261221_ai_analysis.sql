-- ───────── 2026-12-21 AI 사진 분석 (OpenRouter 무료 모델) ─────────
-- 사진은 DB에 저장하지 않아요. 여기서는 ① AI 분석 동의(국외 이전 동의)와 ② 하루 사용 횟수만 다뤄요.

-- 1) 동의 목적에 'ai_analysis'(사진·증상을 국외 AI로 보내 분석) 추가
alter table public.consents drop constraint consents_purpose_check;
alter table public.consents add constraint consents_purpose_check
  check (purpose in ('history_storage', 'ai_analysis'));

-- 2) 하루 사용 횟수 (KST 날짜 × 익명 사용자). 무료 모델은 OpenRouter 계정 전체가 하루 50번이라 서비스 전체 상한도 둬요.
create table public.ai_usage (
  day     date not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  n       int  not null default 0 check (n >= 0),
  primary key (day, user_id)
);
comment on table public.ai_usage is 'AI 분석 하루 사용 횟수. 사진·증상 없음. 30일 뒤 자동 삭제. 사용자 삭제 시 함께 삭제';
alter table public.ai_usage enable row level security;   -- 정책 없음 = 화면에서 직접 읽기·쓰기 불가
revoke all on public.ai_usage from anon, authenticated;

-- 3) 한 번 쓸 때마다 부르는 함수 (Edge Function이 사용자 토큰으로 호출).
--    동의가 없으면 'no_consent', 한 사람 하루 5번을 넘으면 'user_limit', 서비스 전체 하루 40번을 넘으면 'global_limit'.
--    상한을 바꾸려면 아래 숫자 두 개만 고쳐 다시 실행하세요 (OpenRouter에 10크레딧 이상 충전하면 무료 모델 하루 1,000번).
create or replace function public.ai_quota_take()
returns text language plpgsql security definer set search_path = '' as $$
declare
  uid   uuid := auth.uid();
  d     date := (now() at time zone 'Asia/Seoul')::date;
  per_user constant int := 5;
  per_day  constant int := 40;
  used  int;
  total int;
begin
  if uid is null then return 'no_user'; end if;
  if not exists (select 1 from public.consents c
                  where c.user_id = uid and c.purpose = 'ai_analysis' and c.withdrawn_at is null) then
    return 'no_consent';
  end if;
  perform pg_advisory_xact_lock(hashtext('ai_quota'));   -- 동시에 눌러도 상한을 넘지 않게
  select coalesce(sum(n), 0) into total from public.ai_usage where day = d;
  if total >= per_day then return 'global_limit'; end if;
  select n into used from public.ai_usage where day = d and user_id = uid;
  if coalesce(used, 0) >= per_user then return 'user_limit'; end if;
  insert into public.ai_usage (day, user_id, n) values (d, uid, 1)
    on conflict (day, user_id) do update set n = public.ai_usage.n + 1;
  delete from public.ai_usage where day < d - 30;
  return 'ok';
end $$;
revoke all on function public.ai_quota_take() from public, anon;
grant execute on function public.ai_quota_take() to authenticated;
