// 單字資料合併腳本：NGSL 1.2 + TSL 1.2 + BSL 1.20 + ECDICT 中文釋義 → src/data/words.json
//
// 用法：
//   1. 下載 ECDICT 到 data-src/ecdict.csv（約 66 MB，不放進 git）：
//      curl -L -o data-src/ecdict.csv https://raw.githubusercontent.com/skywind3000/ECDICT/master/ecdict.csv
//   2. npm run build:words
//
// 來源與授權：
//   NGSL 1.2、TSL 1.2：Browne, C., Culligan, B. & Phillips, J.，CC BY-SA 4.0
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
  affordable: { pos: 'adj.', zh: 'adj. 負擔得起的；價格合理的' },
}

// ---- 讀 ECDICT，只保留需要的字 ----
const ecdictPath = path('data-src/ecdict.csv')
if (!existsSync(ecdictPath)) {
  console.error('找不到 data-src/ecdict.csv，請先依照檔案開頭的說明下載。')
  process.exit(1)
}

const ngsl = readList('data-src/NGSL_1.2_stats.csv', 'NGSL')
const tsl = readList('data-src/TSL_1.2_stats.csv', 'TSL')
const wanted = new Map()
const extra = new Set() // 查字典用的替代拼法
for (const w of [...ngsl, ...tsl]) {
  const key = w.word.toLowerCase()
  if (!wanted.has(key)) wanted.set(key, w) // 同一個字只留一筆（NGSL 優先）
}

// BSL：已在 NGSL/TSL 的字只加上 bsl 標記，其餘當新字（list: 'BSL'）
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

const stripAccents = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
for (const k of [...wanted.keys()]) {
  for (const alt of [stripAccents(k), k.replace(/-/g, '')]) if (!wanted.has(alt)) extra.add(alt)
}
const dict = new Map()
const ecdict = parseCsv(readFileSync(ecdictPath, 'utf8'))
const header = ecdict[0]
const col = (name) => header.indexOf(name)
const [cWord, cPhon, cTrans, cBnc, cFrq] = ['word', 'phonetic', 'translation', 'bnc', 'frq'].map(col)
for (const r of ecdict) {
  const key = (r[cWord] || '').toLowerCase()
  if (!wanted.has(key) && !extra.has(key)) continue
  // 同一字有大小寫不同的多筆時，優先用小寫那筆
  if (dict.has(key) && r[cWord] !== key) continue
  dict.set(key, { phonetic: r[cPhon], translation: r[cTrans] || '', freq: Number(r[cBnc]) || Number(r[cFrq]) || 1e9 })
}

// BSL 新字依詞頻排名（越常見越前面），複習時新卡才會先出常用字
bslNew
  .sort((a, b) => (dict.get(a.word.toLowerCase())?.freq ?? 1e9) - (dict.get(b.word.toLowerCase())?.freq ?? 1e9))
  .forEach((w, i) => (w.rank = i + 1))

// ---- 輸出 ----
const out = []
const missing = []
for (const [key, w] of wanted) {
  // 找不到時試試去掉重音符號（résumé → resume）、連字號（by-law → bylaw）
  const d = dict.get(key) || dict.get(stripAccents(key)) || dict.get(key.replace(/-/g, ''))
  const { pos, zh } = OVERRIDES[key] || (d ? cleanTranslation(d.translation) : { pos: '', zh: '' })
  if (!zh) missing.push(w.word)
  out.push({
    word: w.word,
    pos,
    zh,
    ...(d?.phonetic ? { ipa: d.phonetic } : {}),
    list: w.list,
    rank: w.rank,
    ...(w.list !== 'BSL' && bslSet.has(key) ? { bsl: true } : {}),
  })
}

writeFileSync(path('src/data/words.json'), JSON.stringify(out) + '\n')
console.log(`完成：NGSL ${ngsl.length}、TSL ${tsl.length}、BSL ${bslWords.length}（新字 ${bslNew.length}），合併後 ${out.length} 字`)
console.log(`缺少中文釋義 ${missing.length} 字：${missing.slice(0, 30).join(', ')}${missing.length > 30 ? '…' : ''}`)
