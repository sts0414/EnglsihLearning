-- AI 例句的使用紀錄（用來限制每人每天的次數）。重複執行也沒關係
create table if not exists public.ai_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_id text not null default '',
  word text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists ai_requests_user_time_idx on public.ai_requests (user_id, created_at);

alter table public.ai_requests enable row level security;
-- 只能新增、查看自己的紀錄（不能修改或刪除，避免繞過每日上限）
grant select, insert on public.ai_requests to authenticated;

drop policy if exists "own ai requests read" on public.ai_requests;
create policy "own ai requests read" on public.ai_requests
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "own ai requests insert" on public.ai_requests;
create policy "own ai requests insert" on public.ai_requests
  for insert to authenticated with check ((select auth.uid()) = user_id);
