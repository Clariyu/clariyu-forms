import { IconChevronDown, IconChevronUp } from '@tabler/icons-react'
import clsx from 'clsx'
import type { FC, KeyboardEvent } from 'react'
import { useMemo } from 'react'

import { useTranslation } from '../utils'
import { fieldsToValidateRules, getRankCount, validate } from '@heyform-inc/answer-utils'
import { helper } from '@heyform-inc/utils'

import { FormField } from '../components'
import { useStore } from '../store'
import type { BlockProps } from './Block'
import { Block } from './Block'
import { Form } from './Form'
import { useChoicesOption } from './hook'

interface RankingOption {
  label: string
  value: string
}

interface RankingInputProps {
  options: RankingOption[]
  count: number
  value?: string[]
  onChange?: (value: string[]) => void
}

// Enter presses the focused button. Without this the form would also take it as "Next".
function keepEnterOnButton(event: KeyboardEvent<HTMLButtonElement>) {
  if (event.key === 'Enter') {
    event.stopPropagation()
  }
}

// Tapping a choice gives it the next number; tapping a numbered one takes it out and the rest
// close up. The chevrons on a numbered choice swap it with its neighbor in the order, so the
// list itself never moves under the respondent's finger.
function RankingInput({ options, count, value, onChange }: RankingInputProps) {
  const { t } = useTranslation()
  const ranked = Array.isArray(value) ? value : []
  const isFull = ranked.length >= count

  function handleToggle(id: string) {
    if (ranked.includes(id)) {
      onChange?.(ranked.filter(row => row !== id))
    } else if (!isFull) {
      onChange?.([...ranked, id])
    }
  }

  function handleMove(id: string, offset: number) {
    const from = ranked.indexOf(id)
    const to = from + offset

    if (from < 0 || to < 0 || to >= ranked.length) {
      return
    }

    const next = [...ranked]
    next[from] = next[to]
    next[to] = id
    onChange?.(next)
  }

  return (
    <div
      className={clsx('heyform-radio-group heyform-ranking-list', {
        'heyform-radio-group-disabled': isFull
      })}
    >
      {options.map(option => {
        const rank = ranked.indexOf(option.value) + 1
        const isRanked = rank > 0

        return (
          <div
            key={option.value}
            className={clsx('heyform-radio heyform-ranking-item', {
              'heyform-radio-selected': isRanked
            })}
          >
            <div className="heyform-radio-container">
              <button
                type="button"
                className="heyform-ranking-toggle"
                aria-label={
                  isRanked
                    ? t('{{label}}, rank {{rank}}', { label: option.label, rank })
                    : undefined
                }
                aria-pressed={isRanked}
                aria-disabled={!isRanked && isFull}
                onClick={() => handleToggle(option.value)}
                onKeyDown={keepEnterOnButton}
              >
                <span className="heyform-radio-hotkey heyform-ranking-number" aria-hidden="true">
                  {isRanked ? rank : ''}
                </span>
                <span className="heyform-radio-label">{option.label}</span>
              </button>

              {isRanked && (
                <div className="heyform-ranking-move">
                  <button
                    type="button"
                    aria-label={t('Rank {{label}} higher', { label: option.label })}
                    disabled={rank === 1}
                    onClick={() => handleMove(option.value, -1)}
                    onKeyDown={keepEnterOnButton}
                  >
                    <IconChevronUp />
                  </button>
                  <button
                    type="button"
                    aria-label={t('Rank {{label}} lower', { label: option.label })}
                    disabled={rank === ranked.length}
                    onClick={() => handleMove(option.value, 1)}
                    onKeyDown={keepEnterOnButton}
                  >
                    <IconChevronDown />
                  </button>
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export const Ranking: FC<BlockProps> = ({ field, ...restProps }) => {
  const { state } = useStore()
  const { t } = useTranslation()

  const [rule] = fieldsToValidateRules([field])
  const count = getRankCount(field.properties)

  // A copy, because shuffling sorts the list it is given in place
  const choices = useMemo(() => [...(field.properties?.choices || [])], [field.properties?.choices])
  const options: RankingOption[] = useChoicesOption(
    choices,
    field.properties?.randomize,
    state.translations?.[state.locale]?.[field.id]?.choices
  )

  // Only choices that still exist, in the order the respondent left them
  const stored = state.values[field.id]
  const initialValue = helper.isArray(stored)
    ? (stored as unknown[]).filter(
        (id, index, list) =>
          options.some(option => option.value === id) && list.indexOf(id) === index
      )
    : []

  return (
    <Block className="heyform-ranking" field={field} {...restProps}>
      <div className="heyform-select-helper" aria-live="polite">
        {count < options.length
          ? t('Choose your top {{count}}, in order', { count })
          : t('Choose all {{count}}, in order', { count })}
      </div>

      <Form
        field={field}
        initialValues={{ input: initialValue.slice(0, count) }}
        getValues={values => (helper.isValidArray(values?.input) ? values.input : undefined)}
      >
        <FormField
          name="input"
          rules={[
            {
              async validator(_, value) {
                const ranked = Array.isArray(value) ? value : []

                if (ranked.length < 1 && !rule.required) {
                  return
                }

                if (rule.required && ranked.length < count) {
                  throw new Error(t('Rank {{count}} choices', { count }))
                }

                try {
                  validate(rule, ranked)
                } catch (error) {
                  throw new Error(t((error as Error).message))
                }
              }
            }
          ]}
        >
          <RankingInput options={options} count={count} />
        </FormField>
      </Form>
    </Block>
  )
}
