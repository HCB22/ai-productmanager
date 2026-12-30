-- ───────── 2026-12-30 새 제품 가격 (docs/14_data-collection.md) ─────────
-- 국가데이터처 온라인 수집 가격(data.go.kr 15080757)을 하루 한 번 받아 물건마다 한 줄만 둬요. 진단 화면의 "예시 가격" 대신 써요.
create table public.market_prices (
  item       text primary key check (item ~ '^[a-z_]{1,30}$'),   -- faults.ts의 물건 ID. 고유 키라 다시 받아도 한 줄
  price_date date not null,                                       -- 가격을 잰 날 (자료가 열흘쯤 늦게 나와요)
  products   int  not null check (products >= 50),                -- 계산에 쓴 상품 수. 적으면 저장하지 않음
  price_min  int  not null check (price_min >= 1000),             -- 가운데 절반(25~75%)의 범위
  price_max  int  not null check (price_max <= 10000000),
  updated_at timestamptz not null default now(),
  check (price_max >= price_min)
);
comment on table public.market_prices is '물건별 온라인 판매 가격의 가운데 절반. 상품 이름은 저장하지 않음. 누구나 읽고 서버만 씀';
alter table public.market_prices enable row level security;
revoke all on public.market_prices from anon, authenticated;
grant select on public.market_prices to anon, authenticated;
create policy "anyone reads prices" on public.market_prices for select to anon, authenticated using (true);

insert into public.collect_sources (id, name, enabled, every_hours) values ('price_online', '새 제품 가격 (국가데이터처)', true, 24);

-- 저장 함수에 가격 자료를 더함. 나머지는 20261229와 같아요
create or replace function public.collect_save(p_run bigint, p_rows jsonb, p_next_page int, p_stats jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare src text; ins int := 0; upd int := 0; n int := jsonb_array_length(p_rows);
begin
  select source_id into src from public.collect_runs where id = p_run and status = 'running' for update;
  if src is null then raise exception 'run % is not running', p_run; end if;

  if src like 'page\_%' then
    with w as (
      insert into public.watched_pages as t (source_id, url, fingerprint, amounts)
      select src, url, fingerprint, amounts from jsonb_to_recordset(p_rows) as x(url text, fingerprint text, amounts int)
      on conflict (source_id) do update set url = excluded.url, fingerprint = excluded.fingerprint, amounts = excluded.amounts, changed_at = now()
        where t.fingerprint <> excluded.fingerprint
      returning (xmax = 0) as is_new)
    select count(*) filter (where is_new), count(*) filter (where not is_new) into ins, upd from w;
    update public.watched_pages set checked_at = now() where source_id = src;
  elsif src = 'price_online' then
    with w as (
      insert into public.market_prices as t (item, price_date, products, price_min, price_max)
      select item, price_date, products, price_min, price_max from jsonb_to_recordset(p_rows) as x(item text, price_date date, products int, price_min int, price_max int)
      on conflict (item) do update set price_date = excluded.price_date, products = excluded.products, price_min = excluded.price_min, price_max = excluded.price_max, updated_at = now()
        where excluded.price_date >= t.price_date   -- 더 오래된 자료로 덮지 않아요
          and (t.price_date, t.products, t.price_min, t.price_max) is distinct from (excluded.price_date, excluded.products, excluded.price_min, excluded.price_max)
      returning (xmax = 0) as is_new)
    select count(*) filter (where is_new), count(*) filter (where not is_new) into ins, upd from w;
  else
    raise exception '저장할 곳을 모르는 자료예요: %', src;
  end if;

  update public.collect_sources set next_page = greatest(1, p_next_page) where id = src;
  update public.collect_runs set status = 'success', finished_at = clock_timestamp(), inserted = ins, updated = upd, unchanged = n - ins - upd,
    http_calls = (p_stats->>'http_calls')::int, retries = (p_stats->>'retries')::int, fetched = (p_stats->>'fetched')::int,
    rejected = (p_stats->>'rejected')::int, http_status = (p_stats->>'http_status')::int
   where id = p_run;
  return jsonb_build_object('inserted', ins, 'updated', upd, 'unchanged', n - ins - upd);
end $$;
