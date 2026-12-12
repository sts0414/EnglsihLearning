import { useEffect, useMemo, useState } from 'react'
// 目前是示範用的少量單字；完成「單字資料合併腳本」後會換成完整題庫
import sampleWords from '../data/words.sample.json'
import { loadCustomWords } from '../customWords.js'

export default function WordList() {
  const [query, setQuery] = useState('')
  const [list, setList] = useState('all')

  const [custom, setCustom] = useState(loadCustomWords)
  useEffect(() => {
    const reload = () => setCustom(loadCustomWords())
    window.addEventListener('el:synced', reload)
    return () => window.removeEventListener('el:synced', reload)
  }, [])

  const words = useMemo(
    () => [...custom.map((w) => ({ ...w, list: '自訂' })), ...sampleWords],
    [custom],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return words.filter(
      (w) =>
        (list === 'all' || w.list === list) &&
        (!q || w.word.toLowerCase().includes(q) || w.zh.includes(q)),
    )
  }, [words, query, list])

  return (
    <section>
      <h2>單字列表</h2>
      <div className="toolbar">
        <input
          type="search"
          placeholder="搜尋英文或中文"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select value={list} onChange={(e) => setList(e.target.value)}>
          <option value="all">全部</option>
          <option value="自訂">自訂</option>
          <option value="NGSL">NGSL</option>
          <option value="TSL">TSL</option>
        </select>
      </div>
      <p className="hint">共 {filtered.length} 個單字</p>
      <ul className="words">
        {filtered.map((w) => (
          <li key={w.id ?? w.word} className="card">
            <div className="word-head">
              <span className="word">{w.word}</span>
              {w.pos && <span className="pos">{w.pos}</span>}
              <span className="tag">{w.list}</span>
            </div>
            <span className="zh">{w.zh}</span>
            {w.example && <span className="example">{w.example}</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}
