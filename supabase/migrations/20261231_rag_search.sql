-- ───────── 2026-12-31 RAG 검색 (rag/search/README.md) ─────────
-- 질문 → Edge Function rag-search → gemini-embedding-2(768차원) → rag_search()로 가까운 청크 찾기.
-- 기존 표와 함수는 바꾸지 않아요. 벡터 차원은 vector(768) 칸이, 모델은 model 칸이 지켜요.

create extension if not exists vector with schema extensions;

create table public.rag_documents (
  id      text primary key,
  title   text not null,
  source  text not null,
  version text not null,
  access  text not null check (access in ('public','operator'))
);
comment on table public.rag_documents is 'RAG 지식 문서. rag/knowledge.json에서 옴. 서버만 읽고 씀';

create table public.rag_chunks (
  id          text primary key,
  document_id text not null references public.rag_documents(id) on delete cascade,
  heading     text not null,
  content     text not null,
  status      text not null check (status in ('confirmed','partial','needs_check')),
  needs_check jsonb not null default '[]',
  sources     jsonb not null default '[]',
  hash        text not null,                       -- 임베딩한 글의 지문. 같으면 다시 만들지 않음
  model       text not null,                       -- 벡터를 만든 모델. 다른 모델끼리는 비교하지 않음
  embedding   extensions.vector(768) not null,
  updated_at  timestamptz not null default now()
);
comment on table public.rag_chunks is '검색되는 조각과 벡터. 수백 개까지는 모두 비교해도 빨라서 벡터 색인은 두지 않음';
create index on public.rag_chunks (document_id);

alter table public.rag_documents enable row level security;  -- 정책 없음 = 화면에서 접근 불가
alter table public.rag_chunks    enable row level security;
revoke all on public.rag_documents, public.rag_chunks from anon, authenticated;

-- 이미 만든 벡터의 지문: { 청크 ID: 지문 }
create or replace function public.rag_hashes(p_model text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(id, hash), '{}') from public.rag_chunks where model = p_model;
$$;

-- 지식베이스 전체를 한 번에 바꿔 넣기. embedding이 null이면 같은 모델로 만든 예전 벡터를 써요. 목록에 없는 것은 지워요
create or replace function public.rag_save(p_model text, p_documents jsonb, p_chunks jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare n_saved int; n_removed int;
begin
  if jsonb_array_length(p_documents) = 0 or jsonb_array_length(p_chunks) = 0 then raise exception '저장할 자료가 비어 있어요'; end if;
  insert into public.rag_documents (id, title, source, version, access)
    select id, title, source, version, access from jsonb_to_recordset(p_documents) as d(id text, title text, source text, version text, access text)
    on conflict (id) do update set title = excluded.title, source = excluded.source, version = excluded.version, access = excluded.access;
  insert into public.rag_chunks (id, document_id, heading, content, status, needs_check, sources, hash, model, embedding)
    select c.id, c.document_id, c.heading, c.content, c.status, c.needs_check, c.sources, c.hash, p_model, coalesce(c.embedding::extensions.vector(768), old.embedding)
      from jsonb_to_recordset(p_chunks) as c(id text, document_id text, heading text, content text, status text, needs_check jsonb, sources jsonb, hash text, embedding text)
      left join public.rag_chunks old on old.id = c.id and old.model = p_model and old.hash = c.hash
    on conflict (id) do update set document_id = excluded.document_id, heading = excluded.heading, content = excluded.content, status = excluded.status, needs_check = excluded.needs_check,
      sources = excluded.sources, hash = excluded.hash, model = excluded.model, embedding = excluded.embedding, updated_at = now();
  get diagnostics n_saved = row_count;
  delete from public.rag_chunks where id not in (select x->>'id' from jsonb_array_elements(p_chunks) x);
  get diagnostics n_removed = row_count;
  delete from public.rag_documents where id not in (select x->>'id' from jsonb_array_elements(p_documents) x);
  return jsonb_build_object('saved', n_saved, 'removed', n_removed);
end $$;

-- 가까운 청크 찾기. score는 코사인 유사도(1에 가까울수록 비슷함). 권한은 순위를 매기기 전에 걸러요
create or replace function public.rag_search(p_model text, p_embedding text, p_access text[], p_limit int)
returns table (chunk_id text, document_id text, document_title text, heading text, content text, source text, sources jsonb, status text, needs_check jsonb, score float8)
language sql stable security definer set search_path = '' as $$
  select c.id, d.id, d.title, c.heading, c.content, d.source, c.sources, c.status, c.needs_check, 1 - (c.embedding operator(extensions.<=>) p_embedding::extensions.vector(768))
    from public.rag_chunks c join public.rag_documents d on d.id = c.document_id
   where c.model = p_model and d.access = any(p_access)
   order by c.embedding operator(extensions.<=>) p_embedding::extensions.vector(768), c.id
   limit least(greatest(p_limit, 1), 20);
$$;

-- 함수를 부를 때 쓰는 비밀 값. DB가 만들어 Vault에 넣어서 아무도 옮겨 적지 않아도 돼요
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'rag_secret') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'rag_secret', 'RAG 검색 호출용 (DB가 만든 값)');
  end if;
end $$;
create or replace function public.rag_secret_ok(p_secret text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select sha256(convert_to(p_secret, 'UTF8')) = sha256(convert_to(s.decrypted_secret, 'UTF8'))
                     from vault.decrypted_secrets s where s.name = 'rag_secret'), false);
$$;

-- SQL Editor에서 부르기: select public.rag_invoke('{"action":"index"}'); 답은 net._http_response에 와요
create or replace function public.rag_invoke(p_body jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare k text;
begin
  select decrypted_secret into k from vault.decrypted_secrets where name = 'rag_secret';
  if k is null then raise exception 'Vault에 rag_secret이 없어요'; end if;
  return net.http_post(url := 'https://mxyagiomvtgwhjmnpfuq.supabase.co/functions/v1/rag-search', body := p_body,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-rag-secret', k), timeout_milliseconds := 60000);
end $$;

-- 서버만 쓰는 함수: 화면에서 부르지 못하게
revoke all on function public.rag_hashes(text), public.rag_save(text, jsonb, jsonb), public.rag_search(text, text, text[], int), public.rag_secret_ok(text), public.rag_invoke(jsonb) from public, anon, authenticated;
grant execute on function public.rag_hashes(text), public.rag_save(text, jsonb, jsonb), public.rag_search(text, text, text[], int), public.rag_secret_ok(text) to service_role;
