import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { getSyncState, subscribeSync, syncNow } from '../sync.js'

const STATUS_TEXT = {
  off: '雲端同步尚未設定',
  'signed-out': '尚未登入',
  syncing: '同步中…',
  synced: '已同步',
  offline: '目前離線，恢復網路後會自動同步',
  error: '同步失敗',
}

export function useSyncState() {
  const [s, setS] = useState(getSyncState)
  useEffect(() => subscribeSync(setS), [])
  return s
}

// iPhone「加入主畫面」的網頁 App 和 Safari 的登入狀態是分開的：
// 點信裡的登入連結會在 Safari 開，主畫面 App 收不到，所以主畫面請用密碼登入。
const isStandalone =
  typeof window !== 'undefined' &&
  (window.navigator.standalone === true ||
    window.matchMedia?.('(display-mode: standalone)').matches)

function authError(error) {
  const m = error?.message || ''
  if (/invalid login credentials/i.test(m)) return 'Email 或密碼錯誤'
  if (/email not confirmed/i.test(m)) return '這個 Email 還沒確認：請先點註冊確認信裡的連結'
  if (/at least|password should/i.test(m)) return '密碼至少要 6 個字元'
  if (/rate limit|too many/i.test(m)) return '嘗試太多次了，請稍後再試'
  if (/same.*password|different from the old/i.test(m)) return '新密碼不能和舊密碼一樣'
  if (/signups not allowed|signup is disabled/i.test(m)) return '目前不開放註冊'
  return m || '發生錯誤，請再試一次'
}

function PasswordForm() {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState(false)
  const [open, setOpen] = useState(false)

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setMsg('')
    setOk(false)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) setMsg(authError(error))
    else {
      setOk(true)
      setPassword('')
      setOpen(false)
    }
  }

  if (!open) {
    return (
      <div className="pw-toggle">
        {ok && <p className="ok">密碼已設定</p>}
        <button
          type="button"
          className="link"
          onClick={() => {
            setOpen(true)
            setOk(false)
            setMsg('')
          }}
        >
          設定／修改密碼
        </button>
      </div>
    )
  }

  return (
    <form className="card form pw-form" onSubmit={save}>
      <h3>設定／修改密碼</h3>
      <p className="hint">
        設定後，在加入主畫面的 App 或其他裝置都能用 Email ＋ 密碼直接登入，不用再收信。
      </p>
      <label>
        新密碼（至少 6 個字元）
        <input
          type="password"
          autoComplete="new-password"
          autoFocus
          minLength={6}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {msg && <p className="error">{msg}</p>}
      <div className="form-actions">
        <button type="submit" className="primary" disabled={busy}>
          {busy ? '儲存中…' : '儲存密碼'}
        </button>
        <button type="button" className="secondary" onClick={() => setOpen(false)}>
          取消
        </button>
      </div>
    </form>
  )
}

export default function Account({ session }) {
  const sync = useSyncState()
  const [mode, setMode] = useState('password') // password | link
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [sent, setSent] = useState('') // '' | 'link' | 'signup'
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  if (!supabase) {
    return (
      <section>
        <h2>帳號與雲端同步</h2>
        <div className="card">
          <p>雲端同步尚未設定。網站還是可以正常使用，資料會存在這台裝置。</p>
          <p className="hint">設定方式請看專案裡的 docs/supabase-setup.md。</p>
        </div>
      </section>
    )
  }

  async function run(fn) {
    setBusy(true)
    setMsg('')
    try {
      await fn()
    } finally {
      setBusy(false)
    }
  }

  const signIn = (e) => {
    e.preventDefault()
    run(async () => {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (error) setMsg(authError(error))
    })
  }

  const signUp = () =>
    run(async () => {
      if (!email.trim() || password.length < 6) {
        setMsg('請填 Email 和至少 6 個字元的密碼')
        return
      }
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: window.location.origin },
      })
      if (error) setMsg(authError(error))
      else if (!data.session) setSent('signup')
    })

  const sendLink = (e) => {
    e.preventDefault()
    run(async () => {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: window.location.origin },
      })
      if (error) setMsg(`寄送失敗：${authError(error)}`)
      else setSent('link')
    })
  }

  async function signOut() {
    await supabase.auth.signOut()
    setSent('')
    setPassword('')
  }

  if (session) {
    return (
      <section>
        <h2>帳號與雲端同步</h2>
        <div className="card form">
          <p className="account-email">{session.user.email}</p>
          <p>
            狀態：<strong>{STATUS_TEXT[sync.status]}</strong>
            {sync.lastSynced && (
              <span className="hint">（{sync.lastSynced.toLocaleTimeString('zh-TW')}）</span>
            )}
          </p>
          {sync.status === 'error' && (
            <p className="error">
              {sync.error}
              {/permission denied|does not exist|schema cache/i.test(sync.error) &&
                '（資料表還沒建立或沒有授權：請到 Supabase 的 SQL Editor 執行專案 supabase 資料夾裡的 SQL）'}
            </p>
          )}
          <div className="form-actions">
            <button className="primary" onClick={syncNow} disabled={sync.status === 'syncing'}>
              立即同步
            </button>
            <button className="secondary" onClick={signOut}>
              登出
            </button>
          </div>
          <p className="hint">
            新增或修改單字、回到這個網頁時都會自動同步。登出後，這台裝置上的資料仍會保留。
          </p>
        </div>
        <PasswordForm />
      </section>
    )
  }

  if (sent) {
    return (
      <section>
        <h2>帳號與雲端同步</h2>
        <div className="card form">
          {sent === 'signup' ? (
            <p>
              確認信已寄到 <strong>{email}</strong>。請點信裡的連結完成確認，之後回到這裡用 Email ＋
              密碼登入。
            </p>
          ) : (
            <p>
              登入信已寄到 <strong>{email}</strong>。請點信裡的登入連結，會在瀏覽器打開本站並自動登入。
            </p>
          )}
          {isStandalone && (
            <p className="hint">
              信裡的連結會在 Safari 打開，不會回到這個主畫面 App。確認完成後，請回到這裡用密碼登入。
            </p>
          )}
          <p className="hint">沒收到的話請看垃圾郵件匣。</p>
          <div className="form-actions">
            <button
              type="button"
              className="primary"
              onClick={() => {
                setSent('')
                setMode('password')
              }}
            >
              回到密碼登入
            </button>
          </div>
        </div>
      </section>
    )
  }

  const emailInput = (
    <label>
      Email
      <input
        type="email"
        inputMode="email"
        autoComplete="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
      />
    </label>
  )

  return (
    <section>
      <h2>帳號與雲端同步</h2>
      <p className="hint">登入後，自訂單字、複習進度和目標設定會同步到你所有的裝置。</p>
      <div className="seg" role="tablist">
        <button
          type="button"
          className={mode === 'password' ? 'active' : ''}
          onClick={() => {
            setMode('password')
            setMsg('')
          }}
        >
          密碼登入
        </button>
        <button
          type="button"
          className={mode === 'link' ? 'active' : ''}
          onClick={() => {
            setMode('link')
            setMsg('')
          }}
        >
          Email 連結
        </button>
      </div>
      {mode === 'password' ? (
        <form className="card form" onSubmit={signIn}>
          {emailInput}
          <label>
            密碼
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {msg && <p className="error">{msg}</p>}
          <div className="form-actions">
            <button type="submit" className="primary" disabled={busy}>
              {busy ? '處理中…' : '登入'}
            </button>
            <button type="button" className="secondary" disabled={busy} onClick={signUp}>
              註冊
            </button>
          </div>
          <p className="hint">
            以前用 Email 連結登入、還沒有密碼？請在 Safari 用「Email 連結」登入一次，到這頁設定密碼。忘記密碼也一樣。
          </p>
        </form>
      ) : (
        <form className="card form" onSubmit={sendLink}>
          {emailInput}
          {isStandalone && (
            <p className="hint">
              提醒：信裡的連結會在 Safari 打開，主畫面 App 不會因此登入。在主畫面 App 請用「密碼登入」。
            </p>
          )}
          {msg && <p className="error">{msg}</p>}
          <div className="form-actions">
            <button type="submit" className="primary" disabled={busy}>
              {busy ? '寄送中…' : '寄送登入連結'}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
