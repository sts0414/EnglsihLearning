import { useMemo, useState } from 'react'
// 目前是示範用的少量單字；完成「單字資料合併腳本」後會換成完整題庫
import words from '../data/words.sample.json'

export default function WordList() {
  const [query, setQuery] = useState('')
  const [list, setList] = useState('all')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return words.filter(
      (w) =>
        (list === 'all' || w.list === list) &&
        (!q || w.word.includes(q) || w.zh.includes(q)),
    )
  }, [query, list])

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
          <option value="NGSL">NGSL</option>
          <option value="TSL">TSL</option>
        </select>
      </div>
      <p className="hint">共 {filtered.length} 個單字（示範資料）</p>
      <ul className="words">
        {filtered.map((w) => (
          <li key={w.word} className="card">
            <span className="word">{w.word}</span>
            <span className="pos">{w.pos}</span>
            <span className="zh">{w.zh}</span>
            <span className="tag">{w.list}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
