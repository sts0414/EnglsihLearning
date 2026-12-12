import { useState } from 'react'
import { loadCustomWords, saveCustomWords, newId } from '../customWords.js'

const EMPTY = { word: '', pos: '', zh: '', example: '' }
const POS_OPTIONS = ['', 'n.', 'v.', 'adj.', 'adv.', 'prep.', 'conj.', 'phr.']

export default function CustomWords() {
  const [words, setWords] = useState(loadCustomWords)
  const [form, setForm] = useState(EMPTY)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')

  function persist(next) {
    setWords(next)
    saveCustomWords(next)
  }

  function handleSubmit(e) {
    e.preventDefault()
    const word = form.word.trim()
    const zh = form.zh.trim()
    if (!word || !zh) {
      setError('請填寫英文單字和中文意思')
      return
    }
    const dup = words.find(
      (w) => w.word.toLowerCase() === word.toLowerCase() && w.id !== editingId,
    )
    if (dup) {
      setError(`「${word}」已經在你的單字本裡了`)
      return
    }
    const entry = { word, zh, pos: form.pos, example: form.example.trim() }
    if (editingId) {
      persist(words.map((w) => (w.id === editingId ? { ...w, ...entry } : w)))
    } else {
      persist([{ id: newId(), createdAt: new Date().toISOString(), ...entry }, ...words])
    }
    setForm(EMPTY)
    setEditingId(null)
    setError('')
  }

  function startEdit(w) {
    setForm({ word: w.word, pos: w.pos || '', zh: w.zh, example: w.example || '' })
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
      persist(words.filter((x) => x.id !== w.id))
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
        {error && <p className="error">{error}</p>}
        <div className="form-actions">
          <button type="submit" className="primary">
            {editingId ? '儲存修改' : '加入單字本'}
          </button>
          {editingId && (
            <button type="button" className="secondary" onClick={cancelEdit}>
              取消
            </button>
          )}
        </div>
      </form>

      <p className="hint">共 {words.length} 個自訂單字，只存在這台裝置的瀏覽器裡。</p>
      <ul className="words">
        {words.map((w) => (
          <li key={w.id} className="card">
            <div className="word-head">
              <span className="word">{w.word}</span>
              {w.pos && <span className="pos">{w.pos}</span>}
            </div>
            <span className="zh">{w.zh}</span>
            {w.example && <span className="example">{w.example}</span>}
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
