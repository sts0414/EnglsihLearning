// Netlify Function：用 Claude 幫單字產生多益風格例句（英文 + 台灣繁體中文翻譯）
// 網址：POST /api/example，需登入（Supabase access token），每人每天有上限
//
// Netlify 環境變數：
//   ANTHROPIC_API_KEY（必填，只放在 Netlify，不會進到前端）
//   VITE_SUPABASE_URL、VITE_SUPABASE_PUBLISHABLE_KEY（和前端共用）
//   CLAUDE_MODEL（選填，預設 claude-opus-5-5）
//   AI_DAILY_LIMIT（選填，每人每天可產生幾次，預設 30）
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@supabase/supabase-js'

const MODEL = process.env.CLAUDE_MODEL || 'claude-opus-5-5'
const DAILY_LIMIT = Number(process.env.AI_DAILY_LIMIT || 30)

const SCHEMA = {
  type: 'object',
  properties: {
    example: { type: 'string', description: 'English example sentence' },
    exampleZh: { type: 'string', description: 'Traditional Chinese (Taiwan) translation' },
  },
  required: ['example', 'exampleZh'],
  additionalProperties: false,
}

const SYSTEM = `You write example sentences for a Taiwanese learner preparing for the TOEIC test.
Given an English word, write ONE natural English sentence (8 to 18 words) that uses the word in a common
workplace or everyday-business situation typical of TOEIC (offices, meetings, travel, shopping, hiring,
shipping, finance). Use the most common TOEIC meaning of the word. Keep the vocabulary around it simple.
Then translate the sentence into natural Traditional Chinese as used in Taiwan (台灣繁體中文用語).
Do not copy sentences from official TOEIC tests or published textbooks; write an original sentence.`

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

export default async (req) => {
  if (req.method !== 'POST') return json(405, { error: '只接受 POST' })

  const url = process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key || !process.env.ANTHROPIC_API_KEY) {
    return json(500, { error: '伺服器尚未設定 ANTHROPIC_API_KEY 或 Supabase 環境變數' })
  }

  // 1. 確認是登入的使用者
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  if (!token) return json(401, { error: '請先登入' })
  const supabase = createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  })
  const { data: userData, error: userErr } = await supabase.auth.getUser(token)
  if (userErr || !userData?.user) return json(401, { error: '登入已過期，請重新登入' })

  // 2. 檢查輸入
  let body
  try {
    body = await req.json()
  } catch {
    return json(400, { error: '格式錯誤' })
  }
  const word = String(body.word || '').trim()
  const zh = String(body.zh || '').slice(0, 120)
  const cardId = String(body.cardId || '').slice(0, 200)
  if (!word || word.length > 60) return json(400, { error: '單字格式不正確' })

  // 3. 每日上限（最近 24 小時）
  const since = new Date(Date.now() - 86400000).toISOString()
  const { count, error: countErr } = await supabase
    .from('ai_requests')
    .select('id', { count: 'exact', head: true })
    .gte('created_at', since)
  if (countErr) return json(500, { error: `資料庫錯誤：${countErr.message}` })
  if (count >= DAILY_LIMIT) {
    return json(429, { error: `今天已產生 ${DAILY_LIMIT} 個例句，明天再來吧` })
  }
  const { error: insErr } = await supabase.from('ai_requests').insert({ card_id: cardId, word })
  if (insErr) return json(500, { error: `資料庫錯誤：${insErr.message}` })

  // 4. 呼叫 Claude
  const client = new Anthropic() // 讀取 ANTHROPIC_API_KEY
  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      // 被安全機制拒絕時，自動改用 Anthropic 建議的備用模型
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: {
        effort: 'low',
        format: { type: 'json_schema', schema: SCHEMA },
      },
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: `Word: ${word}${zh ? `\nMeaning hint (Chinese): ${zh}` : ''}`,
        },
      ],
    })

    if (response.stop_reason === 'refusal') return json(502, { error: '這個字暫時無法產生例句' })
    const text = response.content.find((b) => b.type === 'text')?.text
    const out = JSON.parse(text || '{}')
    if (!out.example || !out.exampleZh) return json(502, { error: '產生失敗，請再試一次' })
    return json(200, { example: out.example, exampleZh: out.exampleZh, remaining: DAILY_LIMIT - count - 1 })
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return json(500, { error: 'ANTHROPIC_API_KEY 不正確' })
    if (e instanceof Anthropic.RateLimitError) return json(429, { error: 'AI 服務忙碌中，請稍後再試' })
    if (e instanceof Anthropic.APIError) return json(502, { error: `AI 服務錯誤（${e.status}）` })
    return json(500, { error: '產生失敗，請再試一次' })
  }
}

export const config = { path: '/api/example' }
