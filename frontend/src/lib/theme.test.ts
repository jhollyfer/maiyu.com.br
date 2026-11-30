// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  THEMES,
  THEME_CLASS,
  THEME_COOKIE,
  applyTheme,
  resolvedTheme,
  parseTheme,
  writeTheme,
} from './theme'

afterEach(() => {
  document.documentElement.className = ''
  document.documentElement.style.colorScheme = ''
  document.cookie = `${THEME_COOKIE}=; max-age=0; path=/`
  vi.unstubAllGlobals()
})

describe('parseTheme', () => {
  it('accepts each theme in the list', () => {
    for (const theme of THEMES) expect(parseTheme(theme)).toBe(theme)
  })

  it('treats an absent or crooked cookie as system', () => {
    expect(parseTheme(undefined)).toBe('system')
    expect(parseTheme('roxo')).toBe('system')
    expect(parseTheme(42)).toBe('system')
  })
})

describe('THEME_CLASS', () => {
  it('gives system no class: the dark variant of styles.css follows the system', () => {
    expect(THEME_CLASS).toEqual({ light: 'light', dark: 'dark', system: '' })
  })
})

describe('writeTheme', () => {
  it('saves the preference in the cookie', () => {
    writeTheme('dark')

    expect(document.cookie).toContain(`${THEME_COOKIE}=dark`)
  })
})

describe('applyTheme', () => {
  it('writes the class of the chosen theme', () => {
    applyTheme('dark')

    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('swaps the previous class instead of adding to it', () => {
    applyTheme('dark')
    applyTheme('light')

    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.classList.contains('light')).toBe(true)
  })

  it('leaves system with no class, so CSS follows the system preference', () => {
    applyTheme('dark')
    applyTheme('system')

    expect(document.documentElement.className).toBe('')
  })

  it('clears an inline color-scheme: styles.css sets it with the class', () => {
    document.documentElement.style.colorScheme = 'dark'

    applyTheme('light')

    expect(document.documentElement.style.colorScheme).toBe('')
  })
})

describe('resolvedTheme', () => {
  it('reads the chosen class first, whatever the system says', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))

    applyTheme('light')
    expect(resolvedTheme()).toBe('light')

    applyTheme('dark')
    expect(resolvedTheme()).toBe('dark')
  })

  it('with system, answers the system preference, which CSS also follows', () => {
    applyTheme('system')

    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    expect(resolvedTheme()).toBe('dark')

    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    expect(resolvedTheme()).toBe('light')
  })
})
