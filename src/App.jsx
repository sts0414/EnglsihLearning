import { useState } from 'react'
import Home from './components/Home.jsx'
import WordList from './components/WordList.jsx'

// 之後每完成一個功能，就把 ready 改成 true 並接上對應元件
const PAGES = [
  { id: 'home', label: '首頁', ready: true },
  { id: 'words', label: '單字列表', ready: true },
  { id: 'review', label: '單字卡複習', ready: false },
  { id: 'custom', label: '自訂單字', ready: false },
  { id: 'part5', label: 'Part 5 測驗', ready: false },
  { id: 'part2', label: 'Part 2 聽力', ready: false },
  { id: 'progress', label: '進度', ready: false },
]

export default function App() {
  const [page, setPage] = useState('home')

  return (
    <div className="app">
      <header className="header">
        <h1 className="logo">多益單字練習</h1>
        <nav className="nav">
          {PAGES.map((p) => (
            <button
              key={p.id}
              className={page === p.id ? 'active' : ''}
              disabled={!p.ready}
              title={p.ready ? '' : '即將推出'}
              onClick={() => setPage(p.id)}
            >
              {p.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="main">
        {page === 'home' && <Home onStart={() => setPage('words')} />}
        {page === 'words' && <WordList />}
      </main>

      <footer className="footer">
        <p>
          單字表來源：
          <a href="https://www.newgeneralservicelist.com/" target="_blank" rel="noreferrer">
            New General Service List (NGSL) 1.2
          </a>
          、
          <a href="https://www.newgeneralservicelist.com/toeic-service-list" target="_blank" rel="noreferrer">
            TOEIC Service List (TSL) 1.2
          </a>
          ，Browne, C., Culligan, B. &amp; Phillips, J.，採用{' '}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
            CC BY-SA 4.0
          </a>
          授權。中文釋義：
          <a href="https://github.com/skywind3000/ECDICT" target="_blank" rel="noreferrer">
            ECDICT
          </a>
          （MIT）。
        </p>
        <p>本站為個人學習用途，與 ETS 無關，未使用官方試題。</p>
      </footer>
    </div>
  )
}
