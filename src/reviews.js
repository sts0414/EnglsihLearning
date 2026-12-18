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
  // 字族裡的衍生字有例句時也算（它們已併進主卡，例句顯示在字族區塊）
  const hasExample = new Set(
    loadCards().flatMap((w) => [
      ...(w.example ? [w.id] : []),
      ...mergedFamily(w).filter((m) => m.example).map((m) => `w:${m.word.toLowerCase()}`),
    ]),
  )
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
// 同字族的衍生字（名詞、形容詞、副詞…）併在主卡的 family 裡，各自不再成卡；
// family 裡 own: true 的字意思差很多、有自己的字卡，只是列在一起方便對照
export const mergedFamily = (w) => (w.family || []).filter((m) => !m.own)
const withBuiltInExample = (w) => ({ ...w, ...(examples[w.word] && { ...examples[w.word], aiExample: true }) })
const builtInBase = allWords.map((w) => ({
  ...withBuiltInExample(w),
  ...(w.family && { family: w.family.map(withBuiltInExample) }),
  id: `w:${w.word.toLowerCase()}`,
  source: 'builtin',
}))

// 「想了解」由 Claude 產生的例句（同步時從雲端 word_examples 下載），補在沒有例句的字上
function withAiExample(w, ai) {
  const family = w.family?.map((m) => withAiExample(m, ai))
  if (family) w = { ...w, family }
  if (w.example) return w
  const e = ai[w.word.toLowerCase()]
  return e ? { ...w, example: e.example, exampleZh: e.exampleZh, aiExample: true } : w
}

// 字族合併前，衍生字各自有卡片（w:accountable…）。主卡還沒有進度時，接手字族裡進度最多的那張；
// 舊紀錄不刪除（雲端也保留），之後要拆回來也找得到。回傳是否有改動
function progressScore(s) {
  if (!s) return -1
  return (s.reps || 0) * 10 + (s.due ? 5 : 0) + (s.mastered ? 3 : 0) + (s.seen ? 1 : 0)
}
export function migrateFamilyReviews() {
  const all = loadReviews()
  const now = new Date().toISOString()
  let changed = false
  for (const w of allWords) {
    if (!w.family) continue
    const id = `w:${w.word.toLowerCase()}`
    const head = all[id]
    if (head?.familyMigrated || head?.due || head?.mastered || head?.seen) continue
    const best = mergedFamily(w)
      .map((m) => all[`w:${m.word.toLowerCase()}`])
      .filter((s) => progressScore(s) > 0)
      .sort((a, b) => progressScore(b) - progressScore(a))[0]
    if (!best) continue
    const { id: fromId, want, ...rest } = best
    all[id] = { ...head, ...rest, id, familyMigrated: fromId, updatedAt: now }
    changed = true
  }
  if (changed) saveReviews(all)
  return changed
}

// 大考字表的字在網站上視同「自訂」（我的單字本），不分級別
const isCeec = (w) => w.list === 'CEEC' || !!w.ceec

// 單字的來源標籤，例如「TSL・BSL・自訂」
// 有字族時合併整個字族的來源（例如主卡是大考字、衍生字在 TSL → 「自訂・TSL・BSL」）
export function listLabel(w) {
  if (w.source !== 'builtin') return w.list
  const parts = []
  for (const x of [w, ...mergedFamily(w)]) {
    parts.push(x.list === 'CEEC' ? '自訂' : x.list)
    if (x.bsl) parts.push('BSL')
    if (x.ceec && x.list !== 'CEEC') parts.push('自訂')
  }
  return [...new Set(parts)].join('・')
}

// 是否符合篩選：TSL / BSL（含同時在 TSL 的字）/ 自訂（我的單字本＋大考字表，含已在 TSL、BSL 的字）
export function matchesList(w, list) {
  // 字族裡任何一個字符合，整張卡就算符合（例如主卡是大考字、衍生字在 TSL）
  if (mergedFamily(w).some((m) => matchesOne({ ...m, source: w.source }, list))) return true
  return matchesOne(w, list)
}
function matchesOne(w, list) {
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
  if (source === 'custom') return [...custom, ...builtIn.filter((w) => matchesList(w, '自訂'))]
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
