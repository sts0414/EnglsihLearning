// 雲端同步：登入後把本機資料和 Supabase 合併（較新的修改勝出）
import { supabase } from './supabase.js'
import { load, save } from './storage.js'
import { loadAllCustomWords, saveAllCustomWords } from './customWords.js'
import { mergeById } from './merge.js'
import { clearAnsweredWants, loadReviews, migrateFamilyReviews, saveReviews } from './reviews.js'

// ---- 同步狀態（給畫面顯示用）----
let state = { status: supabase ? 'signed-out' : 'off', lastSynced: null, error: '' }
const listeners = new Set()

function setState(patch) {
  state = { ...state, ...patch }
  listeners.forEach((fn) => fn(state))
}
export const getSyncState = () => state
export function subscribeSync(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

// ---- 欄位轉換 ----
const toRow = (w) => ({
  id: w.id,
  word: w.word,
  pos: w.pos || '',
  zh: w.zh,
  example: w.example || '',
  example_zh: w.exampleZh || '',
  deleted: !!w.deleted,
  created_at: w.createdAt,
  updated_at: w.updatedAt,
})
const fromRow = (r) => ({
  id: r.id,
  word: r.word,
  pos: r.pos,
  zh: r.zh,
  example: r.example,
  exampleZh: r.example_zh || '',
  deleted: r.deleted,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})

// Supabase 一次最多回傳 1000 筆，分頁抓完
async function fetchAll(table, columns = '*') {
  const rows = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select(columns).range(from, from + 999)
    if (error) throw error
    rows.push(...data)
    if (data.length < 1000) return rows
  }
}

async function upsertChunks(table, rows, options) {
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await supabase.from(table).upsert(rows.slice(i, i + 500), options)
    if (error) throw error
  }
}

async function syncWords() {
  const data = await fetchAll('custom_words')
  const { merged, toPush } = mergeById(loadAllCustomWords(), data.map(fromRow))
  if (toPush.length) await upsertChunks('custom_words', toPush.map(toRow))
  saveAllCustomWords(merged)
}

// 「想了解」的例句（由 Claude 專案寫入 word_examples，網站只讀）
async function syncExamples() {
  const data = await fetchAll('word_examples', 'word, example, example_zh')
  save('wordExamples', Object.fromEntries(data.map((r) => [r.word, { example: r.example, exampleZh: r.example_zh }])))
}

// 單字卡複習進度：每張卡一列，較新的 updatedAt 勝出
async function syncReviews(userId) {
  const data = await fetchAll('review_states', 'card_id, state, updated_at')
  const remote = data.map((r) => ({ ...r.state, id: r.card_id, updatedAt: r.updated_at }))
  const { merged, toPush } = mergeById(Object.values(loadReviews()), remote)
  if (toPush.length) {
    await upsertChunks(
      'review_states',
      toPush.map((s) => ({ user_id: userId, card_id: s.id, state: s, updated_at: s.updatedAt })),
      { onConflict: 'user_id,card_id' },
    )
  }
  saveReviews(Object.fromEntries(merged.map((s) => [s.id, s])))
}

async function syncGoal() {
  const { data, error } = await supabase.from('user_settings').select('goal, updated_at').maybeSingle()
  if (error) throw error
  const local = load('goal', null)
  const localTime = Date.parse(local?.updatedAt || 0) || 0
  const remoteTime = data ? Date.parse(data.updated_at) : 0
  if (local && localTime > remoteTime) {
    const { error: upErr } = await supabase
      .from('user_settings')
      .upsert({ goal: local, updated_at: local.updatedAt || new Date().toISOString() })
    if (upErr) throw upErr
  } else if (data) {
    save('goal', { ...data.goal, updatedAt: data.updated_at })
  }
}

let running = null
let again = false

// 執行一次完整同步；同步中又被呼叫時，結束後再跑一次
export async function syncNow() {
  if (!supabase) return
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    do {
      again = false
      const { data } = await supabase.auth.getSession()
      if (!data.session) {
        setState({ status: 'signed-out' })
        return
      }
      setState({ status: 'syncing', error: '' })
      try {
        await Promise.all([syncWords(), syncGoal(), syncReviews(data.session.user.id)])
        // 例句表還沒建立時不影響其他同步
        await syncExamples().catch(() => {})
        // 已經有例句的字自動取消「想了解」；有改到就再同步一次，把取消送上雲端
        if (clearAnsweredWants()) again = true
        // 雲端下載到舊的衍生字進度時，交給字族主卡
        if (migrateFamilyReviews()) again = true
        setState({ status: 'synced', lastSynced: new Date() })
        window.dispatchEvent(new Event('el:synced'))
      } catch (e) {
        setState({ status: navigator.onLine ? 'error' : 'offline', error: e.message || String(e) })
      }
    } while (again)
  })()
  try {
    await running
  } finally {
    running = null
  }
}

// 本機資料變動後呼叫：稍等一下再同步，避免連續輸入時一直送出
let timer
export function scheduleSync() {
  if (!supabase) return
  clearTimeout(timer)
  timer = setTimeout(syncNow, 1000)
}

// 啟動：登入狀態改變、回到網頁、恢復網路時自動同步
export function startAutoSync() {
  if (!supabase) return () => {}
  const { data } = supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') setState({ status: 'signed-out', lastSynced: null })
    else if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') setTimeout(syncNow, 0)
  })
  const onVisible = () => document.visibilityState === 'visible' && syncNow()
  document.addEventListener('visibilitychange', onVisible)
  window.addEventListener('online', syncNow)
  return () => {
    data.subscription.unsubscribe()
    document.removeEventListener('visibilitychange', onVisible)
    window.removeEventListener('online', syncNow)
  }
}
