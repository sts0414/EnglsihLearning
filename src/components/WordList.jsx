import { useEffect, useMemo, useState } from 'react'
import { loadCards, loadReviews, setMastered } from '../reviews.js'
import { scheduleSync } from '../sync.js'
import { speak } from '../speak.js'

export default function WordList() {
  const [query, setQuery] = useState('')
  const [list, setList] = useState('all')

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
          (list === 'mastered' ? !!reviews[w.id]?.mastered : w.list === list)) &&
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
          onChange={(e) => setQuery(e.target.value)}
        />
        <select value={list} onChange={(e) => setList(e.target.value)}>
          <option value="all">全部</option>
          <option value="自訂">自訂</option>
          <option value="NGSL">NGSL</option>
          <option value="TSL">TSL</option>
          <option value="mastered">已熟記</option>
        </select>
      </div>
      <p className="hint">共 {filtered.length} 個單字</p>
      <ul className="words">
        {filtered.map((w) => (
          <li key={w.id ?? w.word} className="card">
            <div className="word-head">
              <button className="word word-btn" onClick={() => speak(w.word)}>
                {w.word} <span className="spk">🔊</span>
              </button>
              {w.pos && <span className="pos">{w.pos}</span>}
              <span className="tag">{w.list}</span>
            </div>
            <span className="zh">{w.zh}</span>
            {w.example && (
              <button className="example example-btn" onClick={() => speak(w.example)}>
                {w.example} <span className="spk">🔊</span>
              </button>
            )}
            {w.exampleZh && <span className="example-zh">{w.exampleZh}</span>}
            <div className="item-actions">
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
    </section>
  )
}
