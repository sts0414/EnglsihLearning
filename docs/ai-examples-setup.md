# AI 例句（想了解）設定步驟

在單字列表按「☆ 想了解」時，網站會透過 Netlify Function 呼叫 Claude 產生一句多益情境例句和中文翻譯。
每個字只會產生一次，結果存在複習進度裡並同步到雲端。

## 1. 申請 Anthropic API key

1. 到 https://console.anthropic.com 註冊或登入（這是 Claude 開發者後台，和 claude.ai 的帳號不同）。
2. **Billing** → 加值（最低 5 美元）。建議同時在 **Limits** 設定每月花費上限，例如 5 美元。
3. **API Keys** → **Create Key**，名稱填 `englishlearning-netlify`，複製 `sk-ant-` 開頭的金鑰（只會顯示一次）。

> 金鑰不要貼到聊天室、GitHub 或任何網頁原始碼裡，只放在下一步的 Netlify 環境變數。

## 2. 放到 Netlify 環境變數

Netlify → 你的網站 → **Site configuration** → **Environment variables** → **Add a variable**：

| Key | Value | 備註 |
|---|---|---|
| `ANTHROPIC_API_KEY` | 剛剛複製的金鑰 | Scopes 只勾 **Functions**，並勾選 **Contains secret values** |
| `AI_DAILY_LIMIT` | `30` | 選填：每人每天最多產生幾個例句 |
| `CLAUDE_MODEL` | `claude-haiku-5-5` | 選填：想省錢時再設定，預設是 `claude-opus-5-5` |

## 3. 建立使用紀錄資料表

Supabase → **SQL Editor** → 貼上 `supabase/003_ai_requests.sql` → **Run**。

## 4. 重新部署

合併 PR 後 Netlify 會自動部署；如果是先合併才設定環境變數，到 **Deploys** → **Trigger deploy** 重新部署一次。

## 費用（2026-12 價格）

- **Claude**：每產生一個例句，`claude-opus-5-5` 約 0.005～0.015 美元（約新台幣 0.2～0.5 元）；改用 `claude-haiku-5-5` 約 0.0005 美元以下。每天 30 個字、用一個月，Opus 約 5～13 美元，Haiku 約 0.5 美元以下。
- **Netlify**：Function 每次執行約幾秒，按運算時間扣點（10 credits / GB-hour），每天 30 次一個月大約 10～15 credits，免費方案每月 300 credits。Deploy Preview 不扣點，正式部署每次 15 credits。

## 本機測試

`npm run dev` 不會執行 Function。要在本機試 AI 例句：

```bash
npx netlify-cli dev   # 會讀取 Netlify 上的環境變數
```
