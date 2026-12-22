// 執行：npm test
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { buildQuestion, checkTyped, clozeFor, hintFor, pickDistractors, shortMeaning, similarMeaning } from './quiz.js'

const words = JSON.parse(readFileSync(new URL('./data/words.json', import.meta.url)))
const cards = words.map((w) => ({ ...w, id: `w:${w.word.toLowerCase()}` }))
const card = (word, extra) => ({ ...cards.find((c) => c.word === word), ...extra })

test('熟悉度：評過 2 次困難／簡單後出填空題，忘記（reps 歸零）退回選擇題', () => {
  const c = card('client', { example: 'We met an important client.' })
  assert.equal(buildQuestion(c, undefined, cards, {}).type, 'choice')
  assert.equal(buildQuestion(c, { reps: 1 }, cards, {}).type, 'choice')
  assert.equal(buildQuestion(c, { reps: 2 }, cards, {}).type, 'cloze')
  assert.equal(buildQuestion({ ...c, example: '' }, { reps: 2 }, cards, {}).type, 'spell')
  assert.equal(buildQuestion(c, { reps: 0, lapses: 1 }, cards, {}).type, 'choice')
})

test('選擇題：每張卡都有三個選項、一個正解，選項文字不重複', () => {
  for (const c of cards.filter((_, i) => i % 25 === 0)) {
    const { options } = buildQuestion(c, null, cards, {})
    assert.equal(options.length, 3, c.word)
    assert.equal(options.filter((o) => o.correct).length, 1)
    assert.equal(new Set(options.map((o) => o.text)).size, 3)
  }
})

test('錯誤選項優先用看過的字，並避開同字族與近義', () => {
  const seen = ['invoice', 'brochure', 'vacate', 'holiday'].map((w) => card(w)).filter((c) => c.id)
  const states = Object.fromEntries(seen.map((c) => [c.id, { seen: true }]))
  for (let i = 0; i < 20; i++) {
    const got = pickDistractors(card('vacation'), cards, states).map((c) => c.word).sort()
    assert.deepEqual(got, ['brochure', 'invoice'])
  }
  assert.ok(similarMeaning('v. 買', 'v. 購買；採購'))
  assert.ok(similarMeaning('n. 假期；休假', 'n. 假期'))
  assert.ok(!similarMeaning('n. 發票', 'n. 假期'))
})

test('選項中文去掉詞性', () => {
  assert.equal(shortMeaning('v. vi. 使空出；搬出；騰出'), '使空出；搬出')
  assert.equal(shortMeaning('n. 擷取；妨礙；截距  v. 攔截；阻止'), '擷取；妨礙；攔截；阻止')
  assert.equal(shortMeaning('核准'), '核准')
})

test('例句挖空：答案是句子裡實際的形式', () => {
  const answer = (word, example, extra) => clozeFor({ word, example, ...extra })?.answer
  assert.equal(answer('approve', 'The manager approved the budget.'), 'approved')
  assert.equal(answer('submit', 'She is submitting it.'), 'submitting')
  assert.equal(answer('policy', 'Two policies changed.'), 'policies')
  assert.equal(answer('mislead', 'It misled us.', { forms: '過去式/過去分詞 misled' }), 'misled')
  assert.equal(answer('carry out', 'They carried out a survey.'), 'carried out')
  assert.equal(answer('cost', 'A cost-effective plan at low cost.'), 'cost')
  assert.equal(answer('acre', 'A 50-acre site.'), 'acre')
  assert.equal(answer('bring forward', 'It was brought forward to 9 AM.'), 'brought forward')
  assert.equal(answer('art', 'We start a party.'), undefined)
  assert.equal(hintFor('carried out'), 'c______ o__')
})

test('比對打字答案', () => {
  const c = { word: 'approve' }
  assert.equal(checkTyped(' Approved ', 'approved', c), 'correct')
  assert.equal(checkTyped('approve', 'approved', c), 'form')
  assert.equal(checkTyped('aproved', 'approved', c), 'near')
  assert.equal(checkTyped('appoint', 'approved', c), 'wrong')
  assert.equal(checkTyped('ebook', 'e-book', { word: 'e-book' }), 'correct')
  assert.equal(checkTyped('resume', 'résumé', { word: 'résumé' }), 'correct')
})
