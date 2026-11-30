// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest'

import { getThemeCookie } from '#/integrations/theme/get-theme'

import { CityCookie } from './city-cookie'

type Reader = () => string | undefined

const where = vi.hoisted((): { side: 'client' | 'server' } => ({
  side: 'client',
}))

// Without the Start compiler `createIsomorphicFn` has no side to pick, so the test says which one runs:
// `where.side` is the browser or the request.
vi.mock('@tanstack/react-start', () => ({
  createIsomorphicFn: () => {
    const readers: Record<'client' | 'server', Reader> = {
      client: () => undefined,
      server: () => undefined,
    }
    const read: Reader = () => readers[where.side]()

    return {
      client: (reader: Reader) => {
        readers.client = reader

        return {
          server: (other: Reader) => {
            readers.server = other

            return read
          },
        }
      },
    }
  },
}))

vi.mock('#/integrations/theme/get-theme', () => ({ getThemeCookie: vi.fn() }))

const CITIES = [{ slug: 'benjamin-constant' }, { slug: 'tabatinga' }]

afterEach(() => {
  where.side = 'client'
  vi.mocked(getThemeCookie).mockReset()
  document.cookie = `${CityCookie.NAME}=; max-age=0; path=/`
})

describe('CityCookie', () => {
  it('writes the slug and reads it back from document.cookie in the browser', () => {
    CityCookie.write('tabatinga')

    expect(document.cookie).toContain(`${CityCookie.NAME}=tabatinga`)
    expect(CityCookie.remembered(CITIES)).toBe('tabatinga')
  })

  it('reads the cookie of the request on the server', () => {
    where.side = 'server'
    vi.mocked(getThemeCookie).mockReturnValue('benjamin-constant')

    expect(CityCookie.remembered(CITIES)).toBe('benjamin-constant')
    expect(getThemeCookie).toHaveBeenCalledWith(CityCookie.NAME)
  })

  it('remembers nothing when no choice was made, in the browser or on the server', () => {
    expect(CityCookie.remembered(CITIES)).toBeNull()

    where.side = 'server'
    expect(CityCookie.remembered(CITIES)).toBeNull()
  })

  it('forgets a city the catalog no longer has, or a value written by hand', () => {
    CityCookie.write('atalaia-do-norte')
    expect(CityCookie.remembered(CITIES)).toBeNull()

    document.cookie = `${CityCookie.NAME}=${encodeURIComponent('../evil')}; path=/`
    expect(CityCookie.remembered(CITIES)).toBeNull()
  })

  it('finds its own entry among the other cookies of the string', () => {
    expect(CityCookie.fromDocument('theme=dark; city=tabatinga; a=1')).toBe(
      'tabatinga',
    )
    expect(CityCookie.fromDocument('theme=dark')).toBeUndefined()
  })
})
