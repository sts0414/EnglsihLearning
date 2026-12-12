// 使用者自訂單字：存在 localStorage 的 el:customWords
// 刪除時只標記 deleted，讓雲端同步能把刪除也帶到其他裝置
import { load, save } from './storage.js'

const KEY = 'customWords'

export function loadAllCustomWords() {
  return load(KEY, []).map((w) => ({ ...w, updatedAt: w.updatedAt || w.createdAt }))
}

export function saveAllCustomWords(words) {
  save(KEY, words)
}

// 畫面上要顯示的（排除已刪除）
export function loadCustomWords() {
  return loadAllCustomWords().filter((w) => !w.deleted)
}

export function newId() {
  return globalThis.crypto?.randomUUID?.() ?? fallbackUuid()
}

// 雲端欄位是 uuid，舊瀏覽器沒有 randomUUID 時自己產生
function fallbackUuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}
