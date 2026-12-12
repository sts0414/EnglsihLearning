// 使用者自訂單字：存在 localStorage 的 el:customWords
import { load, save } from './storage.js'

const KEY = 'customWords'

export function loadCustomWords() {
  return load(KEY, [])
}

export function saveCustomWords(words) {
  save(KEY, words)
}

export function newId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
}
