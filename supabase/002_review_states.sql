-- 單字卡複習進度 + 例句中文翻譯欄位（已經跑過 schema.sql 的話，只要再執行這一份；重複執行也沒關係）
create table if not exists public.review_states (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_id text not null,                      -- 內建單字 "w:單字"，自訂單字 "c:uuid"
  state jsonb not null,                       -- interval / ease / reps / lapses / due / firstSeen
  updated_at timestamptz not null default now(),
  primary key (user_id, card_id)
);

alter table public.review_states enable row level security;
grant select, insert, update, delete on public.review_states to authenticated;

drop policy if exists "own reviews" on public.review_states;
create policy "own reviews" on public.review_states
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 例句中文翻譯欄位（2026-12 新增）
alter table public.custom_words add column if not exists example_zh text not null default '';
