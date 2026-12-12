import { createClient } from '@supabase/supabase-js'

// 金鑰從環境變數讀取（本機放 .env.local，線上放 Netlify 環境變數）
// publishable key 本來就是設計給前端用的公開金鑰，資料安全靠資料表的 RLS 規則保護
const url = import.meta.env.VITE_SUPABASE_URL
const key =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY

// 沒設定時為 null，網站照常運作，只是不同步
// flowType 'implicit'：登入連結在手機上用別的瀏覽器打開也能登入
export const supabase =
  url && key ? createClient(url, key, { auth: { flowType: 'implicit' } }) : null
