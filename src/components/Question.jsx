import { useState } from 'react'
import { checkTyped, hintFor, maskWord, shortMeaning } from '../quiz.js'
import { speak } from '../speak.js'

// 複習的一題：選擇題（英選中、中選英）或填空題（例句挖空、看中文拼英文）
// 作答後呼叫 onAnswer({ status, picked, typed })；status：correct / form / near / wrong / skipped
export default function Question({ card, question: q, result, isNew, onAnswer }) {
  const choice = q.type === 'choice'
  const title = {
    choice: q.dir === 'en2zh' ? '選出中文意思' : '選出英文單字',
    cloze: '填入句子裡的單字',
    spell: '看中文拼出英文',
  }[q.type]

  return (
    <div className="card question">
      <div className="q-top">
        <span className="hint">{title}</span>
        {isNew && <span className="badge-new">新</span>}
      </div>

      {q.dir === 'en2zh' && (
        <div className="q-main">
          <span className="fc-word">{card.word}</span>
          {card.pos && <span className="pos">{card.pos}</span>}
          <button className="speak" onClick={() => speak(card.word)} aria-label="發音">🔊</button>
        </div>
      )}
      {(q.dir === 'zh2en' || q.type === 'spell') && (
        <div className="q-main">
          <span className="q-zh">{maskWord(shortMeaning(card.zh), card.word)}</span>
          {card.pos && <span className="pos">{card.pos}</span>}
        </div>
      )}
      {q.type === 'spell' && !result && <span className="blank">{hintFor(q.answer)}</span>}
      {q.type === 'cloze' && <Cloze card={card} question={q} revealed={!!result} />}

      {result && <Verdict result={result} question={q} />}
      {choice ? (
        <Options question={q} result={result} onAnswer={onAnswer} />
      ) : (
        !result && <Typing card={card} question={q} onAnswer={onAnswer} />
      )}
    </div>
  )
}

function Cloze({ card, question, revealed }) {
  return (
    <>
      <p className="q-sentence">
        {question.blanks.map((b, i) => {
          if (b.text !== undefined) return <span key={i}>{b.text}</span>
          const word = b.blank ?? b.hidden
          return <span key={i} className="blank">{revealed ? word : b.blank ? hintFor(word) : '＿＿'}</span>
        })}
      </p>
      {/* 自己加的例句可能沒有翻譯，改給單字的中文 */}
      <div className="example-zh">{card.exampleZh || maskWord(shortMeaning(card.zh), card.word)}</div>
      {question.inflected && !revealed && <div className="hint">這一格要填變化形（例如複數、過去式）。</div>}
    </>
  )
}

function Options({ question, result, onAnswer }) {
  return (
    <div className="options">
      {question.options.map((o, i) => (
        <button
          key={o.card.id}
          className={`option ${result ? (o.correct ? 'right' : result.picked === i ? 'wrong' : '') : ''}`}
          disabled={!!result}
          onClick={() => onAnswer({ status: o.correct ? 'correct' : 'wrong', picked: i })}
        >
          <span>{o.text}</span>
          {/* 作答後補上另一種語言，順便複習錯誤選項 */}
          {result && <small>{question.dir === 'en2zh' ? o.card.word : shortMeaning(o.card.zh)}</small>}
        </button>
      ))}
      {!result && (
        <button className="link" onClick={() => onAnswer({ status: 'skipped' })}>不確定，直接看答案</button>
      )}
    </div>
  )
}

function Typing({ card, question, onAnswer }) {
  const [text, setText] = useState('')
  function submit(e) {
    e.preventDefault()
    if (text.trim()) onAnswer({ status: checkTyped(text, question.answer, card), typed: text.trim() })
  }
  return (
    <form className="typing" onSubmit={submit}>
      {/* 關掉自動更正與建議，避免手機鍵盤直接幫忙拼對 */}
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="輸入英文"
        aria-label="輸入英文答案"
        lang="en"
        autoFocus
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="done"
      />
      <button className="primary" type="submit" disabled={!text.trim()}>對答案</button>
      <button className="link" type="button" onClick={() => onAnswer({ status: 'skipped' })}>不確定，直接看答案</button>
    </form>
  )
}

function Verdict({ result, question }) {
  const { status, typed } = result
  const message = {
    correct: '答對了',
    form: '單字對了，形式不同',
    near: '很接近，只差一點',
    wrong: '答錯了',
    skipped: '看答案',
  }[status]
  return (
    <p className={`verdict ${status}`} role="status">
      {message}
      {question.type !== 'choice' && status !== 'correct' && (
        <small>
          正確答案：<strong>{question.answer}</strong>
          {typed && `，你輸入：${typed}`}
        </small>
      )}
    </p>
  )
}
