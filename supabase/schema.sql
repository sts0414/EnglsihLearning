-- 在 Supabase 後台 SQL Editor 貼上整份執行一次即可
-- 每個使用者只能讀寫自己的資料（Row Level Security）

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

drop policy if exists "own settings" on public.user_settings;
create policy "own settings" on public.user_settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
