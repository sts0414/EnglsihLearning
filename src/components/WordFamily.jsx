import { speak } from '../speak.js'

// 字卡背面與單字列表共用：不規則變化（過去式、複數…）與同字族的衍生字
// stop：在字卡上點字族不要觸發翻牌；show：'all'（字卡背面）、'forms'、'family'（單字列表分開顯示）
export default function WordFamily({ word, stop = false, show = 'all' }) {
  const forms = show !== 'family' && word.forms
  const family = show !== 'forms' && word.family?.length > 0
  const tap = (text) => (e) => {
    if (stop) e.stopPropagation()
    speak(text)
  }
  if (!forms && !family) return null
  return (
    <div className="family">
      {forms && <div className="forms">變化：{word.forms}</div>}
      {family && (
        <>
          {show === 'all' && <div className="family-title">同字族</div>}
          <ul className="family-list">
            {word.family.map((m) => (
              <li key={m.word}>
                <button className="word-btn family-word" onClick={tap(m.word)}>
                  {m.word} <span className="spk">🔊</span>
                </button>
                <span className="family-zh">{m.zh}</span>
                {m.own && <span className="own-note">有自己的字卡，意思不同</span>}
                {m.forms && <span className="forms">變化：{m.forms}</span>}
                {m.example && (
                  <button className="example example-btn" onClick={tap(m.example)}>
                    {m.aiExample && <span className="ai-tag">AI</span>} {m.example} <span className="spk">🔊</span>
                  </button>
                )}
                {m.exampleZh && <span className="example-zh">{m.exampleZh}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
