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

export default function Account({ session }) {
  const sync = useSyncState()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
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

  async function sendCode(e) {
    e.preventDefault()
    setBusy(true)
    setMsg('')
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    })
    setBusy(false)
    if (error) setMsg(`寄送失敗：${error.message}`)
    else setSent(true)
  }

  async function verify(e) {
    e.preventDefault()
    setBusy(true)
    setMsg('')
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: 'email',
    })
    setBusy(false)
    if (error) setMsg('驗證碼錯誤或已過期，請再試一次')
  }

  async function signOut() {
    await supabase.auth.signOut()
    setSent(false)
    setCode('')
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
      </section>
    )
  }

  return (
    <section>
      <h2>帳號與雲端同步</h2>
      <p className="hint">登入後，自訂單字和目標設定會同步到你所有的裝置。不需要密碼。</p>
      {!sent ? (
        <form className="card form" onSubmit={sendCode}>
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
          {msg && <p className="error">{msg}</p>}
          <div className="form-actions">
            <button type="submit" className="primary" disabled={busy}>
              {busy ? '寄送中…' : '寄送登入連結'}
            </button>
          </div>
        </form>
      ) : (
        <form className="card form" onSubmit={verify}>
          <p>
            登入信已寄到 <strong>{email}</strong>。請在手機上打開信，點信裡的登入連結，就會回到本站並自動登入。
          </p>
          <p className="hint">沒收到的話請看垃圾郵件匣。如果信裡有數字驗證碼，也可以輸入在下面。</p>
          <label>
            驗證碼（選填）
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={10}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="例如 123456"
            />
          </label>
          {msg && <p className="error">{msg}</p>}
          <div className="form-actions">
            <button type="submit" className="primary" disabled={busy}>
              {busy ? '驗證中…' : '登入'}
            </button>
            <button type="button" className="secondary" onClick={() => setSent(false)}>
              換 Email
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
