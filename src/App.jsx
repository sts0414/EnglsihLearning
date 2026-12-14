import { useEffect, useState } from 'react'
import Home from './components/Home.jsx'
import WordList from './components/WordList.jsx'
import CustomWords from './components/CustomWords.jsx'
import Review from './components/Review.jsx'
import Settings from './components/Settings.jsx'
import Account, { useSyncState } from './components/Account.jsx'
import { supabase } from './supabase.js'
import { startAutoSync } from './sync.js'

// 之後每完成一個功能，就把 ready 改成 true 並接上對應元件
const PAGES = [
  { id: 'home', label: '首頁', ready: true },
  { id: 'words', label: '單字列表', ready: true },
  { id: 'custom', label: '我的單字本', ready: true },
  { id: 'review', label: '單字卡複習', ready: true },
  { id: 'part5', label: 'Part 5 測驗', ready: false },
  { id: 'part2', label: 'Part 2 聽力', ready: false },
  { id: 'progress', label: '進度', ready: false },
  { id: 'settings', label: '設定', ready: true },
  { id: 'account', label: '帳號', ready: true },
]

export default function App() {
  const [page, setPage] = useState('home')
  const [session, setSession] = useState(null)
  const sync = useSyncState()

  // 登入狀態與自動同步
  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    const stop = startAutoSync()
    return () => {
      data.subscription.unsubscribe()
      stop()
    }
  }, [])

  // 換頁時回到最上方（手機上很重要）
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [page])

  return (
    <div className="app">
      <header className="header">
        <div className="topbar">
          <h1 className="logo">多益單字練習</h1>
          {supabase && (
            <button className={`sync-badge ${sync.status}`} onClick={() => setPage('account')}>
              {session ? (sync.status === 'syncing' ? '同步中…' : sync.status === 'synced' ? '☁︎ 已同步' : '☁︎ 未同步') : '登入'}
            </button>
          )}
        </div>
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
        {page === 'home' && <Home onStart={() => setPage('review')} onAddWords={() => setPage('custom')} />}
        {page === 'words' && <WordList />}
        {page === 'custom' && <CustomWords />}
        {page === 'review' && <Review />}
        {page === 'settings' && <Settings />}
        {page === 'account' && <Account session={session} />}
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
          、
          <a href="https://www.newgeneralservicelist.com/business-service-list" target="_blank" rel="noreferrer">
            Business Service List (BSL) 1.20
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
        <p>本站為個人學習用途，與 ETS 無關，未使用官方試題。標示「AI」的例句由 Claude 產生，可能有錯誤。</p>
      </footer>
    </div>
  )
}
