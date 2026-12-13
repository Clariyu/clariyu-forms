import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

import { Input, Switch } from '@/components'

import { useStoreContext } from '../../store'
import { RequiredSettingsProps } from './Required'

export default function RankingSettings({ field }: RequiredSettingsProps) {
  const { t } = useTranslation()
  const { dispatch } = useStoreContext()
  const total = field.properties?.choices?.length || 0

  const handleChange = useCallback(
    (key: string, value: any) => {
      dispatch({
        type: 'updateField',
        payload: {
          id: field.id,
          updates: {
            properties: {
              ...field.properties,
              [key]: value
            }
          }
        }
      })
    },
    [dispatch, field.id, field.properties]
  )

  // A whole number of at least 1; empty means every choice
  const handleCountChange = useCallback(
    (value: number | string) => {
      const number = Math.floor(Number(value))

      handleChange(
        'rankCount',
        value !== '' && Number.isSafeInteger(number) && number >= 1 ? number : undefined
      )
    },
    [handleChange]
  )

  return (
    <>
      <div className="flex items-center justify-between gap-x-3">
        <label className="text-sm/6" htmlFor="#">
          {t('form.builder.settings.ranking.count')}
        </label>
        <Input
          className="w-28"
          type="number"
          min={1}
          max={total || undefined}
          value={field.properties?.rankCount ?? ''}
          placeholder={String(t('form.builder.settings.ranking.all'))}
          onChange={handleCountChange}
        />
      </div>

      <div className="flex items-center justify-between">
        <label className="text-sm/6" htmlFor="#">
          {t('form.builder.settings.randomize')}
        </label>
        <Switch
          value={field.properties?.randomize}
          onChange={value => handleChange('randomize', value)}
        />
      </div>
    </>
  )
}
