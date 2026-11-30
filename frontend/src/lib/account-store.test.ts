// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest'

import { AccountStore } from './account-store'
import { rememberedListHref, rememberListSearch } from './list-search'
import { LocalStore, writeLocalItem } from './local-store'
import { UPLOAD_RESUME_PREFIX } from './upload-resume'

/** An in-memory `localStorage`, the shape the guarded calls use. */
function withStorage(): Map<string, string> {
  const data = new Map<string, string>()

  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
    get length() {
      return data.size
    },
    key: (index: number) => [...data.keys()][index] ?? null,
  })

  return data
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('AccountStore.key', () => {
  it('names a family of the account, with one key per record when there is a suffix', () => {
    expect(AccountStore.key('chat-history')).toBe('account:chat-history')
    expect(AccountStore.key('chat-history', 'a1')).toBe(
      'account:chat-history:a1',
    )
  })
})

describe('AccountStore.clear', () => {
  it('removes what belongs to the account and keeps what belongs to the device', () => {
    const data = withStorage()

    writeLocalItem(AccountStore.key('chat-history'), '[]')
    writeLocalItem(AccountStore.key('draft', '42'), 'texto')
    writeLocalItem(UPLOAD_RESUME_PREFIX.concat('foto.png:10:1'), '{}')
    writeLocalItem('theme', 'dark')
    writeLocalItem('accounting', 'not an account family')

    AccountStore.clear()

    expect([...data.keys()]).toEqual(['theme', 'accounting'])
  })

  it('a store already read in this tab goes back to its fallback', () => {
    withStorage()
    const key = AccountStore.key('note')
    writeLocalItem(key, 'da conta anterior')

    const store = new LocalStore<string>({
      key,
      fallback: '',
      parse: (raw) => raw,
      serialize: (value) => value,
    })
    const unsubscribe = store.subscribe(() => undefined)
    expect(store.get()).toBe('da conta anterior')

    AccountStore.clear()

    expect(store.get()).toBe('')
    unsubscribe()
  })

  it('forgets the search each listing was left with: it names what the account was filtering', () => {
    withStorage()
    rememberListSearch('/administrator/posts', '?page=3&status=PENDING')
    window.sessionStorage.setItem('other', 'fica')

    AccountStore.clear()

    expect(rememberedListHref('/administrator/posts')).toBe(
      '/administrator/posts',
    )
    expect(window.sessionStorage.getItem('other')).toBe('fica')
    window.sessionStorage.clear()
  })

  it('without storage (SSR, blocked) does not throw', () => {
    vi.stubGlobal('localStorage', undefined)

    expect(() => AccountStore.clear()).not.toThrow()
  })
})
