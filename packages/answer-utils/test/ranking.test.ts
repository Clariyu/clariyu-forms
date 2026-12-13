import { FieldKindEnum } from '@heyform-inc/shared-types-enums'
import { expect, test } from 'vitest'

import {
  ValidateError,
  answersToJson,
  answersToPlain,
  fieldValuesToAnswers,
  getRankCount,
  parsePlainAnswer,
  validateCondition
} from '../src'

const choices = ['Fishing', 'Cooking', 'Foraging', 'Stargazing'].map((label, index) => ({
  id: `c${index + 1}`,
  label
}))

function store(value: unknown, required = false, rankCount?: number) {
  return fieldValuesToAnswers(
    [
      {
        id: 'rank',
        title: 'Put your favorites in order',
        kind: FieldKindEnum.RANKING,
        validations: { required },
        properties: { choices, rankCount }
      } as any
    ],
    { rank: value }
  )
}

test('the number to rank defaults to every choice', () => {
  expect(getRankCount({ choices })).toBe(4)
  expect(getRankCount({ choices, rankCount: 2 })).toBe(2)
  // Too many, zero, negative, fractional or not a number all mean every choice
  for (const rankCount of [9, 0, -1, 2.5, 'two' as any]) {
    expect(getRankCount({ choices, rankCount })).toBe(4)
  }
  expect(getRankCount({})).toBe(0)
})

test('a ranking is stored as choice ids, best first', () => {
  expect(store(['c3', 'c1', 'c4', 'c2'], true)[0].value).toEqual(['c3', 'c1', 'c4', 'c2'])
  expect(store(['c2', 'c1'], true, 2)[0].value).toEqual(['c2', 'c1'])
})

test('a required ranking needs exactly the number to rank', () => {
  expect(() => store(['c1', 'c2'], true)).toThrow(ValidateError)
  expect(() => store(['c1'], true, 2)).toThrow(ValidateError)
  expect(() => store([], true)).toThrow(ValidateError)
  expect(() => store(undefined, true)).toThrow(ValidateError)
})

test('an optional ranking may be skipped or stop early', () => {
  expect(store(undefined)[0].value).toEqual([])
  expect(store([])[0].value).toEqual([])
  expect(store(['c4'])[0].value).toEqual(['c4'])
})

test('a ranking rejects unknown, repeated, extra or malformed entries', () => {
  for (const value of [
    ['c1', 'nope'],
    ['c1', 'c1'],
    ['c1', 'c2', 'c3'],
    [1, 2],
    'c1',
    { value: ['c1'] }
  ]) {
    expect(() => store(value, false, 2)).toThrow(ValidateError)
  }
})

test('a ranking reads as a numbered list', () => {
  const [answer] = store(['c2', 'c4', 'c1'], false, 3)

  expect(parsePlainAnswer(answer)).toBe('1. Cooking, 2. Stargazing, 3. Fishing')
  expect(answersToPlain([answer])).toBe(
    'Put your favorites in order\n1. Cooking, 2. Stargazing, 3. Fishing'
  )
  expect(answersToJson([answer]).rank).toEqual(['Cooking', 'Stargazing', 'Fishing'])
  expect(answersToJson([answer], { plain: true }).rank).toBe(
    '1. Cooking, 2. Stargazing, 3. Fishing'
  )
  // A choice deleted after the answer was given is left out
  expect(parsePlainAnswer({ ...answer, value: ['gone', 'c1'] })).toBe('1. Fishing')
})

test('logic can tell whether a ranking was answered', () => {
  const field = { id: 'rank', kind: FieldKindEnum.RANKING, properties: { choices } } as any

  expect(validateCondition(field, { comparison: 'is_not_empty' } as any, { rank: ['c1'] })).toBe(
    true
  )
  expect(validateCondition(field, { comparison: 'is_empty' } as any, { rank: [] })).toBe(true)
  expect(validateCondition(field, { comparison: 'is_empty' } as any, { rank: ['c1'] })).toBe(false)
})
