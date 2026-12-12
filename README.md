# 多益單字練習（個人英文學習網站）

Vite + React 靜態網站，部署在 Netlify。

## 本機執行

```bash
npm install
npm run dev      # 開發模式，打開 http://localhost:5173
npm run build    # 產生 dist/（Netlify 用的就是這個）
npm run preview  # 預覽 build 後的結果
```

## 目錄

- `src/App.jsx`：導覽列與頁面切換
- `src/components/`：各頁面元件
- `src/data/words.sample.json`：示範單字（之後由合併腳本產生完整題庫）
- `src/storage.js`：localStorage 讀寫
- `src/supabase.js`、`src/sync.js`：Supabase 登入與雲端同步（沒設定環境變數時自動停用）
- `supabase/schema.sql`：雲端資料表與權限規則
- `netlify.toml`：Netlify 建置設定

## 雲端同步

設定步驟見 [docs/supabase-setup.md](docs/supabase-setup.md)。

## 資料來源與授權

- NGSL 1.2、TSL 1.2：Browne, C., Culligan, B. & Phillips, J.，CC BY-SA 4.0
- 中文釋義：ECDICT（MIT）
- 本站與 ETS 無關，不使用官方試題或市售書籍內容。
