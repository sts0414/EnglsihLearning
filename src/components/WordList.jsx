import { useEffect, useMemo, useState } from 'react'
import { listLabel, loadCards, mergedFamily, loadReviews, matchesList, setMastered, setSeen, updateReview } from '../reviews.js'
import { isSeen } from '../srs.js'
import { scheduleSync } from '../sync.js'
import { speak } from '../speak.js'
import { loadSettings } from '../settings.js'
import WordFamily from './WordFamily.jsx'

const PAGE = 50

// 搜尋：單字、中文、例句；字族裡的衍生字也算（搜 accountable 會找到 account 的卡）
function matchesQuery(w, q) {
  return (
    w.word.toLowerCase().includes(q) ||
    w.zh.includes(q) ||
    (w.example || '').toLowerCase().includes(q) ||
    (w.exampleZh || '').includes(q)
  )
}

export default function WordList() {
  const [query, setQuery] = useState('')
  const [list, setList] = useState('all')
  const [shown, setShown] = useState(PAGE) // 手機上一次只畫 50 個，避免 4,000 個字一起渲染太慢

  // 單字（內建＋自訂）與複習狀態；同步完成後重新讀取
  const [words, setWords] = useState(() => loadCards())
  const [reviews, setReviews] = useState(loadReviews)
  const [showMastered] = useState(() => loadSettings().showMastered)
  // 這次剛標成已熟記的字先留在畫面上，方便馬上取消；下次進來才隱藏
  const [justMastered, setJustMastered] = useState(() => new Set())
  // 展開字族的卡片
  const [openFamily, setOpenFamily] = useState(() => new Set())
  const toggleFamily = (id) =>
    setOpenFamily((s) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })
  useEffect(() => {
    const reload = () => {
      setWords(loadCards())
      setReviews(loadReviews())
    }
    window.addEventListener('el:synced', reload)
    return () => window.removeEventListener('el:synced', reload)
  }, [])

  // 「想了解」：標記後，Claude 專案會讀取標記、產生例句寫回雲端，下次同步就會出現
  function toggleWant(w) {
    updateReview(w.id, { want: !reviews[w.id]?.want })
    setReviews(loadReviews())
    scheduleSync()
  }

  // 「看過了」：點了之後這個字才會進入每日複習的新單字
  function toggleSeen(w) {
    setSeen(w.id, !reviews[w.id]?.seen)
    setReviews(loadReviews())
    scheduleSync()
  }

  function toggleMastered(w) {
    setMastered(w.id, !reviews[w.id]?.mastered)
    setJustMastered((s) => new Set(s).add(w.id))
    setReviews(loadReviews())
    scheduleSync()
  }

  // 設定為不顯示時，隱藏已熟記的字（選「已熟記」分類時例外）
  const isHidden = (w) =>
    !showMastered && list !== 'mastered' && !!reviews[w.id]?.mastered && !justMastered.has(w.id)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return words.filter(
      (w) =>
        !isHidden(w) &&
        (list === 'all' ||
          (list === 'mastered'
            ? !!reviews[w.id]?.mastered
            : list === 'seen'
              ? isSeen(w, reviews[w.id]) && !reviews[w.id]?.due
              : list === 'want'
              ? !!reviews[w.id]?.want
              : list === 'ai'
                ? !!w.aiExample
                : matchesList(w, list))) &&
        (!q || [w, ...mergedFamily(w)].some((x) => matchesQuery(x, q))),
    )
  }, [words, reviews, query, list, showMastered, justMastered])

  const hiddenCount = useMemo(
    () => (showMastered || list === 'mastered' ? 0 : words.filter(isHidden).length),
    [words, reviews, list, showMastered, justMastered],
  )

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
          <option value="BSL">商業字 BSL</option>
          <option value="seen">看過了（等待複習）</option>
          <option value="want">想了解</option>
          <option value="ai">AI 例句</option>
          <option value="mastered">已熟記</option>
        </select>
      </div>
      <p className="hint">
        共 {filtered.length} 個單字
        {hiddenCount > 0 && `（已隱藏 ${hiddenCount} 個已熟記，可到「設定」開啟顯示）`}
      </p>
      <ul className="words">
        {filtered.slice(0, shown).map((w) => (
          <li key={w.id ?? w.word} className="card">
            <div className="word-head">
              <button className="word word-btn" onClick={() => speak(w.word)}>
                {w.word} <span className="spk">🔊</span>
              </button>
              {w.ipa && <span className="pos">/{w.ipa}/</span>}
              {w.source !== 'builtin' && w.pos && <span className="pos">{w.pos}</span>}
              <span className="tag">{listLabel(w)}</span>
            </div>
            <span className="zh">{w.zh}</span>
            {w.example && (
              <button className="example example-btn" onClick={() => speak(w.example)}>
                {w.aiExample && <span className="ai-tag">AI</span>} {w.example}{' '}
                <span className="spk">🔊</span>
              </button>
            )}
            {w.exampleZh && <span className="example-zh">{w.exampleZh}</span>}
            <WordFamily word={w} show="forms" />
            {w.family?.length > 0 && (
              <>
                <button className="link family-toggle" onClick={() => toggleFamily(w.id)}>
                  同字族 {w.family.map((m) => m.word).join('、')} {openFamily.has(w.id) ? '▴' : '▾'}
                </button>
                {openFamily.has(w.id) && <WordFamily word={w} show="family" />}
              </>
            )}
            {!w.example && reviews[w.id]?.want && (
              <span className="hint">例句準備中（請 Claude 專案產生後，下次同步就會出現）</span>
            )}
            <div className="item-actions">
              {/* 看過了：已熟記的字不顯示；已在單字卡複習評分過（有下次複習日）的字顯示「複習中」 */}
              {reviews[w.id]?.mastered ? null : reviews[w.id]?.due ? (
                <span className="seen-note">複習中</span>
              ) : (
                (
                  <button
                    className={`seen-btn ${reviews[w.id]?.seen ? 'on' : ''}`}
                    onClick={() => toggleSeen(w)}
                  >
                    {reviews[w.id]?.seen ? '✓ 看過了' : '看過了'}
                  </button>
                )
              )}
              {/* 已經有例句就不需要「想了解」；例句產生後標記會在同步時自動取消 */}
              {(!w.example || reviews[w.id]?.want) && (
                <button
                  className={`want-btn ${reviews[w.id]?.want ? 'on' : ''}`}
                  onClick={() => toggleWant(w)}
                >
                  {reviews[w.id]?.want ? '★ 想了解' : '☆ 想了解'}
                </button>
              )}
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
