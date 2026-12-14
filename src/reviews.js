// 單字卡複習進度：存在 localStorage 的 el:reviews（以卡片 id 為 key）
import { load, save } from './storage.js'
// 完整題庫由 scripts/build-words.mjs 產生（TSL 1.2 + BSL 1.20 + 大考 Level 3–6 + ECDICT）
import allWords from './data/words.json'
// 手寫例句（以單字為 key）
import examples from './data/examples.json'
import { loadCustomWords } from './customWords.js'

const KEY = 'reviews'

export function loadReviews() {
  return load(KEY, {})
}
export function saveReviews(map) {
  save(KEY, map)
}
export function saveReview(state) {
  const all = loadReviews()
  all[state.id] = state
  saveReviews(all)
}

// 更新某張卡的額外欄位（想了解、AI 例句…），會跟著複習進度同步到雲端
export function updateReview(id, patch) {
  const all = loadReviews()
  const cur = all[id] || { id, interval: 0, ease: 2.5, reps: 0, lapses: 0, due: null, firstSeen: null }
  all[id] = { ...cur, ...patch, updatedAt: new Date().toISOString() }
  saveReviews(all)
}

// 標記／取消「已熟記」：已熟記的卡不會再進入複習
export function setMastered(id, mastered) {
  const all = loadReviews()
  const cur = all[id] || { id, interval: 0, ease: 2.5, reps: 0, lapses: 0, due: null, firstSeen: null }
  all[id] = { ...cur, mastered, updatedAt: new Date().toISOString() }
  saveReviews(all)
}

// 標記／取消「看過了」：只有看過了的新字才會進入每日複習（存在複習狀態裡，會同步到雲端）
export function setSeen(id, seen) {
  updateReview(id, seen ? { seen: true, seenAt: new Date().toISOString() } : { seen: false })
}

// 例句已產生（或本來就有例句）的字，自動取消「想了解」標記；回傳是否有改動
// 用新的 updatedAt 寫入，同步時才會蓋過雲端與其他裝置上較舊的標記
export function clearAnsweredWants() {
  const all = loadReviews()
  const wanted = Object.values(all).filter((r) => r.want)
  if (!wanted.length) return false
  const hasExample = new Set(loadCards().filter((w) => w.example).map((w) => w.id))
  const now = new Date().toISOString()
  let changed = false
  for (const r of wanted) {
    if (!hasExample.has(r.id)) continue
    all[r.id] = { ...r, want: false, updatedAt: now }
    changed = true
  }
  if (changed) saveReviews(all)
  return changed
}

export function isMastered(reviews, id) {
  return !!reviews[id]?.mastered
}

// 所有可複習的卡片：內建單字 id 為 "w:單字"，自訂單字 id 為 "c:uuid"
// examples.json 的例句也是 Claude 寫的，同樣標「AI」
const builtInBase = allWords.map((w) => ({
  ...w,
  ...(examples[w.word] && { ...examples[w.word], aiExample: true }),
  id: `w:${w.word.toLowerCase()}`,
  source: 'builtin',
}))

// 「想了解」由 Claude 產生的例句（同步時從雲端 word_examples 下載），補在沒有例句的字上
function withAiExample(w, ai) {
  if (w.example) return w
  const e = ai[w.word.toLowerCase()]
  return e ? { ...w, example: e.example, exampleZh: e.exampleZh, aiExample: true } : w
}

// 大考字表的字在網站上視同「自訂」（我的單字本），不分級別
const isCeec = (w) => w.list === 'CEEC' || !!w.ceec

// 單字的來源標籤，例如「TSL・BSL・自訂」
export function listLabel(w) {
  if (w.source !== 'builtin') return w.list
  const parts = [w.list === 'CEEC' ? '自訂' : w.list]
  if (w.bsl) parts.push('BSL')
  if (w.ceec && w.list !== 'CEEC') parts.push('自訂')
  return parts.join('・')
}

// 是否符合篩選：TSL / BSL（含同時在 TSL 的字）/ 自訂（我的單字本＋大考字表，含已在 TSL、BSL 的字）
export function matchesList(w, list) {
  if (list === 'BSL') return w.list === 'BSL' || !!w.bsl
  if (list === '自訂') return w.list === '自訂' || isCeec(w)
  return w.list === list
}

// source：all / custom（我的單字本＋大考字表）/ TSL / BSL
export function loadCards(source = 'all') {
  const ai = load('wordExamples', {})
  const custom = loadCustomWords().map((w) =>
    withAiExample({ ...w, id: `c:${w.id}`, source: 'custom', list: '自訂' }, ai),
  )
  const builtIn = builtInBase.map((w) => withAiExample(w, ai))
  if (source === 'custom') return [...custom, ...builtIn.filter(isCeec)]
  const tsl = builtIn.filter((w) => w.list === 'TSL')
  const bslOnly = builtIn.filter((w) => w.list === 'BSL')
  if (source !== 'all') return builtIn.filter((w) => matchesList(w, source))
  // 「全部」時 TSL（多益字）、BSL（商業字）、大考字依頻率交錯排列，自己打的字放最前面
  const ceec = builtIn.filter((w) => w.list === 'CEEC')
  const mixed = []
  for (let i = 0; i < Math.max(tsl.length, bslOnly.length, ceec.length); i++) {
    if (tsl[i]) mixed.push(tsl[i])
    if (bslOnly[i]) mixed.push(bslOnly[i])
    if (ceec[i]) mixed.push(ceec[i])
  }
  return [...custom, ...mixed]
}
