// 間隔重複（SRS）排程：簡化版 SM-2，四個按鈕：忘記 / 困難 / 記得 / 簡單
// 狀態：{ id, interval(天), ease, reps, lapses, due(ISO), firstSeen(ISO), updatedAt(ISO) }

export const GRADES = [
  { key: 'again', label: '忘記' },
  { key: 'hard', label: '困難' },
  { key: 'good', label: '簡單' },
]
// 第四個按鈕「熟記」在 Review.jsx：直接標為已熟記、不再複習（'easy' 排程保留但介面不再使用）

const DAY = 86400000
const MIN = 60000
export const RELEARN_MINUTES = 10

export function newState(id) {
  return { id, interval: 0, ease: 2.5, reps: 0, lapses: 0, due: null, firstSeen: null, updatedAt: null }
}

// 依評分計算下一次的狀態
export function schedule(state, grade, now = new Date()) {
  let { interval, ease, reps, lapses } = state
  let dueMs

  if (grade === 'again') {
    lapses += reps > 0 ? 1 : 0
    reps = 0
    interval = 0
    ease = Math.max(1.3, ease - 0.2)
    dueMs = now.getTime() + RELEARN_MINUTES * MIN
  } else {
    const prev = interval
    // 四個選項的間隔一定由短到長：困難 < 記得 < 簡單
    const hardI = prev === 0 ? 1 : Math.max(prev + 1, Math.round(prev * 1.2))
    const goodI = Math.max(hardI + 1, prev === 0 ? 2 : Math.round(prev * ease))
    const easyI = Math.max(goodI + 1, prev === 0 ? 4 : Math.round(prev * ease * 1.3))
    if (grade === 'hard') {
      interval = hardI
      ease = Math.max(1.3, ease - 0.15)
    } else if (grade === 'good') {
      interval = goodI
    } else if (grade === 'easy') {
      interval = easyI
      ease = ease + 0.15
    }
    interval = Math.min(interval, 365)
    reps += 1
    dueMs = startOfDay(now).getTime() + interval * DAY + 4 * 3600000 // 隔天凌晨 4 點後到期
  }

  const iso = now.toISOString()
  return {
    ...state,
    interval,
    ease: Math.round(ease * 100) / 100,
    reps,
    lapses,
    due: new Date(dueMs).toISOString(),
    firstSeen: state.firstSeen || iso,
    updatedAt: iso,
  }
}

// 按鈕上顯示的「下次複習」時間
export function previewLabel(state, grade, now = new Date()) {
  const next = schedule(state, grade, now)
  if (grade === 'again') return `${RELEARN_MINUTES} 分鐘後`
  const d = next.interval
  if (d >= 365) return '1 年後'
  if (d >= 60) return `${Math.round(d / 30)} 個月後`
  return `${d} 天後`
}

function startOfDay(d) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

// 新卡要先在單字列表點「看過了」才會進入複習；自己在「我的單字本」輸入的字本來就看過，直接算
export function isSeen(card, state) {
  return card.source === 'custom' || !!state?.seen
}

// 建立今天的複習佇列：先到期的舊卡，再補新卡（每天新卡上限 newLimit，只從「看過了」的字抽，先標的先出）
export function buildQueue(cards, states, { newLimit = 20, now = new Date() } = {}) {
  const today = startOfDay(now).getTime()
  const due = []
  const fresh = []
  let newToday = 0
  for (const s of Object.values(states)) {
    if (s.firstSeen && Date.parse(s.firstSeen) >= today) newToday++
  }
  let mastered = 0
  let unseen = 0
  for (const c of cards) {
    const s = states[c.id]
    if (s?.mastered) mastered++
    else if (!s || !s.due) {
      if (isSeen(c, s)) fresh.push(c)
      else unseen++
    } else if (Date.parse(s.due) <= now.getTime()) due.push(c)
  }
  due.sort((a, b) => Date.parse(states[a.id].due) - Date.parse(states[b.id].due))
  const seenAt = (c) => Date.parse(states[c.id]?.seenAt || 0) || 0
  fresh.sort((a, b) => seenAt(a) - seenAt(b)) // 穩定排序：同時間（自訂字）維持原本順序
  const newCount = Math.max(0, newLimit - newToday)
  return { due, fresh: fresh.slice(0, newCount), seenWaiting: fresh.length, newToday, newLimit, mastered, unseen }
}
