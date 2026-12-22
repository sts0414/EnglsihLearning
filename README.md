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
- `src/data/words.json`：完整題庫（TSL 1.2 + BSL 1.20 + 大考 Level 3–6，共 5,530 字；NGSL 常用字太簡單已移除；大考級別存在 `ceec` 欄位；BSL 與 TSL 重複的 576 字標 `bsl: true`），由 `npm run build:words` 產生
- `src/quiz.js`：複習出題（選擇題、填空題）與打字答案比對，測試在 `src/quiz.test.js`（`npm test`）
- `src/data/examples.json`：手寫例句與中文翻譯
- `scripts/build-words.mjs`、`data-src/`：題庫合併腳本與原始單字表
- `src/storage.js`：localStorage 讀寫
- `src/supabase.js`、`src/sync.js`：Supabase 登入與雲端同步（沒設定環境變數時自動停用）
- `supabase/schema.sql`：雲端資料表與權限規則
- `netlify.toml`：Netlify 建置設定

## 重新產生題庫

```bash
curl -L -o data-src/ecdict.csv https://raw.githubusercontent.com/skywind3000/ECDICT/master/ecdict.csv
npm run build:words
```

中文釋義取自 ECDICT 前幾個意思，經 OpenCC 轉為台灣繁體；少數釋義不佳的多益常見字在腳本的 `OVERRIDES` 手動修正。

## 雲端同步

設定步驟見 [docs/supabase-setup.md](docs/supabase-setup.md)。

## 資料來源與授權

- TSL 1.2、BSL 1.20：Browne, C., Culligan, B. & Phillips, J.，CC BY-SA 4.0（https://www.newgeneralservicelist.com/）。`data-src/` 內為原始單字表，`src/data/words.json` 為加上中文釋義的衍生資料，同樣以 CC BY-SA 4.0 分享
- 中文釋義：ECDICT（MIT）
- 本站與 ETS 無關，不使用官方試題或市售書籍內容。
