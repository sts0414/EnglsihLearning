import { useEffect, useState } from 'react'
import { load, save } from '../storage.js'
import { scheduleSync } from '../sync.js'

// 計算距離考試還有幾天（以當地日期計）
function daysUntil(dateStr) {
  if (!dateStr) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const exam = new Date(dateStr + 'T00:00:00')
  return Math.round((exam - today) / 86400000)
}

export default function Home({ onStart, onAddWords }) {
  const [goal, setGoal] = useState(() => load('goal', { score: '', examDate: '' }))

  // 雲端同步完成後重新讀取
  useEffect(() => {
    const reload = () => setGoal(load('goal', { score: '', examDate: '' }))
    window.addEventListener('el:synced', reload)
    return () => window.removeEventListener('el:synced', reload)
  }, [])

  function update(field, value) {
    const next = { ...goal, [field]: value, updatedAt: new Date().toISOString() }
    setGoal(next)
    save('goal', next)
    scheduleSync()
  }

  const days = daysUntil(goal.examDate)

  return (
    <section>
      <h2>我的多益目標</h2>
      <div className="card goal">
        <label>
          目標分數
          <input
            type="number"
            min="10"
            max="990"
            step="5"
            placeholder="例如 800"
            value={goal.score ?? ''}
            onChange={(e) => update('score', e.target.value)}
          />
        </label>
        <label>
          考試日期
          <input
            type="date"
            value={goal.examDate ?? ''}
            onChange={(e) => update('examDate', e.target.value)}
          />
        </label>
      </div>

      {days !== null && (
        <p className="countdown">
          {days > 0 && <>距離考試還有 <strong>{days}</strong> 天</>}
          {days === 0 && <>今天就是考試日，加油！</>}
          {days < 0 && <>考試日期已過，記得設定下一次的日期。</>}
          {goal.score && <>，目標 <strong>{goal.score}</strong> 分</>}
        </p>
      )}

      <div className="form-actions">
        <button className="primary" onClick={onStart}>
          開始複習單字
        </button>
        <button className="secondary" onClick={onAddWords}>
          新增我的單字
        </button>
      </div>
      <p className="hint">登入帳號後，目標設定會同步到你的其他裝置。</p>
    </section>
  )
}
