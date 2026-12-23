import { useEffect, useMemo, useState } from 'react'
import { GRADES, buildQueue, newState, previewLabel, schedule } from '../srs.js'
import { loadCards, loadReviews, saveReview, setMastered } from '../reviews.js'
import { TYPING_REPS, buildQuestion } from '../quiz.js'
import { scheduleSync } from '../sync.js'
import { loadSettings } from '../settings.js'
import { speak } from '../speak.js'
import Question from './Question.jsx'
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
  const [question, setQuestion] = useState(null) // 目前這張卡的題目
  const [result, setResult] = useState(null) // null = 還沒作答；作答後才顯示完整卡片與評分按鈕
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

  // 換到下一張卡並出題（熟悉度看最新的評分，所以重排的卡會重新出題）
  function show(nextQueue) {
    const next = nextQueue[0]
    const states = loadReviews()
    const q = next ? buildQuestion(next, states[next.id], loadCards(), states) : null
    setQueue(nextQueue)
    setQuestion(q)
    setResult(null)
    window.scrollTo(0, 0)
    // 有開自動發音時：題目就是英文單字就念一次；其他題型等作答後再念，才不會洩漏答案
    if (q?.dir === 'en2zh' && loadSettings().autoSpeak) speak(next.word)
  }

  function start() {
    setDone(0)
    setRequeued(new Set())
    show([...summary.due, ...summary.fresh])
  }

  const card = queue?.[0]
  const state = card ? loadReviews()[card.id] || newState(card.id) : null

  function answer(r) {
    setResult(r)
    window.scrollTo(0, 0)
    if (question.dir !== 'en2zh' && loadSettings().autoSpeak) speak(card.word)
  }

  function grade(g) {
    const next = schedule(state, g)
    saveReview(next)
    scheduleSync()
    const rest = queue.slice(1)
    // 忘記的卡這一輪最後「只」再出現一次；第二次按忘記就先離開這一輪，
    // 10 分鐘後到期時會再出現在下一輪（避免一直按忘記永遠結束不了）
    const again = g === 'again' && !requeued.has(card.id)
    if (again) setRequeued((s) => new Set(s).add(card.id))
    else setDone((d) => d + 1)
    show(again ? [...rest, card] : rest)
  }

  // 已熟記：這張卡以後不再出現（可在單字列表取消）
  function markMastered() {
    setMastered(card.id, true)
    scheduleSync()
    setDone((d) => d + 1)
    show(queue.slice(1).filter((c) => c.id !== card.id))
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
          <p className="hint">
            新單字和剛忘記的字出選擇題；連續按過 {TYPING_REPS} 次「困難」或「簡單」後改出填空題。答完都由你自己評估熟不熟。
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

      <Question key={`${card.id}-${done}-${requeued.size}`} card={card} question={question} result={result} isNew={!state.due} onAnswer={answer} />

      {result && (
        <>
          <div className="card answer-card">
            <div className="answer-head">
              <span className="fc-word">{card.word}</span>
              {card.pos && <span className="pos">{card.pos}</span>}
              <button className="speak" onClick={() => speak(card.word)} aria-label="發音">🔊</button>
            </div>
            <div className="fc-zh">{card.zh}</div>
            {card.example && (
              <button className="example example-btn" onClick={() => speak(card.example)}>
                {card.example} 🔊
              </button>
            )}
            {card.exampleZh && <div className="example-zh">{card.exampleZh}</div>}
            <WordFamily word={card} />
          </div>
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
        </>
      )}
    </section>
  )
}
