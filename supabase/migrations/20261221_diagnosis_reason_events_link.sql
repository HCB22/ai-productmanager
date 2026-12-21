-- 고칠지도: DB 설계 리뷰 반영 (2026-12-21)
-- ① 진단 근거 저장 ② 진단 → 이벤트 연결 순서 ③ 결론 재현용 값. 기존 행은 그대로 두고 열만 더한다.

-- ① 왜 그 결론인지: AI(또는 데모 규칙)가 고른 고장 후보와 수리처
alter table public.diagnoses
  add column fault_ids text[] not null default '{}'
    check (cardinality(fault_ids) <= 5),
  add column route text
    check (route in ('service_center','local_shop','diy')),
-- ③ 결론(verdict) 재현: 새 제품 가격 범위와 출처, 소유 형태, 규칙 버전
  add column new_price_min int check (new_price_min >= 0),
  add column new_price_max int check (new_price_max >= 0),
  add column price_source text check (price_source in ('user','ai','table')),
  add column ownership text not null default 'own'
    check (ownership in ('own','rental_option','rental_sub')),
  add column rule_version text check (char_length(rule_version) <= 20),
  add constraint diagnoses_new_price_range_chk
    check (new_price_min is null or new_price_max is null or new_price_min <= new_price_max);

comment on column public.diagnoses.fault_ids is '고장 후보 ID (app/src/data/faults.ts, 가능성 높은 순). 한 번 쓴 ID는 바꾸거나 지우지 않음';
comment on column public.diagnoses.route is '추천 수리처: service_center | local_shop | diy';
comment on column public.diagnoses.new_price_min is '결론 계산에 쓴 새 제품 가격 하한(원)';
comment on column public.diagnoses.new_price_max is '결론 계산에 쓴 새 제품 가격 상한(원)';
comment on column public.diagnoses.price_source is '새 제품 가격 출처: user(직접 입력) | ai(사진 추정) | table(평균표)';
comment on column public.diagnoses.ownership is '소유 형태: own | rental_option(월세 옵션) | rental_sub(렌탈·구독)';
comment on column public.diagnoses.rule_version is '결론 규칙 버전 (app/src/lib/verdict.ts RULE_VERSION)';
comment on column public.diagnoses.item is '품목 ID (app/src/data/faults.ts ITEMS). category는 코드가 item에서 정해 저장. 한 번 쓴 ID는 바꾸거나 지우지 않음';
comment on column public.diagnoses.brand is '브랜드 ID (app/src/data/repair-links.ts). 한 번 쓴 ID는 바꾸거나 지우지 않음';

-- ② 진단 → 이벤트 순서: 브라우저가 진단 UUID를 먼저 만들고, 진단을 저장한 "다음에" 그 ID로 diagnose 이벤트를 남긴다.
--    로그인 사용자는 "내 진단"에 대한 diagnose 이벤트 1건만 등록할 수 있다(조회는 불가).
--    저장에 실패한 진단은 서버(service role)가 diagnosis_id 없이 남긴다.
alter table public.events
  add constraint events_data_size_chk check (pg_column_size(data) <= 4000);
create unique index events_one_diagnose_per_diagnosis
  on public.events (diagnosis_id) where type = 'diagnose';

grant insert on public.events to authenticated;
create policy "own diagnose event insert" on public.events for insert to authenticated with check (
  type = 'diagnose'
  and diagnosis_id is not null
  and exists (select 1 from public.diagnoses d where d.id = diagnosis_id and d.user_id = (select auth.uid()))
);
comment on table public.events is '지표 이벤트. user_id·사진·증상 원문 없음. 조회는 service role만, 로그인 사용자는 내 진단의 diagnose 이벤트만 등록. 👍/👎 집계 기준은 feedback 테이블. 보유 1년';
