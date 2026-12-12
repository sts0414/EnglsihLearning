-- 在 Supabase 後台 SQL Editor 貼上整份執行一次即可
-- 每個使用者只能讀寫自己的資料（Row Level Security）
-- 2026 年起新建的 Supabase 專案不會自動開放新資料表給 API，所以每個表都要 grant 給 authenticated

-- 自訂單字
create table if not exists public.custom_words (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  word text not null,
  pos text not null default '',
  zh text not null,
  example text not null default '',
  deleted boolean not null default false,       -- 軟刪除，讓其他裝置也知道這個字被刪了
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists custom_words_user_idx on public.custom_words (user_id);

alter table public.custom_words enable row level security;
grant select, insert, update, delete on public.custom_words to authenticated;

drop policy if exists "own words" on public.custom_words;
create policy "own words" on public.custom_words
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 個人設定（目標分數、考試日期；之後的學習進度也放這裡）
create table if not exists public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  goal jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_settings enable row level security;
grant select, insert, update, delete on public.user_settings to authenticated;

drop policy if exists "own settings" on public.user_settings;
create policy "own settings" on public.user_settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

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

-- 例句和單字綁在一起（不分使用者），同一個字只需要產生一次
create table if not exists public.word_examples (
  word text primary key,                 -- 小寫英文單字
  example text not null,
  example_zh text not null,
  created_at timestamptz not null default now()
);

alter table public.word_examples enable row level security;
-- 登入的使用者只能讀；寫入只透過 Supabase 後台或連接器（不開放給網站）
grant select on public.word_examples to authenticated;

drop policy if exists "read examples" on public.word_examples;
create policy "read examples" on public.word_examples
  for select to authenticated using (true);

-- 給 Claude 專案用的清單：被標記「想了解」、還沒有例句的單字（含自訂單字）
-- 這個 view 會跨使用者讀資料，所以不開放給網站使用
create or replace view public.wanted_words as
select distinct
  lower(coalesce(cw.word, substring(rs.card_id from 3))) as word,
  coalesce(cw.zh, '') as custom_zh
from public.review_states rs
left join public.custom_words cw
  on rs.card_id = 'c:' || cw.id::text and cw.user_id = rs.user_id
where (rs.state ->> 'want')::boolean is true
  and not exists (
    select 1 from public.word_examples we
    where we.word = lower(coalesce(cw.word, substring(rs.card_id from 3)))
  );
revoke all on public.wanted_words from anon, authenticated;
