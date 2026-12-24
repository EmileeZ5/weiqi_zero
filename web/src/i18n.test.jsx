import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, test } from 'vitest'
import { WORD_LIST, puzzleName, t } from './i18n.js'
import { saveSetting } from './settings.js'

const source = resolve(process.cwd(), 'src')

test('every sentence has all three translations, with the same gaps', () => {
  const gaps = (text) => [...new Set(text.match(/\{\w+\}/g))].sort().join()
  for (const [english, ...others] of WORD_LIST) {
    expect(others).toHaveLength(3)
    for (const other of others) expect([english, gaps(other)]).toEqual([english, gaps(english)])
  }
})

test('every sentence the screens ask for is in the list', () => {
  const known = new Set(WORD_LIST.map(([english]) => english))
  for (const file of readdirSync(source).filter((f) => /\.jsx?$/.test(f) && !f.includes('.test.') && f !== 'i18n.js')) {
    const code = readFileSync(resolve(source, file), 'utf8')
    for (const [, text] of code.matchAll(/\bt\('([^']+)'/g)) expect([file, text, known.has(text)]).toEqual([file, text, true])
  }
})

test('changes language and fills the gaps', () => {
  saveSetting('language', 'zh')
  expect(t('{n} moves', { n: 12 })).toBe('12 手')
  expect(puzzleName('Problem 45')).toBe('第 45 题')
  expect(t('a sentence nobody translated')).toBe('a sentence nobody translated')
  expect(document.documentElement.lang).toBe('zh')
  saveSetting('language', 'en')
  expect(puzzleName('Problem 45')).toBe('Problem 45')
})
