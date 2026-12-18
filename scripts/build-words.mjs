// 單字資料合併腳本：TSL 1.2 + BSL 1.20 + 大考中心字表 Level 3–6 + ECDICT 中文釋義 → src/data/words.json
//
// 用法：
//   1. 下載 ECDICT 到 data-src/ecdict.csv（約 66 MB，不放進 git）：
//      curl -L -o data-src/ecdict.csv https://raw.githubusercontent.com/skywind3000/ECDICT/master/ecdict.csv
//   2. npm run build:words
//
// 來源與授權：
//   TSL 1.2：Browne, C., Culligan, B. & Phillips, J.，CC BY-SA 4.0
//   （NGSL 常用字太簡單，2026-12 起不放進題庫）
//   大考中心高中英文參考詞彙表：阿東提供的字表全文（data-src/ceec_levels_raw.txt），只用 Level 3–6（1–2 太基礎）
//   BSL 1.20（Business Service List）：Browne, C. & Culligan, B.，CC BY-SA 4.0
//     官方只提供字母排序版，沒有頻率排名；BSL 新字的 rank 依 ECDICT 的 BNC/COCA 詞頻排序
//   ECDICT：skywind3000，MIT；簡體中文以 OpenCC（cn → twp）轉為台灣繁體
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import * as OpenCC from 'opencc-js'

const ROOT = new URL('..', import.meta.url)
const path = (p) => new URL(p, ROOT)

// ---- CSV 解析（支援引號與欄位內換行）----
function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

function readList(file, list) {
  const [, ...rows] = parseCsv(readFileSync(path(file), 'utf8'))
  return rows
    .filter((r) => r[0])
    .map((r) => ({ word: r[0].trim(), rank: Number(r[1]), list }))
}

// ---- 中文釋義整理 ----
const toTw = OpenCC.Converter({ from: 'cn', to: 'twp' })
const POS_RE = /^(n|v|vt|vi|adj|a|adv|ad|prep|conj|pron|num|art|int|interj|aux|abbr|pl)\.\s*/i
const POS_NAME = { a: 'adj', ad: 'adv', vt: 'v', vi: 'v', interj: 'int' }

function cleanTranslation(raw) {
  const all = raw
    .split('\\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('[网络]')) // 網路釋義品質不穩，不用
  // 一般釋義優先；沒有時才用 [计]、[医] 這類專業領域釋義（去掉標籤）
  const normal = all.filter((l) => !l.startsWith('['))
  const lines = normal.length ? normal : all.map((l) => l.replace(/^\[[^\]]*\]\s*/, ''))
  // 依詞性分組（vt./vi. 都算 v.），每個詞性最多 3 個意思
  const groups = new Map()
  for (const line of lines.slice(0, 4)) {
    const m = line.match(POS_RE)
    const pos = m ? (POS_NAME[m[1].toLowerCase()] || m[1].toLowerCase()) + '.' : ''
    const body = m ? line.slice(m[0].length) : line
    const senses = body
      .split(/[；;,，]/)
      .map((s) => s.replace(/（[^）]*）|\([^)]*\)/g, '').trim())
      .filter(Boolean)
    const list = groups.get(pos) || []
    for (const s of senses) if (!list.includes(s) && list.length < 3) list.push(s)
    groups.set(pos, list)
  }
  const posSet = [...groups.keys()].filter(Boolean)
  const parts = [...groups].filter(([, l]) => l.length).map(([p, l]) => (p ? p + ' ' : '') + l.join('；'))
  return { pos: posSet.join('/'), zh: toTw(parts.join('  ')) }
}

// ECDICT 釋義不理想的少數多益常見字，手動修正（台灣用語）
const OVERRIDES = {
  'résumé': { pos: 'n.', zh: 'n. 履歷；簡歷' },
  café: { pos: 'n.', zh: 'n. 咖啡館' },
  entrée: { pos: 'n.', zh: 'n. 主菜；入場許可' },
  online: { pos: 'adj./adv.', zh: 'adj. 線上的；網路上的  adv. 在網路上' },
  internet: { pos: 'n.', zh: 'n. 網際網路' },
  download: { pos: 'v./n.', zh: 'v. 下載  n. 下載的檔案' },
  login: { pos: 'n.', zh: 'n. 登入；登入帳號' },
  laptop: { pos: 'n.', zh: 'n. 筆記型電腦' },
  donut: { pos: 'n.', zh: 'n. 甜甜圈' },
  attendee: { pos: 'n.', zh: 'n. 出席者；與會者' },
  hacker: { pos: 'n.', zh: 'n. 駭客' },
  paralegal: { pos: 'n.', zh: 'n. 律師助理' },
  redesign: { pos: 'v./n.', zh: 'v. 重新設計  n. 重新設計' },
  reschedule: { pos: 'v.', zh: 'v. 重新安排時間；改期' },
  fiancé: { pos: 'n.', zh: 'n. 未婚夫' },
  affordable: { pos: 'adj.', zh: 'adj. 負擔得起的；價格合理的' },
}

// ---- 讀 ECDICT，只保留需要的字 ----
const ecdictPath = path('data-src/ecdict.csv')
if (!existsSync(ecdictPath)) {
  console.error('找不到 data-src/ecdict.csv，請先依照檔案開頭的說明下載。')
  process.exit(1)
}

const tsl = readList('data-src/TSL_1.2_stats.csv', 'TSL')
const wanted = new Map()
const extra = new Set() // 查字典用的替代拼法
for (const w of tsl) {
  const key = w.word.toLowerCase()
  if (!wanted.has(key)) wanted.set(key, w) // 同一個字只留一筆
}

// BSL：已在 TSL 的字只加上 bsl 標記，其餘當新字（list: 'BSL'）
const bslWords = readFileSync(path('data-src/BSL_1.20_alphabetized.txt'), 'utf8')
  .split(/\r?\n/)
  .slice(6) // 前 6 行是說明文字
  .map((s) => s.trim())
  .filter(Boolean)
const bslSet = new Set(bslWords.map((w) => w.toLowerCase()))
const bslNew = []
for (const word of bslWords) {
  const key = word.toLowerCase()
  if (!wanted.has(key)) {
    const w = { word, rank: 0, list: 'BSL' }
    wanted.set(key, w)
    bslNew.push(w)
  }
}

// 大考字表：原文是從 PDF 複製的，含頁碼、"LEVEL n" 標題、(1)(2) 字義編號、(ment)(s) 衍生字、斜線別名
// 每一行整理成一組候選拼法；最後挑第一個 ECDICT 查得到的當主要拼法
// PDF 換行造成的斷行，前一行已有主要拼法
const CEEC_SKIP = new Set([
  'goodby/bye-bye/bye',
  'mam(m)a/ma/mummy',
  'deficiency syndrome',
  'digital versatile disk',
  'emotional intelligence',
])
const CEEC_MIN_LEVEL = 3 // Level 1–2 太基礎，不放進題庫
const ceecEntries = []
{
  let level = 0
  for (let line of readFileSync(path('data-src/ceec_levels_raw.txt'), 'utf8').split(/\r?\n/)) {
    line = line.trim()
    const m = line.match(/^LEVEL (\d)/)
    if (m) level = Number(m[1])
    if (!line || m || /^\d+$/.test(line) || CEEC_SKIP.has(line) || level < CEEC_MIN_LEVEL) continue
    const alts = line
      .replace(/’/g, "'")
      .replace(/\([^)]*\)/g, '') // (1) (2)、(ment)、(s)、(motion)…
      .split('/')
      .map((s) => s.trim().replace(/\s+/g, ' '))
      .filter(Boolean)
    if (alts.length) ceecEntries.push({ level, alts })
  }
}
const ceecKeys = new Set(ceecEntries.flatMap((e) => e.alts.map((a) => a.toLowerCase())))

const stripAccents = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
for (const k of [...wanted.keys()]) {
  for (const alt of [stripAccents(k), k.replace(/-/g, '')]) if (!wanted.has(alt)) extra.add(alt)
}
const dict = new Map()
const ecdict = parseCsv(readFileSync(ecdictPath, 'utf8'))
const header = ecdict[0]
const col = (name) => header.indexOf(name)
const [cWord, cPhon, cTrans, cBnc, cFrq, cExch] = ['word', 'phonetic', 'translation', 'bnc', 'frq', 'exchange'].map(col)
for (const r of ecdict) {
  const key = (r[cWord] || '').toLowerCase()
  if (!wanted.has(key) && !extra.has(key) && !ceecKeys.has(key)) continue
  // 同一字有大小寫不同的多筆時，優先用小寫那筆
  if (dict.has(key) && r[cWord] !== key) continue
  dict.set(key, { phonetic: r[cPhon], translation: r[cTrans] || '', freq: Number(r[cBnc]) || Number(r[cFrq]) || 1e9, exchange: r[cExch] || '' })
}

// 大考：已在題庫（TSL/BSL）的字標上 ceec 級別；其餘當新字（list: 'CEEC'），同一字出現在多個級別時取最低級
const ceecLevel = new Map()
const ceecNew = []
for (const { level, alts } of ceecEntries) {
  const keys = alts.map((a) => a.toLowerCase())
  const known = keys.filter((k) => wanted.has(k))
  if (known.length) {
    for (const k of known) if (!ceecLevel.has(k)) ceecLevel.set(k, level)
    continue
  }
  const i = Math.max(0, keys.findIndex((k) => dict.get(k)?.translation))
  const key = keys[i]
  if (ceecLevel.has(key)) continue
  ceecLevel.set(key, level)
  const w = { word: alts[i], rank: 0, list: 'CEEC', level }
  wanted.set(key, w)
  ceecNew.push(w)
}
// 大考新字依級別、再依詞頻排名
ceecNew
  .sort((a, b) => a.level - b.level || (dict.get(a.word.toLowerCase())?.freq ?? 1e9) - (dict.get(b.word.toLowerCase())?.freq ?? 1e9))
  .forEach((w, i) => (w.rank = i + 1))

// BSL 新字依詞頻排名（越常見越前面），複習時新卡才會先出常用字
bslNew
  .sort((a, b) => (dict.get(a.word.toLowerCase())?.freq ?? 1e9) - (dict.get(b.word.toLowerCase())?.freq ?? 1e9))
  .forEach((w, i) => (w.rank = i + 1))

// ---- 不規則變化（過去式、複數、比較級…）：ECDICT exchange 欄位，只保留不照規則變的 ----
// exchange 格式：p:過去式/d:過去分詞/i:現在分詞/3:第三人稱單數/s:複數/r:比較級/t:最高級
const FORM_LABEL = { p: '過去式', d: '過去分詞', s: '複數', r: '比較級', t: '最高級' }
function regularForms(w, type) {
  const stem = w.replace(/e$/, '')
  const yStem = /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'i' : null
  // 重複字尾子音（stop → stopped、equip → equipped、dial → dialled）、c 加 k（panic → panicked）
  const dbl = /[aeiou][bdgklmnprt]$/.test(w) ? w + w.slice(-1) : /c$/.test(w) ? w + 'k' : null
  const suf = { p: ['ed'], d: ['ed'], s: ['s', 'es'], r: ['er'], t: ['est'] }[type]
  const out = new Set()
  for (const x of suf) {
    out.add(w + x)
    out.add(stem + x)
    out.add(w + x.replace(/^e/, ''))
    if (yStem) out.add(yStem + x.replace(/^(?=[^e])/, 'e'))
    if (dbl) out.add(dbl + x)
  }
  return out
}
function irregularForms(word, exchange) {
  if (!exchange || /[^a-z-]/.test(word)) return ''
  const parts = []
  const order = Object.keys(FORM_LABEL)
  const kvs = exchange.split('/').sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
  for (const kv of kvs) {
    const [type, value] = kv.split(':')
    if (!FORM_LABEL[type] || !value || /[^a-z-]/i.test(value)) continue
    const v = value.toLowerCase()
    if (v === word || regularForms(word, type).has(v)) continue
    const label = FORM_LABEL[type]
    const same = parts.find((p) => p.value === v)
    if (same) same.label += '/' + label
    else parts.push({ label, value: v })
  }
  return parts.map((p) => `${p.label} ${p.value}`).join('；')
}

// ---- 輸出 ----
const out = []
const missing = []
for (const [key, w] of wanted) {
  // 找不到時試試去掉重音符號（résumé → resume）、連字號（by-law → bylaw）
  const d = dict.get(key) || dict.get(stripAccents(key)) || dict.get(key.replace(/-/g, ''))
  const { pos, zh } = OVERRIDES[key] || (d ? cleanTranslation(d.translation) : { pos: '', zh: '' })
  if (!zh) missing.push(w.word)
  const forms = irregularForms(key, d?.exchange)
  out.push({
    word: w.word,
    pos,
    zh,
    ...(d?.phonetic ? { ipa: d.phonetic } : {}),
    ...(forms ? { forms } : {}),
    list: w.list,
    rank: w.rank,
    ...(w.list === 'TSL' && bslSet.has(key) ? { bsl: true } : {}),
    ...(ceecLevel.has(key) ? { ceec: ceecLevel.get(key) } : {}),
  })
}

// ---- 字族：同一字族（名詞、形容詞、副詞等衍生字）合併成一張卡 ----
// data-src/word-families.txt 每行一個字族，第一個字是主卡，其餘併進主卡的 family
// 字前面加 + 的是意思差很多、保留自己字卡的字（accounting、generation…）：
//   它和主卡都會在「同字族」列出整個字族，標 own: true 表示有自己的字卡
// 清單先用字尾規則找出候選，再人工刪掉拼字像但意思無關的（rot/rotate、sweat/sweater…）
const byWord = new Map(out.map((w) => [w.word.toLowerCase(), w]))
const absorbed = new Set()
let familyCount = 0
let ownCount = 0
const entry = ({ rank, family, ...m }, own) => ({ ...m, ...(own ? { own: true } : {}) })
for (const line of readFileSync(path('data-src/word-families.txt'), 'utf8').split(/\r?\n/)) {
  const tokens = line.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (tokens.length < 2) continue
  const h = byWord.get(tokens[0])
  if (!h) continue
  const members = tokens
    .slice(1)
    .map((t) => ({ w: byWord.get(t.replace(/^\+/, '')), own: t.startsWith('+') }))
    .filter(({ w }) => w && w !== h && !absorbed.has(w.word.toLowerCase()))
  if (!members.length) continue
  for (const m of members) if (!m.own) absorbed.add(m.w.word.toLowerCase())
  const cards = [h, ...members.filter((m) => m.own).map((m) => m.w)]
  const all = [{ w: h, own: true }, ...members]
  for (const c of cards) {
    // 主卡：併入的字在前、獨立字卡在後；獨立字卡：其他所有字族成員
    c.family = all.filter((m) => m.w !== c && !(c === h && m.w === h)).map((m) => entry(m.w, m.own))
  }
  familyCount++
  ownCount += cards.length - 1
}
const final = out.filter((w) => !absorbed.has(w.word.toLowerCase()))

writeFileSync(path('src/data/words.json'), JSON.stringify(final) + '\n')
console.log(`完成：TSL ${tsl.length}、BSL ${bslWords.length}（新字 ${bslNew.length}）、大考新字 ${ceecNew.length}，合併後 ${out.length} 字`)
console.log(`字族 ${familyCount} 組，併入主卡 ${absorbed.size} 字，保留獨立字卡 ${ownCount} 字，題庫共 ${final.length} 張卡`)
console.log(`缺少中文釋義 ${missing.length} 字：${missing.slice(0, 30).join(', ')}${missing.length > 30 ? '…' : ''}`)
