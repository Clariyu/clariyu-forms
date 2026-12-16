// Clariyu: the brand kit carries custom CSS, and new forms start with the workspace's brand kit.
import assert from 'assert'

import { CreateFormResolver } from '../src/resolver/form/create-form.resolver'
import { CreateBrandKitResolver } from '../src/resolver/team/create-brand-kit.resolver'
import { UpdateBrandKitResolver } from '../src/resolver/team/update-brand-kit.resolver'
import { UseTemplateResolver } from '../src/resolver/template/use-template.resolver'
import { BrandKitService } from '../src/service/brand-kit.service'

const GLASS_CSS = `@import url('https://fonts.googleapis.com/css2?family=Work+Sans:wght@400;800&display=swap');
.heyform-radio-container { backdrop-filter: blur(18px) saturate(160%); }`

const KIT = {
  teamId: 'team_1',
  logo: 'https://example.com/logo.png',
  theme: { backgroundColor: '#0F225E', backgroundBlur: 8, customCSS: GLASS_CSS }
}

function brandKitServiceWith(kit?: Record<string, any>) {
  return new BrandKitService({
    findOne: async ({ teamId }: { teamId: string }) => (kit && kit.teamId === teamId ? kit : null)
  } as any)
}

function recordingFormService() {
  const created: Record<string, any>[] = []

  return {
    created,
    service: {
      create: async (form: Record<string, any>) => {
        created.push(form)
        return `form_${created.length}`
      }
    } as any
  }
}

const newFormInput = { projectId: 'project_1', interactiveMode: 1, kind: 1 } as any

async function testNewFormStartsWithTheBrandKit() {
  const { created, service } = recordingFormService()
  const resolver = new CreateFormResolver(service, brandKitServiceWith(KIT))

  await resolver.createForm({ id: 'team_1' } as any, { id: 'user_1' } as any, newFormInput)
  assert.deepStrictEqual(created[0].themeSettings, { logo: KIT.logo, theme: KIT.theme })

  // Another workspace never gets this kit, and a workspace without one keeps the default look
  await resolver.createForm({ id: 'team_2' } as any, { id: 'user_1' } as any, newFormInput)
  assert.strictEqual(created[1].themeSettings, undefined)

  const noKit = new CreateFormResolver(service, brandKitServiceWith(undefined))
  await noKit.createForm({ id: 'team_1' } as any, { id: 'user_1' } as any, newFormInput)
  assert.strictEqual(created[2].themeSettings, undefined)

  // An empty kit (saved before anything was picked) changes nothing either
  const emptyKit = new CreateFormResolver(
    service,
    brandKitServiceWith({ teamId: 'team_1', theme: {} })
  )
  await emptyKit.createForm({ id: 'team_1' } as any, { id: 'user_1' } as any, newFormInput)
  assert.strictEqual(created[3].themeSettings, undefined)

  // The form gets a copy, so later edits to one don't change the other
  created[0].themeSettings.theme.backgroundColor = '#000000'
  assert.strictEqual(KIT.theme.backgroundColor, '#0F225E')
}

async function testTemplateFormUsesTheBrandKitOverTheTemplateLook() {
  const templateTheme = { theme: { backgroundColor: '#ffffff' } }
  const templateService = {
    findPublishedById: async (id: string) => ({
      id,
      name: 'Template',
      kind: 1,
      interactiveMode: 1,
      fields: [],
      themeSettings: templateTheme
    })
  } as any
  const { created, service } = recordingFormService()

  const withKit = new UseTemplateResolver(service, templateService, brandKitServiceWith(KIT))
  await withKit.useTemplate({ id: 'team_1' } as any, { id: 'user_1' } as any, {
    projectId: 'project_1',
    templateId: 'template_1'
  })
  assert.deepStrictEqual(created[0].themeSettings, { logo: KIT.logo, theme: KIT.theme })

  const withoutKit = new UseTemplateResolver(service, templateService, brandKitServiceWith())
  await withoutKit.useTemplate({ id: 'team_1' } as any, { id: 'user_1' } as any, {
    projectId: 'project_1',
    templateId: 'template_1'
  })
  assert.deepStrictEqual(created[1].themeSettings, templateTheme)
}

async function testBrandKitCSSGetsTheSameChecksAsAFormsCSS() {
  const saved: Record<string, any>[] = []
  const brandKitService = {
    findByTeamId: async () => null,
    create: async (kit: Record<string, any>) => {
      saved.push(kit)
      return 'kit_1'
    },
    update: async (_teamId: string, updates: Record<string, any>) => {
      saved.push(updates)
      return true
    }
  } as any
  const create = new CreateBrandKitResolver(brandKitService)
  const update = new UpdateBrandKitResolver(brandKitService)
  const team = { id: 'team_1' } as any

  // The glass CSS (no angle brackets) is accepted and kept as written
  await create.createBrandKit(team, { teamId: 'team_1', theme: { customCSS: GLASS_CSS } } as any)
  await update.updateBrandKit({ teamId: 'team_1', theme: { customCSS: GLASS_CSS } } as any)
  assert.strictEqual(saved[0].theme.customCSS, GLASS_CSS)
  assert.strictEqual(saved[1].theme.customCSS, GLASS_CSS)

  const unsafe = [
    [{ customCSS: '</style><script>alert(1)</script>' }, /Custom CSS contains unsafe HTML/],
    [{ backgroundImage: 'url(x);} body { display: none' }, /Background image value/],
    [{ buttonBackground: 'red;} body { display: none' }, /Theme color value/]
  ] as const

  for (const [theme, message] of unsafe) {
    await assert.rejects(
      () => create.createBrandKit(team, { teamId: 'team_1', theme } as any),
      message
    )
    await assert.rejects(() => update.updateBrandKit({ teamId: 'team_1', theme } as any), message)
  }

  assert.strictEqual(saved.length, 2)
}

async function run() {
  await testNewFormStartsWithTheBrandKit()
  await testTemplateFormUsesTheBrandKitOverTheTemplateLook()
  await testBrandKitCSSGetsTheSameChecksAsAFormsCSS()
}

run().catch(error => {
  // eslint-disable-next-line no-console
  console.error(error)
  process.exit(1)
})
