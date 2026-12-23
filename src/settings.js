import { load, save } from './storage.js'

// 網站設定：存在這支手機／瀏覽器的 localStorage（el:settings），不會雲端同步
const DEFAULTS = {
  showMastered: false, // 單字列表是否顯示「已熟記」的字（預設隱藏）
  autoSpeak: false, // 複習時是否自動念單字（預設關閉，按 🔊 一律會念）
}

export function loadSettings() {
  return { ...DEFAULTS, ...load('settings', {}) }
}

export function updateSettings(patch) {
  const next = { ...loadSettings(), ...patch }
  save('settings', next)
  return next
}
