import { Answer, Choice, Property } from '@heyform-inc/shared-types-enums'

import { helper } from '@heyform-inc/utils'

// How many choices a respondent puts in order: properties.rankCount, or every choice when it's
// unset, not a whole number of at least 1, or more than there are choices.
export function getRankCount(properties?: Property): number {
  const total = helper.isArray(properties?.choices) ? properties!.choices!.length : 0
  const count = Number(properties?.rankCount)

  if (Number.isSafeInteger(count) && count >= 1 && count < total) {
    return count
  }

  return total
}

// The ranked choices, best first. Unknown ids (a choice deleted after the answer) are skipped.
export function rankingChoices(answer: Pick<Answer, 'value' | 'properties'>): Choice[] {
  const choices = answer.properties?.choices || []

  if (!helper.isArray(answer.value)) {
    return []
  }

  return (answer.value as unknown[])
    .map(id => choices.find(choice => choice.id === id))
    .filter(Boolean) as Choice[]
}

// "1. Fishing, 2. Cooking"
export function rankingAnswerText(answer: Pick<Answer, 'value' | 'properties'>): string {
  return rankingChoices(answer)
    .map((choice, index) => `${index + 1}. ${choice.label}`)
    .join(', ')
}
