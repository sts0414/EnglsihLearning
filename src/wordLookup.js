// 檢查單字是否已在內建字庫（TSL、BSL、大考字）裡，新增自訂單字時用來擋重複
import allWords from './data/words.json'

// 比對用：忽略大小寫、前後空白、多個空白
export function normalizeWord(s) {
  return s.trim().toLowerCase().replace(/\s+/g, ' ')
}

const builtInIndex = new Map(allWords.map((w) => [normalizeWord(w.word), w]))

// 有就回傳內建單字資料，沒有回傳 undefined
export function findBuiltInWord(word) {
  return builtInIndex.get(normalizeWord(word))
}

