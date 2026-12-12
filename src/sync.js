// 雲端同步：登入後把本機資料和 Supabase 合併（較新的修改勝出）
import { supabase } from './supabase.js'
import { load, save } from './storage.js'
import { loadAllCustomWords, saveAllCustomWords } from './customWords.js'
import { mergeById } from './merge.js'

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
  deleted: r.deleted,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})

async function syncWords() {
  const { data, error } = await supabase.from('custom_words').select('*')
  if (error) throw error
  const { merged, toPush } = mergeById(loadAllCustomWords(), data.map(fromRow))
  if (toPush.length) {
    const { error: upErr } = await supabase.from('custom_words').upsert(toPush.map(toRow))
    if (upErr) throw upErr
  }
  saveAllCustomWords(merged)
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
        await Promise.all([syncWords(), syncGoal()])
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
