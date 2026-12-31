-- ───────── 2026-12-31 RAG 검색: 저장된 벡터의 모델 ID와 차원 확인 (rag/search/README.md) ─────────
-- 검색하기 전에 코드의 모델·차원과 같은지 비교해요. 표와 기존 함수는 바꾸지 않아요. 20261231_rag_search.sql 다음에 실행해요
create or replace function public.rag_index_info()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('model', model, 'dimensions', dims, 'chunks', n)), '[]')
    from (select model, extensions.vector_dims(embedding) dims, count(*) n from public.rag_chunks group by 1, 2) g;
$$;
revoke all on function public.rag_index_info() from public, anon, authenticated;
grant execute on function public.rag_index_info() to service_role;
