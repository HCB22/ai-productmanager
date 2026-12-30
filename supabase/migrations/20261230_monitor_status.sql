-- ───────── 2026-12-30 서비스 모니터링 (docs/15_monitoring.md) ─────────
-- 모니터링 화면(preview/monitor)이 읽는 숫자를 한 번에 돌려줘요. 읽기만 하고 아무것도 바꾸지 않아요.
-- 관리자(collect_admins)만 부를 수 있어요. 누가 썼는지, 무엇을 진단했는지는 돌려주지 않고 날짜별 합계만 줘요.
-- 새 함수 하나만 더해요. 있던 표·함수·정책은 그대로예요. 없애려면: drop function public.monitor_status();
create function public.monitor_status()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare d date := (now() at time zone 'Asia/Seoul')::date;
begin
  if public.collect_admin_id() is null then raise exception 'admin only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'today', d,
    -- 하루 한도는 ai_quota_take()에 적힌 숫자를 그대로 읽어요. 한도를 바꿔도 여기는 고치지 않아도 돼요. 못 읽으면 null
    'limit', (select substring(p.prosrc from 'per_day\s+constant\s+int\s*:=\s*(\d+)')::int from pg_catalog.pg_proc p where p.oid = 'public.ai_quota_take()'::regprocedure),
    -- 오늘과 지난 7일. used = AI가 답한 횟수, failed = 답하지 못해 돌려준 횟수
    'days', (select jsonb_agg(jsonb_build_object('day', g::date, 'used', coalesce(u.used, 0), 'failed', coalesce(u.failed, 0), 'people', coalesce(u.people, 0)) order by g)
      from generate_series(d - 7, d, interval '1 day') g
      left join (select day, sum(n) as used, sum(refunds) as failed, count(*) as people from public.ai_usage where day >= d - 7 group by day) u on u.day = g::date),
    'prices', (select coalesce(jsonb_agg(jsonb_build_object('item', m.item, 'price_date', m.price_date) order by m.item), '[]') from public.market_prices m),
    'price_run', (select jsonb_build_object('enabled', s.enabled,
        'status', r.status, 'error_code', r.error_code, 'hours_ago', round(extract(epoch from now() - r.started_at) / 3600))
      from public.collect_sources s
      left join lateral (select c.status, c.error_code, c.started_at from public.collect_runs c where c.source_id = s.id order by c.started_at desc, c.id desc limit 1) r on true
      where s.id = 'price_online'));
end $$;
revoke all on function public.monitor_status() from public, anon;
grant execute on function public.monitor_status() to authenticated;
