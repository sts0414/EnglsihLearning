import { useEffect, useMemo, useState } from 'react'
import { loadCards, loadReviews, setMastered, updateReview } from '../reviews.js'
import { requestExample } from '../ai.js'
import { scheduleSync } from '../sync.js'
import { speak } from '../speak.js'

const PAGE = 50

export default function WordList() {
  const [query, setQuery] = useState('')
  const [list, setList] = useState('all')
  const [shown, setShown] = useState(PAGE) // 手機上一次只畫 50 個，避免 4,000 個字一起渲染太慢

  // 單字（內建＋自訂）與複習狀態；同步完成後重新讀取
  const [words, setWords] = useState(() => loadCards())
  const [reviews, setReviews] = useState(loadReviews)
  useEffect(() => {
    const reload = () => {
      setWords(loadCards())
      setReviews(loadReviews())
    }
    window.addEventListener('el:synced', reload)
    return () => window.removeEventListener('el:synced', reload)
  }, [])

  // 「想了解」：標記後用 Claude 產生例句（每個字只產生一次，結果會同步）
  const [busy, setBusy] = useState({}) // id -> 'loading' | 錯誤訊息
  async function toggleWant(w) {
    const r = reviews[w.id] || {}
    const want = !r.want
    updateReview(w.id, { want })
    setReviews(loadReviews())
    scheduleSync()
    if (!want || w.example || r.aiExample) return
    setBusy((b) => ({ ...b, [w.id]: 'loading' }))
    try {
      const out = await requestExample(w)
      updateReview(w.id, { aiExample: out.example, aiExampleZh: out.exampleZh })
      setReviews(loadReviews())
      scheduleSync()
      setBusy((b) => ({ ...b, [w.id]: undefined }))
    } catch (e) {
      setBusy((b) => ({ ...b, [w.id]: e.message }))
    }
  }

  function toggleMastered(w) {
    setMastered(w.id, !reviews[w.id]?.mastered)
    setReviews(loadReviews())
    scheduleSync()
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return words.filter(
      (w) =>
        (list === 'all' ||
          (list === 'mastered'
            ? !!reviews[w.id]?.mastered
            : list === 'want'
              ? !!reviews[w.id]?.want
              : w.list === list)) &&
        (!q ||
          w.word.toLowerCase().includes(q) ||
          w.zh.includes(q) ||
          (w.example || '').toLowerCase().includes(q) ||
          (w.exampleZh || '').includes(q)),
    )
  }, [words, reviews, query, list])

  return (
    <section>
      <h2>單字列表</h2>
      <div className="toolbar">
        <input
          type="search"
          placeholder="搜尋單字、中文或例句"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setShown(PAGE)
          }}
        />
        <select
          value={list}
          onChange={(e) => {
            setList(e.target.value)
            setShown(PAGE)
          }}
        >
          <option value="all">全部</option>
          <option value="自訂">自訂</option>
          <option value="TSL">多益字 TSL</option>
          <option value="NGSL">常用字 NGSL</option>
          <option value="want">想了解</option>
          <option value="mastered">已熟記</option>
        </select>
      </div>
      <p className="hint">共 {filtered.length} 個單字</p>
      <ul className="words">
        {filtered.slice(0, shown).map((w) => (
          <li key={w.id ?? w.word} className="card">
            <div className="word-head">
              <button className="word word-btn" onClick={() => speak(w.word)}>
                {w.word} <span className="spk">🔊</span>
              </button>
              {w.ipa && <span className="pos">/{w.ipa}/</span>}
              {w.source !== 'builtin' && w.pos && <span className="pos">{w.pos}</span>}
              <span className="tag">{w.list}</span>
            </div>
            <span className="zh">{w.zh}</span>
            {w.example && (
              <button className="example example-btn" onClick={() => speak(w.example)}>
                {w.example} <span className="spk">🔊</span>
              </button>
            )}
            {w.exampleZh && <span className="example-zh">{w.exampleZh}</span>}
            {!w.example && reviews[w.id]?.aiExample && (
              <>
                <button className="example example-btn" onClick={() => speak(reviews[w.id].aiExample)}>
                  <span className="ai-tag">AI</span> {reviews[w.id].aiExample} <span className="spk">🔊</span>
                </button>
                <span className="example-zh">{reviews[w.id].aiExampleZh}</span>
              </>
            )}
            {busy[w.id] === 'loading' && <span className="hint">AI 例句產生中…</span>}
            {busy[w.id] && busy[w.id] !== 'loading' && <span className="error">{busy[w.id]}</span>}
            <div className="item-actions">
              <button
                className={`want-btn ${reviews[w.id]?.want ? 'on' : ''}`}
                onClick={() => toggleWant(w)}
                disabled={busy[w.id] === 'loading'}
              >
                {reviews[w.id]?.want ? '★ 想了解' : '☆ 想了解'}
              </button>
              <button
                className={`mastered-btn ${reviews[w.id]?.mastered ? 'on' : ''}`}
                onClick={() => toggleMastered(w)}
              >
                {reviews[w.id]?.mastered ? '✓ 已熟記（點一下取消）' : '標記為已熟記'}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {filtered.length > shown && (
        <div className="form-actions">
          <button className="secondary" onClick={() => setShown(shown + PAGE)}>
            顯示更多（還有 {filtered.length - shown} 個）
          </button>
        </div>
      )}
    </section>
  )
}
