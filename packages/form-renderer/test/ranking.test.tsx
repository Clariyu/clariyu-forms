// @vitest-environment jsdom
import { FieldKindEnum } from '@heyform-inc/shared-types-enums'
import { act } from 'react'
import { type Root, createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { FormRenderer } from '../src/Renderer'
import { initI18n } from '../src/i18n'

let root: Root
let container: HTMLDivElement

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  Object.assign(window, { heyform: { device: { mobile: true } } })
  initI18n()
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const LABELS = ['Fishing', 'Cooking', 'Foraging', 'Stargazing']

async function mount(required: boolean, rankCount?: number) {
  const onSubmit = vi.fn(async () => {})
  await act(async () =>
    root.render(
      <FormRenderer
        locale="en"
        form={{
          id: 'ranking-form',
          fields: [
            {
              id: 'rank',
              kind: FieldKindEnum.RANKING,
              title: 'Put your favorites in order.',
              validations: { required },
              properties: {
                rankCount,
                choices: LABELS.map((label, index) => ({ id: `c${index + 1}`, label }))
              }
            }
          ]
        }}
        onSubmit={onSubmit}
      />
    )
  )
  return onSubmit
}

function toggles() {
  return Array.from(container.querySelectorAll<HTMLButtonElement>('.heyform-ranking-toggle'))
}

function numbers() {
  return Array.from(container.querySelectorAll('.heyform-ranking-number')).map(
    node => node.textContent
  )
}

async function tap(label: string) {
  const button = toggles().find(node => node.textContent?.includes(label))!
  await act(async () => button.click())
}

async function submit() {
  await act(async () =>
    container.querySelector<HTMLButtonElement>('button[type="submit"]')!.click()
  )
}

test('tapping numbers the choices in place, and tapping again takes one out', async () => {
  await mount(true, 3)
  expect(container.querySelector('.heyform-select-helper')?.textContent).toBe(
    'Choose your top 3, in order'
  )

  await tap('Stargazing')
  await tap('Fishing')
  // The list keeps its order; only the numbers change
  expect(toggles().map(node => node.textContent)).toEqual([
    '2Fishing',
    'Cooking',
    'Foraging',
    '1Stargazing'
  ])
  expect(numbers()).toEqual(['2', '', '', '1'])
  expect(toggles()[3].getAttribute('aria-label')).toBe('Stargazing, rank 1')

  await tap('Stargazing')
  expect(numbers()).toEqual(['1', '', '', ''])
})

test('the chevrons swap a choice with its neighbor in the order', async () => {
  await mount(true)
  await tap('Fishing')
  await tap('Cooking')

  const higher = container.querySelector<HTMLButtonElement>('[aria-label="Rank Cooking higher"]')!
  expect(
    container.querySelector<HTMLButtonElement>('[aria-label="Rank Fishing higher"]')!.disabled
  ).toBe(true)
  await act(async () => higher.click())
  expect(numbers()).toEqual(['2', '1', '', ''])
})

test('once the number to rank is reached, the other choices are locked', async () => {
  await mount(true, 2)
  await tap('Fishing')
  await tap('Cooking')
  await tap('Foraging')

  expect(numbers()).toEqual(['1', '2', '', ''])
  expect(toggles()[2].getAttribute('aria-disabled')).toBe('true')
})

test('a required ranking submits only when complete, best first', async () => {
  const onSubmit = await mount(true, 2)

  await tap('Foraging')
  await submit()
  expect(onSubmit).not.toHaveBeenCalled()
  expect(container.querySelector('.heyform-validation-error')?.textContent).toBe('Rank 2 choices')

  await tap('Cooking')
  await submit()
  expect(onSubmit).toHaveBeenCalledOnce()
  expect(onSubmit.mock.calls[0][0]).toEqual({ rank: ['c3', 'c2'] })
})

test('an optional ranking can be skipped or left partly done', async () => {
  const onSubmit = await mount(false)

  await tap('Cooking')
  await submit()
  expect(onSubmit.mock.calls[0][0]).toEqual({ rank: ['c2'] })
})
