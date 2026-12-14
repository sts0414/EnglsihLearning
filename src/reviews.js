// 單字卡複習進度：存在 localStorage 的 el:reviews（以卡片 id 為 key）
import { load, save } from './storage.js'
// 完整題庫由 scripts/build-words.mjs 產生（NGSL 1.2 + TSL 1.2 + BSL 1.20 + ECDICT）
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

export function isMastered(reviews, id) {
  return !!reviews[id]?.mastered
}

// 所有可複習的卡片：內建單字 id 為 "w:單字"，自訂單字 id 為 "c:uuid"
const builtInBase = allWords.map((w) => ({
  ...w,
  ...examples[w.word],
  id: `w:${w.word.toLowerCase()}`,
  source: 'builtin',
}))

// 「想了解」由 Claude 產生的例句（同步時從雲端 word_examples 下載），補在沒有例句的字上
function withAiExample(w, ai) {
  if (w.example) return w
  const e = ai[w.word.toLowerCase()]
  return e ? { ...w, example: e.example, exampleZh: e.exampleZh, aiExample: true } : w
}

// source：all / custom / TSL / NGSL / BSL（BSL 含同時在 TSL 裡的字）
export function loadCards(source = 'all') {
  const ai = load('wordExamples', {})
  const custom = loadCustomWords().map((w) =>
    withAiExample({ ...w, id: `c:${w.id}`, source: 'custom', list: '自訂' }, ai),
  )
  if (source === 'custom') return custom
  const builtIn = builtInBase.map((w) => withAiExample(w, ai))
  const tsl = builtIn.filter((w) => w.list === 'TSL')
  const ngsl = builtIn.filter((w) => w.list === 'NGSL')
  const bslOnly = builtIn.filter((w) => w.list === 'BSL')
  if (source === 'TSL') return tsl
  if (source === 'NGSL') return ngsl
  if (source === 'BSL') return builtIn.filter((w) => w.list === 'BSL' || w.bsl)
  // 「全部」時 TSL（多益字）、NGSL（常用字）、BSL（商業字）依頻率交錯排列，新卡才不會一直是 the、be、and
  const mixed = []
  for (let i = 0; i < Math.max(tsl.length, ngsl.length, bslOnly.length); i++) {
    if (tsl[i]) mixed.push(tsl[i])
    if (ngsl[i]) mixed.push(ngsl[i])
    if (bslOnly[i]) mixed.push(bslOnly[i])
  }
  return [...custom, ...mixed]
}
