import * as assert from 'assert'
import { test } from 'vitest'

import { SYSTEM_FONTS, getTheme, getThemeStyle, getWebFontURL, insertWebFont } from '../src/theme'

function testPreservesSystemFontsWithoutLoadingGoogleFonts() {
  const theme = getTheme({
    fontFamily: SYSTEM_FONTS
  })

  assert.strictEqual(theme.fontFamily, SYSTEM_FONTS)
  assert.strictEqual(getWebFontURL(theme.fontFamily), '')
  assert.ok(getThemeStyle(theme).includes(`--heyform-font-family: ${SYSTEM_FONTS};`))
}

function testRemovesExistingWebFontWhenUsingSystemFonts() {
  let removed = false

  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      getElementById: () => ({
        remove: () => {
          removed = true
        }
      })
    }
  })

  try {
    insertWebFont(SYSTEM_FONTS)
    assert.strictEqual(removed, true)
  } finally {
    Reflect.deleteProperty(globalThis, 'document')
  }
}

function testRendersSupportedBackgroundImages() {
  const urlStyle = getThemeStyle(
    getTheme({
      backgroundImage: 'https://forms.example.com/background.png?x=1&y=2'
    })
  )
  const gradientStyle = getThemeStyle(
    getTheme({
      backgroundImage: 'linear-gradient(to right, #fff 0%, #000 100%)'
    })
  )
  const radialGradientStyle = getThemeStyle(
    getTheme({
      backgroundImage: 'radial-gradient(circle, #fff 0%, #000 100%)'
    })
  )

  assert.match(
    urlStyle,
    /background-image: url\("https:\/\/forms\.example\.com\/background\.png\?x=1&y=2"\);/
  )
  assert.match(gradientStyle, /background-image: linear-gradient\(to right, #fff 0%, #000 100%\);/)
  assert.match(
    radialGradientStyle,
    /background-image: radial-gradient\(circle, #fff 0%, #000 100%\);/
  )
}

function testOmitsBackgroundImageRuleInjection() {
  const payload = 'http://a.com/x);}body::after{content:"PWNED";position:fixed}/*'
  const style = getThemeStyle({
    backgroundImage: payload
  })

  assert.doesNotMatch(style, /body::after/)
  assert.doesNotMatch(style, /PWNED/)
}

function testReplacesUnsafeThemeColorValues() {
  const payload = 'red;}body::after{content:"PWNED";position:fixed}/*'

  for (const property of [
    'questionTextColor',
    'answerTextColor',
    'buttonBackground',
    'buttonTextColor',
    'backgroundColor'
  ]) {
    const style = getThemeStyle({
      [property]: payload
    })

    assert.doesNotMatch(style, /body::after/)
    assert.doesNotMatch(style, /PWNED/)
  }
}

test(
  'preserves system fonts without loading google fonts',
  testPreservesSystemFontsWithoutLoadingGoogleFonts
)
test(
  'removes existing web font when using system fonts',
  testRemovesExistingWebFontWhenUsingSystemFonts
)
test('renders supported background images', testRendersSupportedBackgroundImages)
test('omits background image rule injection', testOmitsBackgroundImageRuleInjection)
test('replaces unsafe theme color values', testReplacesUnsafeThemeColorValues)

function testBlursTheBackgroundImage() {
  const image = 'https://form.clariyu.com/static/upload/bg.png'

  const blurred = getThemeStyle(getTheme({ backgroundImage: image, backgroundBlur: 8 }))
  assert.match(blurred, /filter: blur\(8px\);/)
  assert.match(blurred, /transform: scale\(1\.053\);/)

  // capped at 20, never negative, ignored without an image or at 0
  assert.match(
    getThemeStyle(getTheme({ backgroundImage: image, backgroundBlur: 99 })),
    /blur\(20px\)/
  )
  assert.doesNotMatch(
    getThemeStyle(getTheme({ backgroundImage: image, backgroundBlur: -5 })),
    /filter: blur/
  )
  assert.doesNotMatch(
    getThemeStyle(getTheme({ backgroundImage: image, backgroundBlur: 0 })),
    /filter: blur/
  )
  assert.doesNotMatch(getThemeStyle(getTheme({ backgroundBlur: 8 })), /filter: blur/)
  assert.doesNotMatch(
    getThemeStyle(getTheme({ backgroundImage: image, backgroundBlur: '8px;}body{x' as any })),
    /body\{x/
  )
}

test('blurs the background image', testBlursTheBackgroundImage)
