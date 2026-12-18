import { useEffect, useMemo, useState } from 'react'
import { GRADES, buildQueue, newState, previewLabel, schedule } from '../srs.js'
import { loadCards, loadReviews, saveReview, setMastered } from '../reviews.js'
import { scheduleSync } from '../sync.js'

import { speak } from '../speak.js'
import WordFamily from './WordFamily.jsx'
import { load, save } from '../storage.js'

const LIMIT_OPTIONS = [5, 10, 20, 30, 50]

export default function Review() {
  const [source, setSourceState] = useState(() => load('reviewSource', 'all'))
  const [newLimit, setNewLimitState] = useState(() => load('newLimit', 20))
  const setSource = (v) => {
    setSourceState(v)
    save('reviewSource', v)
  }
  const setNewLimit = (v) => {
    setNewLimitState(v)
    save('newLimit', v)
  }
  const [version, setVersion] = useState(0) // 同步完成後重算佇列
  const [queue, setQueue] = useState(null) // null = 還沒開始
  const [flipped, setFlipped] = useState(false)
  const [done, setDone] = useState(0)
  const [requeued, setRequeued] = useState(() => new Set()) // 這一輪已經重排過一次的卡

  useEffect(() => {
    const reload = () => setVersion((v) => v + 1)
    window.addEventListener('el:synced', reload)
    return () => window.removeEventListener('el:synced', reload)
  }, [])

  const summary = useMemo(
    () => buildQueue(loadCards(source), loadReviews(), { newLimit }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [source, newLimit, version, queue],
  )

  function start() {
    setQueue([...summary.due, ...summary.fresh])
    setFlipped(false)
    setDone(0)
    setRequeued(new Set())
  }

  const card = queue?.[0]
  const state = card ? loadReviews()[card.id] || newState(card.id) : null

  // 換卡時自動念一次
  useEffect(() => {
    if (card) speak(card.word)
  }, [card])

  function grade(g) {
    const next = schedule(state, g)
    saveReview(next)
    scheduleSync()
    const rest = queue.slice(1)
    // 忘記的卡這一輪最後「只」再出現一次；第二次按忘記就先離開這一輪，
    // 10 分鐘後到期時會再出現在下一輪（避免一直按忘記永遠結束不了）
    const again = g === 'again' && !requeued.has(card.id)
    if (again) setRequeued((s) => new Set(s).add(card.id))
    setQueue(again ? [...rest, card] : rest)
    setFlipped(false)
    if (!again) setDone((d) => d + 1)
  }

  // 已熟記：這張卡以後不再出現（可在單字列表取消）
  function markMastered() {
    setMastered(card.id, true)
    scheduleSync()
    setQueue(queue.slice(1).filter((c) => c.id !== card.id))
    setFlipped(false)
    setDone((d) => d + 1)
  }

  // ---- 開始畫面 ----
  if (!queue) {
    const total = summary.due.length + summary.fresh.length
    return (
      <section>
        <h2>單字卡複習</h2>
        <div className="card form">
          <label>
            複習範圍
            <select value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="all">全部（我的單字本 + 多益字 + 商業字）</option>
              <option value="custom">我的單字本</option>
              <option value="TSL">多益字 TSL（1,250 字）</option>
              <option value="BSL">商業字 BSL（1,743 字）</option>
            </select>
          </label>
          <label>
            每天新單字
            <select value={newLimit} onChange={(e) => setNewLimit(Number(e.target.value))}>
              {LIMIT_OPTIONS.map((n) => (
                <option key={n} value={n}>{n} 個</option>
              ))}
            </select>
          </label>
          <div className="stats">
            <div><strong>{summary.due.length}</strong><span>到期複習</span></div>
            <div><strong>{summary.fresh.length}</strong><span>新單字</span></div>
          </div>
          <p className="hint">
            今天已學 {summary.newToday} 個新單字。
            {summary.mastered > 0 && `已熟記 ${summary.mastered} 個（不會出現在複習裡，可在單字列表取消）。`}
          </p>
          <p className="hint">
            新單字只會從單字列表點了「看過了」的字抽（自己輸入的單字也一樣）。目前有 {summary.seenWaiting} 個看過了、等待複習。
            {summary.seenWaiting === 0 && ' 先到「單字列表」把看過的字點「看過了」吧。'}
          </p>
          <div className="form-actions">
            <button className="primary" onClick={start} disabled={total === 0}>
              {total ? `開始複習（${total} 張）` : '今天沒有要複習的卡片'}
            </button>
          </div>
        </div>
      </section>
    )
  }

  // ---- 完成畫面 ----
  if (!card) {
    return (
      <section>
        <h2>單字卡複習</h2>
        <div className="card form center">
          <p className="big">🎉 今天的複習完成了</p>
          <p>這一輪複習了 {done} 張卡片。</p>
          <div className="form-actions">
            <button className="secondary" onClick={() => setQueue(null)}>回到複習首頁</button>
          </div>
        </div>
      </section>
    )
  }

  // ---- 複習中 ----
  return (
    <section className="review">
      <div className="review-top">
        <button className="link" onClick={() => setQueue(null)}>‹ 結束</button>
        <span className="hint">剩 {queue.length} 張</span>
      </div>

      <div
        className={`flashcard card ${flipped ? 'flipped' : ''}`}
        onClick={() => setFlipped(true)}
        role="button"
        tabIndex={0}
      >
        {!state.due && <span className="badge-new">新</span>}
        <div className="fc-word">{card.word}</div>
        {card.pos && <div className="pos">{card.pos}</div>}
        <button
          className="speak"
          onClick={(e) => {
            e.stopPropagation()
            speak(card.word)
          }}
          aria-label="發音"
        >
          🔊
        </button>
        {flipped ? (
          <div className="fc-back">
            <div className="fc-zh">{card.zh}</div>
            {card.example && (
              <div
                className="example"
                onClick={(e) => {
                  e.stopPropagation()
                  speak(card.example)
                }}
              >
                {card.example} 🔊
              </div>
            )}
            {card.exampleZh && <div className="example-zh">{card.exampleZh}</div>}
            <WordFamily word={card} stop />
          </div>
        ) : (
          <div className="hint fc-tap">點卡片看答案</div>
        )}
      </div>

      {flipped ? (
        <div className="grades">
          {GRADES.map((g) => (
            <button key={g.key} className={`grade ${g.key}`} onClick={() => grade(g.key)}>
              <span>{g.label}</span>
              <small>{previewLabel(state, g.key)}</small>
            </button>
          ))}
          {/* 已熟記：這張卡以後不再出現（可在單字列表取消） */}
          <button className="grade mastered" onClick={markMastered}>
            <span>熟記</span>
            <small>不再複習</small>
          </button>
        </div>
      ) : (
        <div className="grades">
          <button className="primary show" onClick={() => setFlipped(true)}>
            顯示答案
          </button>
        </div>
      )}
    </section>
  )
}
