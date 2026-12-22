// 複習出題（純函式）：依熟悉度出選擇題或填空題。只負責出題與比對答案，下次複習時間由使用者自己按的評分決定
// 選擇題 { type: 'choice', dir: 'en2zh' | 'zh2en', options: [{ card, text, correct }] }
// 填空題 { type: 'cloze', answer, blanks: [{ text } | { blank } | { hidden }], inflected }（例句挖空）
//        { type: 'spell', answer }（沒有可用的例句時，看中文拼英文）
import { isSeen } from './srs.js'

// 連續按過幾次「困難／簡單」後改出填空題；按「忘記」時 reps 歸零，會退回選擇題
export const TYPING_REPS = 2

export function buildQuestion(card, state, cards, states, random = Math.random) {
  if ((state?.reps || 0) >= TYPING_REPS) return clozeFor(card) || { type: 'spell', answer: card.word }
  const dir = random() < 0.5 ? 'en2zh' : 'zh2en'
  const text = (c) => (dir === 'en2zh' ? shortMeaning(c.zh) : c.word)
  const options = [card, ...pickDistractors(card, cards, states, random)]
  return {
    type: 'choice',
    dir,
    options: shuffle(options, random).map((c) => ({ card: c, text: text(c), correct: c === card })),
  }
}

// ---- 選擇題 ----

const POS = /(?:^|\s)(?:[a-z]+\.\s*)+/gi

// 選項用的簡短中文：拿掉詞性（以免用詞性猜答案），每個詞性最多取兩個意思
export function shortMeaning(zh) {
  const groups = zh.split(POS).map((g) => g.trim()).filter(Boolean)
  const senses = groups.flatMap((g) => g.split(/[；;]/).map((s) => s.trim()).filter(Boolean).slice(0, 2))
  return [...new Set(senses)].slice(0, 4).join('；') || zh
}

function senses(zh) {
  return zh
    .replace(/[（(][^）)]*[）)]/g, '')
    .split(POS)
    .flatMap((g) => g.split(/[；;，,、/\s]+/))
    .map((s) => s.replace(/[的地]$/, ''))
    .filter(Boolean)
}

// 意思太接近：任兩個意思有連續兩個字相同，或單字意思包含在另一個意思裡（買／購買）
export function similarMeaning(a, b) {
  const near = (x, y) => {
    if (x.length > y.length) [x, y] = [y, x]
    if (x.length === 1) return y.includes(x)
    for (let i = 0; i < x.length - 1; i++) if (y.includes(x.slice(i, i + 2))) return true
    return false
  }
  const bs = senses(b)
  return senses(a).some((x) => bs.some((y) => near(x, y)))
}

const familyWords = (c) => [c.word, ...(c.family || []).map((m) => m.word)].map((w) => w.toLowerCase())
const mainPos = (c) => (c.pos || '').split('/')[0].trim()

// 錯誤選項：先從看過的字抽（同詞性優先），不夠才從整個題庫補
export function pickDistractors(card, cards, states, random = Math.random, count = 2) {
  const wasSeen = (c) => isSeen(c, states[c.id]) || !!states[c.id]?.due || !!states[c.id]?.mastered
  const samePos = (c) => mainPos(c) === mainPos(card)
  const pool = shuffle(cards, random)
  const seen = pool.filter(wasSeen)
  const tiers = [seen.filter(samePos), seen, pool.filter(samePos), pool]
  const picked = []
  for (const tier of tiers) {
    for (const c of tier) {
      if (picked.length === count) return picked
      const clash = [card, ...picked].some((p) => {
        const family = familyWords(p)
        return familyWords(c).some((w) => family.includes(w)) || similarMeaning(p.zh, c.zh)
      })
      if (!clash) picked.push(c)
    }
  }
  return picked
}

function shuffle(list, random) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// ---- 填空題 ----

// 一個字的規則變化（複數、第三人稱、過去式、進行式、比較級），多產生幾個不存在的拼法沒關係，只用來比對
function inflect(w) {
  const out = [`${w}s`, `${w}es`, `${w}ed`, `${w}ing`, `${w}er`, `${w}est`]
  if (/e$/.test(w)) out.push(`${w}d`, `${w}r`, `${w}st`, `${w.slice(0, -1)}ing`)
  if (/ie$/.test(w)) out.push(`${w.slice(0, -2)}ying`)
  if (/[^aeiou]y$/.test(w)) out.push(...['ies', 'ied', 'ier', 'iest'].map((s) => w.slice(0, -1) + s))
  if (/[aeiou][^aeiouwxy]$/.test(w)) out.push(...['ed', 'ing', 'er', 'est'].map((s) => w + w.at(-1) + s))
  if (/fe?$/.test(w)) out.push(w.replace(/fe?$/, 'ves'))
  return out
}

// 片語常用動詞的不規則變化（bring forward → brought forward）；字庫的單字用字卡上的 forms
const IRREGULAR = Object.fromEntries(
  `be is are was were been being|break broke broken|bring brought|build built|buy bought|catch caught|come came
  |deal dealt|do did done|draw drew drawn|drive drove driven|fall fell fallen|feel felt|find found|get got gotten
  |give gave given|go went gone|grow grew grown|hang hung|have has had|hold held|keep kept|know knew known|lay laid
  |lead led|leave left|make made|meet met|pay paid|run ran|see saw seen|sell sold|send sent|speak spoke spoken
  |spend spent|stand stood|take took taken|tell told|think thought|throw threw thrown|wear wore worn|write wrote written`
    .split('|')
    .map((line) => line.trim().split(' '))
    .map(([base, ...rest]) => [base, rest]),
)

// 原形以外的變化形：規則變化＋字卡上的不規則變化（forms，例如「過去式 rewrote；過去分詞 rewritten」）
export function variants(card) {
  const word = card.word.toLowerCase()
  const parts = word.split(' ')
  const out = new Set(card.forms?.toLowerCase().match(/[a-z][a-z'-]*/g) || [])
  // 片語可能變化第一個字（carried out）或最後一個字（business trips）
  for (const i of new Set([0, parts.length - 1])) {
    for (const v of [...inflect(parts[i]), ...(IRREGULAR[parts[i]] || [])]) out.add(parts.map((p, j) => (j === i ? v : p)).join(' '))
  }
  out.delete(word)
  return [...out]
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// 把例句裡的單字挖空；答案是句子裡實際出現的形式（approved），找不到就回傳 null
export function clozeFor(card) {
  if (!card.example) return null
  const word = card.word.toLowerCase()
  const forms = [word, ...variants(card)].sort((a, b) => b.length - a.length)
  const example = card.example.replace(/’/g, "'")
  // 前後不能接字母，避免挖到別的字的一部分；先找獨立的字，沒有才挖複合字的一部分（50-acre）
  const splitBy = (edge) =>
    example.split(new RegExp(`(?<![${edge}])(${forms.map(escapeRe).join('|')})(?![${edge}])`, 'giu'))
  let pieces = splitBy('\\p{L}\\p{N}\\-') // 奇數位置是比對到的字
  if (pieces.length === 1) pieces = splitBy('\\p{L}\\p{N}')
  const found = pieces.filter((_, i) => i % 2)
  if (!found.length) return null
  const answer = found.find((f) => f.toLowerCase() === word) || found[0]
  const blanks = pieces.map((text, i) => {
    if (i % 2 === 0) return { text }
    // 同一句裡的其他變化形也要遮住，才不會洩漏答案
    return text.toLowerCase() === answer.toLowerCase() ? { blank: text } : { hidden: text }
  })
  return { type: 'cloze', answer, blanks, inflected: answer.toLowerCase() !== word }
}

// 提示：每個字只留第一個字母，例如 approved → a_______
export function hintFor(answer) {
  return answer.replace(/[\p{L}\p{N}]+/gu, (w) => w[0] + '_'.repeat(w.length - 1))
}

// 看中文作答時，中文釋義裡若夾著答案就遮住
export function maskWord(zh, word) {
  return zh.replace(new RegExp(`(?<![a-z])${escapeRe(word)}(?![a-z])`, 'gi'), '＿＿')
}

// ---- 比對打字的答案 ----

// 忽略大小寫、重音符號、全形、空白與連字號（e-book = ebook）
const normalize = (s) =>
  s.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[‘’]/g, "'").toLowerCase().replace(/[\s\-‐-―]+/g, '')

// 'correct' 答對、'form' 字對但形式不同（該填 approved 卻填 approve）、'near' 只差一個字母、'wrong' 答錯
export function checkTyped(input, answer, card) {
  const typed = normalize(input)
  const target = normalize(answer)
  if (typed === target) return 'correct'
  if ([card.word, ...variants(card)].some((v) => normalize(v) === typed)) return 'form'
  return target.length >= 4 && oneEditApart(typed, target) ? 'near' : 'wrong'
}

// 多一個、少一個、錯一個字母，或相鄰兩個字母對調
function oneEditApart(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  const rest = (s, n) => s.slice(i + n)
  return (
    rest(a, 1) === rest(b, 1) ||
    rest(a, 1) === rest(b, 0) ||
    rest(a, 0) === rest(b, 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && rest(a, 2) === rest(b, 2))
  )
}
