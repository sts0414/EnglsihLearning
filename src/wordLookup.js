// 檢查單字是否已在內建字庫（TSL、BSL、大考字）裡，新增自訂單字時用來擋重複
import allWords from './data/words.json'

// 比對用：忽略大小寫、前後空白、多個空白
export function normalizeWord(s) {
  return s.trim().toLowerCase().replace(/\s+/g, ' ')
}

// 字族裡的衍生字也算（例如 accountable 併在 account 的字卡），headWord 是主卡的字
const builtInIndex = new Map(
  allWords.flatMap((w) => [
    ...(w.family || []).filter((m) => !m.own).map((m) => [normalizeWord(m.word), { ...m, headWord: w.word }]),
    [normalizeWord(w.word), w],
  ]),
)

// 有就回傳內建單字資料，沒有回傳 undefined
export function findBuiltInWord(word) {
  return builtInIndex.get(normalizeWord(word))
}

