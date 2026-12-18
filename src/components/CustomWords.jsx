import { useEffect, useState } from 'react'
import { loadAllCustomWords, saveAllCustomWords, loadCustomWords, newId } from '../customWords.js'
import { scheduleSync } from '../sync.js'
import { findBuiltInWord, normalizeWord } from '../wordLookup.js'
import { listLabel } from '../reviews.js'

const EMPTY = { word: '', pos: '', zh: '', example: '', exampleZh: '' }
const POS_OPTIONS = ['', 'n.', 'v.', 'adj.', 'adv.', 'prep.', 'conj.', 'phr.']

export default function CustomWords() {
  const [words, setWords] = useState(loadCustomWords)
  const [form, setForm] = useState(EMPTY)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')

  // 邊輸入邊檢查：和內建字庫或自己的單字本重複就提示
  const editingWord = words.find((w) => w.id === editingId)
  const duplicate = findDuplicate(form.word, words, editingId, editingWord)

  // 雲端同步完成後重新讀取本機資料
  useEffect(() => {
    const reload = () => setWords(loadCustomWords())
    window.addEventListener('el:synced', reload)
    return () => window.removeEventListener('el:synced', reload)
  }, [])

  // 修改單一個字（或新增），存回本機並排程同步
  function persist(updater) {
    const all = updater(loadAllCustomWords())
    saveAllCustomWords(all)
    setWords(all.filter((w) => !w.deleted))
    scheduleSync()
  }

  function handleSubmit(e) {
    e.preventDefault()
    const word = form.word.trim()
    const zh = form.zh.trim()
    if (!word || !zh) {
      setError('請填寫英文單字和中文意思')
      return
    }
    if (duplicate) {
      setError(duplicate)
      return
    }
    const now = new Date().toISOString()
    const entry = {
      word,
      zh,
      pos: form.pos,
      example: form.example.trim(),
      exampleZh: form.exampleZh.trim(),
      updatedAt: now,
    }
    if (editingId) {
      persist((all) => all.map((w) => (w.id === editingId ? { ...w, ...entry } : w)))
    } else {
      persist((all) => [{ id: newId(), createdAt: now, ...entry }, ...all])
    }
    setForm(EMPTY)
    setEditingId(null)
    setError('')
  }

  function startEdit(w) {
    setForm({
      word: w.word,
      pos: w.pos || '',
      zh: w.zh,
      example: w.example || '',
      exampleZh: w.exampleZh || '',
    })
    setEditingId(w.id)
    setError('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function cancelEdit() {
    setForm(EMPTY)
    setEditingId(null)
    setError('')
  }

  function remove(w) {
    if (window.confirm(`確定要刪除「${w.word}」嗎？`)) {
      const now = new Date().toISOString()
      persist((all) => all.map((x) => (x.id === w.id ? { ...x, deleted: true, updatedAt: now } : x)))
      if (editingId === w.id) cancelEdit()
    }
  }

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  return (
    <section>
      <h2>我的單字本</h2>
      <form className="card form" onSubmit={handleSubmit}>
        <label>
          英文單字 *
          <input
            value={form.word}
            onChange={set('word')}
            placeholder="例如 negotiate"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck="false"
            enterKeyHint="next"
          />
        </label>
        {duplicate && <p className="error">{duplicate}</p>}
        <label>
          詞性
          <select value={form.pos} onChange={set('pos')}>
            {POS_OPTIONS.map((p) => (
              <option key={p} value={p}>{p || '（不填）'}</option>
            ))}
          </select>
        </label>
        <label>
          中文意思 *
          <input value={form.zh} onChange={set('zh')} placeholder="例如 談判；協商" />
        </label>
        <label>
          例句（選填）
          <textarea
            rows="2"
            value={form.example}
            onChange={set('example')}
            placeholder="例如 We need to negotiate the price."
          />
        </label>
        <label>
          例句中文翻譯（選填）
          <textarea
            rows="2"
            value={form.exampleZh}
            onChange={set('exampleZh')}
            placeholder="例如 我們需要協商價格。"
          />
        </label>
        {error && error !== duplicate && <p className="error">{error}</p>}
        <div className="form-actions">
          <button type="submit" className="primary" disabled={!!duplicate}>
            {editingId ? '儲存修改' : '加入單字本'}
          </button>
          {editingId && (
            <button type="button" className="secondary" onClick={cancelEdit}>
              取消
            </button>
          )}
        </div>
      </form>

      <p className="hint">共 {words.length} 個自訂單字。登入後會自動同步到雲端。</p>
      <ul className="words">
        {words.map((w) => (
          <li key={w.id} className="card">
            <div className="word-head">
              <span className="word">{w.word}</span>
              {w.pos && <span className="pos">{w.pos}</span>}
              {findBuiltInWord(w.word) && <span className="dup-tag">字庫已有</span>}
            </div>
            <span className="zh">{w.zh}</span>
            {w.example && <span className="example">{w.example}</span>}
            {w.exampleZh && <span className="example-zh">{w.exampleZh}</span>}
            <div className="item-actions">
              <button className="link" onClick={() => startEdit(w)}>編輯</button>
              <button className="link danger" onClick={() => remove(w)}>刪除</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

// 回傳重複的說明文字；沒有重複回傳空字串
function findDuplicate(input, words, editingId, editingWord) {
  const key = normalizeWord(input)
  if (!key) return ''
  const mine = words.find((w) => normalizeWord(w.word) === key && w.id !== editingId)
  if (mine) return `「${mine.word}」已經在你的單字本裡了`
  // 編輯舊的字且英文沒改時不擋，讓之前加過的重複字還能修改中文或例句
  if (editingWord && normalizeWord(editingWord.word) === key) return ''
  const built = findBuiltInWord(key)
  if (built) {
    const where = built.headWord ? `，併在「${built.headWord}」的字卡裡` : ''
    return `「${built.word}」已經在內建字庫（${listLabel({ ...built, source: 'builtin' })}）裡${where}：${built.zh}。可以到單字列表搜尋它。`
  }
  return ''
}
