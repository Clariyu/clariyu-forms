import {
  CHOICE_FIELD_KINDS,
  FieldKindEnum,
  RATING_FIELD_KINDS
} from '@heyform-inc/shared-types-enums'
import { IconChevronDown, IconChevronRight } from '@tabler/icons-react'
import { FC, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { helper, toFixed } from '@heyform-inc/utils'

import { useFormStore } from '@/store'

import FormReportSubmissions, { FormReportOtherAnswers } from './Submissions'

interface FormReportItemProps {
  index: number
  response: any
  isHideFieldEnabled?: boolean
}

interface ChoicesProps {
  // The question the choices belong to; its typed "Other" entries load on demand.
  fieldId?: string
  chooses: any[]
}

interface RatingsProps extends ChoicesProps {
  length: number
}

const Choices: FC<ChoicesProps> = ({ fieldId, chooses }) => {
  const { t } = useTranslation()
  const total = useMemo(
    () => chooses.reduce((prev, next) => prev + (next.count || 0), 0) || 1,
    [chooses]
  )
  const [isOtherOpen, setIsOtherOpen] = useState(false)

  return (
    <div className="heyform-report-chart">
      {chooses.map((row, index) => {
        const percent = `${toFixed(((row.count || 0) * 100) / total)}%`
        const canExpand = row.isOther && row.count > 0 && fieldId
        const ChevronIcon = isOtherOpen ? IconChevronDown : IconChevronRight

        const bar = (
          <>
            <div
              className="heyform-report-chart-background"
              style={{
                width: percent
              }}
            />
            <div className="heyform-report-chart-content">
              <span className="heyform-report-chart-percent flex items-center gap-1">
                {canExpand && <ChevronIcon className="h-4 w-4" />}
                {row.label} · {percent}
              </span>
              <span className="heyform-report-chart-count">
                {t('form.analytics.report.submission', { count: row.count || 0 })}
              </span>
            </div>
          </>
        )

        if (!canExpand) {
          return (
            <div key={index} className="heyform-report-chart-item">
              {bar}
            </div>
          )
        }

        return (
          <div key={index}>
            <button
              type="button"
              className="heyform-report-chart-item block w-full text-left"
              aria-expanded={isOtherOpen}
              onClick={() => setIsOtherOpen(open => !open)}
            >
              {bar}
            </button>
            {isOtherOpen && <FormReportOtherAnswers fieldId={fieldId} />}
          </div>
        )
      })}
    </div>
  )
}

const Ratings: FC<RatingsProps> = ({ length, chooses }) => {
  const { t } = useTranslation()
  const arrays = Array.from<number>({ length }).map((_, index) => index + 1)
  const total = chooses.filter(c => helper.isNumeric(c)).reduce((prev, next) => prev + next, 0)

  return (
    <div className="heyform-report-chart">
      {arrays.map((row, index) => {
        const count = chooses[row] || 0
        const percent = `${toFixed((count * 100) / total)}%`

        return (
          <div key={index} className="heyform-report-chart-item">
            <div
              className="heyform-report-chart-background"
              style={{
                width: percent
              }}
            />
            <div className="heyform-report-chart-content">
              <span className="heyform-report-chart-percent">
                {row} · {total > 0 ? Math.round((count * 100) / total) : 0}%
              </span>
              <span className="heyform-report-chart-count">
                {t('form.analytics.report.submission', { count })}
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// A grid question: one row per grid row, one cell per column with its count and its share of that row's
// answers. The more people picked a cell, the stronger its tint; each row's most picked cell is bold.
const Matrix: FC<ChoicesProps> = ({ chooses }) => {
  const { t } = useTranslation()
  const columns: any[] = chooses[0]?.columns || []

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-1 text-sm/6">
        <thead>
          <tr>
            <th />
            {columns.map(column => (
              <th key={column.id} className="px-2 text-center font-medium">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {chooses.map(row => {
            const total = row.count || 0
            const top = Math.max(...(row.columns || []).map((cell: any) => cell.count || 0), 0)

            return (
              <tr key={row.id}>
                <th className="py-1 pr-3 text-left font-medium">
                  {row.label}
                  <div className="text-xs font-normal opacity-60">
                    {t('form.analytics.report.submission', { count: total })}
                  </div>
                </th>
                {(row.columns || []).map((cell: any) => {
                  const share = total > 0 ? (cell.count || 0) / total : 0

                  return (
                    <td
                      key={cell.id}
                      className={`rounded-md px-2 py-1 text-center ${cell.count > 0 && cell.count === top ? 'font-semibold' : ''}`}
                      style={{
                        background: `color-mix(in srgb, var(--heyform-report-chart) ${Math.round(4 + share * 36)}%, transparent)`
                      }}
                    >
                      {cell.count || 0} · {toFixed(share * 100)}%
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// Choices ordered by points: the top of each ranking of N earns N, the last earns 1 and a choice
// left out earns 0, so "top 5 of 13" questions compare every choice. The bar is the share of the
// leader's points; the text gives the choice's average position among those who ranked it.
const Rankings: FC<ChoicesProps> = ({ chooses }) => {
  const { t } = useTranslation()

  const rows = useMemo(
    () =>
      chooses
        .map(row => ({
          ...row,
          points: row.points || 0,
          average: row.count > 0 ? Math.round((row.positionTotal / row.count) * 10) / 10 : 0
        }))
        .sort((a, b) => b.points - a.points || a.average - b.average),
    [chooses]
  )
  const max = Math.max(...rows.map(row => row.points), 1)

  return (
    <div className="heyform-report-chart">
      {rows.map((row, index) => (
        <div key={row.id} className="heyform-report-chart-item">
          <div
            className="heyform-report-chart-background"
            style={{
              width: `${toFixed((row.points * 100) / max)}%`
            }}
          />
          <div className="heyform-report-chart-content">
            <span className="heyform-report-chart-percent">
              {index + 1}. {row.label}
            </span>
            <span className="heyform-report-chart-count">
              {row.count > 0
                ? t('form.analytics.report.ranking', { count: row.count, average: row.average })
                : t('form.analytics.report.notRanked')}
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}

const FormReportItem: FC<FormReportItemProps> = ({ index, response, isHideFieldEnabled }) => {
  const { t } = useTranslation()

  const { form } = useFormStore()

  const isChoices = useMemo(() => CHOICE_FIELD_KINDS.includes(response.kind), [response.kind])
  const isRating = useMemo(() => RATING_FIELD_KINDS.includes(response.kind), [response.kind])
  const isRanking = response.kind === FieldKindEnum.RANKING
  const isMatrix =
    response.kind === FieldKindEnum.CHOICE_MATRIX && helper.isValidArray(response.chooses)

  const isHided = useMemo(
    () => isHideFieldEnabled && form?.customReport?.hiddenFields?.includes(response.id),
    [form?.customReport?.hiddenFields, isHideFieldEnabled, response.id]
  )

  const children = useMemo(() => {
    if (isChoices) {
      return <Choices fieldId={response.id} chooses={response.chooses} />
    } else if (isRating) {
      return <Ratings length={response.properties?.total} chooses={response.chooses} />
    } else if (isRanking) {
      return <Rankings chooses={response.chooses} />
    } else if (isMatrix) {
      return <Matrix chooses={response.chooses} />
    } else {
      return <FormReportSubmissions response={response} />
    }
  }, [isChoices, isRating, isRanking, isMatrix, response])

  return (
    <li className="heyform-report-item">
      <div className="flex gap-4">
        <div className="heyform-report-question flex-1">
          {index}. {response.title}
        </div>
      </div>
      <div className="heyform-report-meta">
        {isRating
          ? t('form.analytics.report.submission2', {
              count: response.count,
              average: response.average
            })
          : t('form.analytics.report.submission', { count: response.count })}
      </div>

      {!isHided && <div className="heyform-report-content">{children}</div>}
    </li>
  )
}

const Skeleton = () => {
  return (
    <div>
      <div className="py-[0.3125rem]">
        <div className="skeleton h-3.5 w-72 rounded-sm"></div>
      </div>
      <div className="py-[0.3125rem]">
        <div className="skeleton h-3.5 w-24 rounded-sm"></div>
      </div>
    </div>
  )
}

export default Object.assign(FormReportItem, {
  Skeleton
})
