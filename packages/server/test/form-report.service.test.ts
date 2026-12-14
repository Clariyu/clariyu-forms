import { FieldKindEnum } from '@heyform-inc/shared-types-enums'
import assert from 'assert'

import { FormReportResolver } from '../src/resolver/form/form-report.resolver'
import { FormReportService } from '../src/service/form-report.service'
import { OTHER_CHOICE_ID } from '@heyform-inc/answer-utils'

const choices = [
  { id: 'motion', label: 'Motion' },
  { id: 'producer', label: 'Producer' }
]

async function generate(fields: any[], answers: any[][]) {
  let saved: any
  const service = new FormReportService(
    {
      findOne: async () => null,
      create: async (data: any) => {
        saved = data
        return { id: 'report' }
      }
    } as any,
    { findById: async () => ({ fields }) } as any,
    {} as any,
    { findAllByForm: async () => answers.map(row => ({ answers: row })) } as any,
    {} as any
  )

  await service.generate('form')
  return Object.fromEntries(saved.responses.map((row: any) => [row.id, row.chooses]))
}

function answer(id: string, kind: FieldKindEnum, value: unknown) {
  return { id, kind, value }
}

async function testCountsOtherAnswersBesideOptions() {
  const role = {
    id: 'role',
    kind: FieldKindEnum.MULTIPLE_CHOICE,
    properties: { allowOther: true, allowBlankOther: true, choices }
  }
  const legacy = {
    id: 'legacy',
    kind: FieldKindEnum.PICTURE_CHOICE,
    properties: { choices }
  }
  const plain = { id: 'plain', kind: FieldKindEnum.MULTIPLE_CHOICE, properties: { choices } }
  const yesNo = {
    id: 'yes-no',
    kind: FieldKindEnum.YES_NO,
    properties: {
      choices: [
        { id: 'yes', label: 'Yes' },
        { id: 'no', label: 'No' }
      ]
    }
  }
  const chooses = await generate(
    [role, legacy, plain, yesNo],
    [
      [
        answer('role', role.kind, { value: ['motion'] }),
        answer('legacy', legacy.kind, { value: [], other: 'Old typed answer' }),
        answer('plain', plain.kind, { value: ['motion'] }),
        answer('yes-no', yesNo.kind, 'yes')
      ],
      [answer('role', role.kind, { value: [], other: 'Editor' })],
      // A blank "Other" counts, too.
      [answer('role', role.kind, { value: [], other: '' })]
    ]
  )

  assert.deepStrictEqual(chooses.role, [
    { id: 'motion', count: 1 },
    { id: 'producer', count: 0 },
    { id: OTHER_CHOICE_ID, count: 2 }
  ])
  // Other answers saved before "Other" was turned off still get a row.
  assert.deepStrictEqual(chooses.legacy, [
    { id: 'motion', count: 0 },
    { id: 'producer', count: 0 },
    { id: OTHER_CHOICE_ID, count: 1 }
  ])
  // Every choice question stores an Other count, so a report without one is from before they were counted.
  assert.deepStrictEqual(chooses.plain, [
    { id: 'motion', count: 1 },
    { id: 'producer', count: 0 },
    { id: OTHER_CHOICE_ID, count: 0 }
  ])
  assert.deepStrictEqual(chooses['yes-no'], [
    { id: 'yes', count: 1 },
    { id: 'no', count: 0 }
  ])
}

async function rebuildsReport(fields: any[], responses: any[]) {
  let queued = false
  const resolver = new FormReportResolver(
    {
      findById: async () => ({ responses }),
      addQueue: async () => {
        queued = true
      }
    } as any,
    { findAllGroupInFieldIds: async () => [] } as any
  )

  await resolver.formReport({ fields } as any, { formId: 'form' } as any)
  return queued
}

async function testRebuildsReportsSavedBeforeOtherWasCounted() {
  // "Other" has since been turned off, but answers given before that still need counting.
  const fields = [{ id: 'role', kind: FieldKindEnum.MULTIPLE_CHOICE, properties: { choices } }]
  const legacy = [{ id: 'role', chooses: [{ id: 'motion', count: 1 }] }]
  const current = [
    { id: 'role', chooses: [...legacy[0].chooses, { id: OTHER_CHOICE_ID, count: 0 }] }
  ]

  assert.strictEqual(await rebuildsReport(fields, legacy), true)
  assert.strictEqual(await rebuildsReport(fields, current), false)
}

// Each choice: times ranked, the sum of its positions and points (top of N = N, unranked = 0).
// A skipped optional ranking ([]) isn't a response.
async function testTotalsRankings() {
  const rank = {
    id: 'rank',
    kind: FieldKindEnum.RANKING,
    properties: {
      rankCount: 2,
      choices: [...choices, { id: 'writer', label: 'Writer' }]
    }
  }
  const chooses = await generate(
    [rank],
    [
      [answer('rank', rank.kind, ['producer', 'motion'])],
      [answer('rank', rank.kind, ['producer', 'writer'])],
      [answer('rank', rank.kind, [])]
    ]
  )

  assert.deepStrictEqual(chooses.rank, [
    { id: 'motion', count: 1, positionTotal: 2, points: 1 },
    { id: 'producer', count: 2, positionTotal: 2, points: 4 },
    { id: 'writer', count: 1, positionTotal: 2, points: 1 }
  ])
}

async function testTalliesChoiceMatrices() {
  const grid = {
    id: 'grid',
    kind: FieldKindEnum.CHOICE_MATRIX,
    properties: {
      matrixRows: [
        { id: 'fishing', label: 'Fishing' },
        { id: 'cooking', label: 'Cooking' }
      ],
      matrixColumns: [
        { id: 'love', label: 'Love it' },
        { id: 'okay', label: "It's okay" }
      ]
    }
  }
  const chooses = await generate(
    [grid],
    [
      [
        answer('grid', grid.kind, [
          { rowId: 'fishing', columnId: 'love' },
          { rowId: 'cooking', columnId: 'okay' }
        ])
      ],
      // A row left out isn't counted for that row.
      [answer('grid', grid.kind, [{ rowId: 'fishing', columnId: 'love' }])],
      // Picks for rows or columns the question no longer has are ignored.
      [answer('grid', grid.kind, [{ rowId: 'gone', columnId: 'love' }])]
    ]
  )

  assert.deepStrictEqual(chooses.grid, [
    {
      id: 'fishing',
      count: 2,
      columns: [
        { id: 'love', count: 2 },
        { id: 'okay', count: 0 }
      ]
    },
    {
      id: 'cooking',
      count: 1,
      columns: [
        { id: 'love', count: 0 },
        { id: 'okay', count: 1 }
      ]
    }
  ])
}

async function run() {
  await testCountsOtherAnswersBesideOptions()
  await testTotalsRankings()
  await testTalliesChoiceMatrices()
  await testRebuildsReportsSavedBeforeOtherWasCounted()
}

run().catch(error => {
  console.error(error)
  process.exit(1)
})
