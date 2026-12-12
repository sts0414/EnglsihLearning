-- 「想了解」的例句：由 Claude 專案產生後寫入，網站只能讀。重複執行也沒關係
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
