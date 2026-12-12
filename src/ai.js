// 呼叫 Netlify Function 用 Claude 產生例句（需登入）
import { supabase } from './supabase.js'

export async function requestExample(card) {
  if (!supabase) throw new Error('雲端功能尚未設定')
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error('請先到「帳號」登入，才能用 AI 產生例句')
  const res = await fetch('/api/example', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ word: card.word, zh: card.zh, cardId: card.id }),
  })
  let body = {}
  try {
    body = await res.json()
  } catch {
    // 本機用 npm run dev 時沒有 Function，會拿到非 JSON 回應
  }
  if (!res.ok) throw new Error(body.error || `產生失敗（${res.status}）`)
  return body
}
