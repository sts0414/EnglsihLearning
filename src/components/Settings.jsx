import { useState } from 'react'
import { loadSettings, updateSettings } from '../settings.js'
import { loadReviews } from '../reviews.js'

export default function Settings() {
  const [settings, setSettings] = useState(loadSettings)
  const masteredCount = Object.values(loadReviews()).filter((r) => r?.mastered).length

  return (
    <section>
      <h2>設定</h2>
      <div className="card setting-row">
        <label className="switch-label">
          <span>
            <strong>單字列表顯示已熟記的字</strong>
            <span className="hint">
              目前有 {masteredCount} 個已熟記。關閉時單字列表不會出現這些字；選「已熟記」分類時仍可查看、取消標記。
            </span>
          </span>
          <input
            type="checkbox"
            className="switch"
            checked={settings.showMastered}
            onChange={(e) => setSettings(updateSettings({ showMastered: e.target.checked }))}
          />
        </label>
      </div>
      <div className="card setting-row">
        <label className="switch-label">
          <span>
            <strong>複習時自動發音</strong>
            <span className="hint">
              開啟後，複習時會自動念出英文單字（看中文作答和填空題會等答完才念）。關閉時只有按 🔊 或點例句才會出聲。
            </span>
          </span>
          <input
            type="checkbox"
            className="switch"
            checked={settings.autoSpeak}
            onChange={(e) => setSettings(updateSettings({ autoSpeak: e.target.checked }))}
          />
        </label>
      </div>
      <p className="hint">設定只存在這支手機（這個瀏覽器），不會同步到其他裝置。</p>
    </section>
  )
}
