import { useTranslation } from 'react-i18next'

import WorkspaceBrandKit from './BrandKit'

// Clariyu: only the brand kit. HeyForm's "remove branding" switch is gone (our forms never show the badge).
export default function WorkspaceBranding() {
  const { t } = useTranslation()

  return (
    <section id="branding" className="border-accent-light border-b py-10">
      <h2 className="hf-section-title">{t('settings.branding.title')}</h2>

      <div className="mt-4 space-y-8">
        <WorkspaceBrandKit />
      </div>
    </section>
  )
}
