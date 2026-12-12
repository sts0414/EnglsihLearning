// 單字卡複習進度：存在 localStorage 的 el:reviews（以卡片 id 為 key）
import { load, save } from './storage.js'
import sampleWords from './data/words.sample.json'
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
export function loadCards(source = 'all') {
  const builtIn = sampleWords.map((w) => ({ ...w, id: `w:${w.word.toLowerCase()}`, source: 'builtin' }))
  const custom = loadCustomWords().map((w) => ({ ...w, id: `c:${w.id}`, source: 'custom', list: '自訂' }))
  if (source === 'custom') return custom
  if (source === 'builtin') return builtIn
  return [...custom, ...builtIn]
}
