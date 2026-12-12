# Supabase 雲端同步設定步驟

全程用手機或電腦的瀏覽器都可以，大約 10 分鐘。免費方案就夠用。

## 1. 建立 Supabase 專案

1. 打開 https://supabase.com ，按 **Start your project**，用 GitHub 帳號登入最快。
2. 按 **New project**：
   - Name：`englishlearning`（隨意）
   - Database Password：按 Generate 產生，**存到密碼管理器**（網站用不到，但之後管理資料庫會用到）
   - Region：選 **Northeast Asia (Tokyo)**，離台灣最近
3. 按 **Create new project**，等 1～2 分鐘建立完成。

## 2. 建立資料表

1. 左側選單 **SQL Editor** → **New query**。（之後新增功能時若有 `supabase/00X_*.sql`，也照同樣方式執行）
2. 把專案裡 `supabase/schema.sql` 的內容整份貼上，按 **Run**。
3. 看到 `Success. No rows returned` 就完成了。

## 3. 設定登入網址

左側 **Authentication** → **URL Configuration**：

- **Site URL**：填你的 Netlify 網址，例如 `https://sts0414-elearning.netlify.app`
- **Redirect URLs** 按 **Add URL**，加入這兩個：
  - `https://sts0414-elearning.netlify.app/**`
  - `https://*--sts0414-elearning.netlify.app/**`（讓 PR 預覽網址也能登入）
  - 要在本機測試的話再加 `http://localhost:5173/**`

## 4. 複製金鑰

左側 **Project Settings** → **API Keys**（或 Data API），複製：

- **Project URL**：像 `https://abcdefgh.supabase.co`
- **Publishable key**：`sb_publishable_` 開頭（舊專案顯示為 `anon` `public` key，也可以用）

> 這兩個值本來就是給網頁前端用的公開值，資料安全靠第 2 步的 RLS 規則保護。
> **絕對不要**把 `secret` / `service_role` key 放進網站或環境變數。

## 5. 放到 Netlify 環境變數

Netlify 後台 → 你的網站 → **Site configuration** → **Environment variables** → **Add a variable**：

| Key | Value |
|---|---|
| `VITE_SUPABASE_URL` | 第 4 步的 Project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | 第 4 步的 Publishable key |

加完後到 **Deploys** → **Trigger deploy** → **Deploy site** 重新部署一次（環境變數要重新建置才會生效）。

## 6. 本機測試（選做）

```bash
cp .env.example .env.local   # 填入第 4 步的兩個值
npm run dev
```

`.env.local` 已列在 `.gitignore`，不會被上傳到 GitHub。

## 使用方式

1. 打開網站 → 右上角 **登入**（或導覽列的「帳號」）。
2. 輸入 Email → **寄送登入連結**。
3. 到信箱點信裡的連結，會回到網站並自動登入，接著自動同步。
4. 在另一台裝置用同一個 Email 登入，就會看到一樣的單字和目標。

## 注意事項

- 免費方案用 Supabase 內建寄信，每小時能寄的登入信很少（約 2 封），測試時別連按。
- 2026 年 6 月後建立的免費專案不能修改登入信範本，所以信裡只有連結。若想要數字驗證碼，需要另外設定自己的 SMTP（例如 Resend）。
- 免費專案一週沒有任何使用會被暫停，到 Supabase 後台按 Restore 就能恢復，資料不會不見。
