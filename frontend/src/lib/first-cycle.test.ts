import { afterEach, describe, expect, it, vi } from 'vitest'

import { FirstCycle } from '#/lib/first-cycle'

/**
 * A contract test in its first sync cycle lists what it would fail and passes; the kit holds itself
 * to it from the first day (`_standards/tooling.md` §11.5, DECISIONS.md #1251).
 */
describe('FirstCycle.findings', () => {
  const FOUND = ['--input sobre --card: 1.26 (mínimo 3)', '--hex: #fff']

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('in the project, writes each finding as a notice and gives the test nothing to fail on', () => {
    vi.stubEnv('KIT_RULE_CYCLE', '')
    const written: Array<string> = []
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk) => {
      written.push(String(chunk))
      return true
    })

    expect(FirstCycle.findings('contraste do tema', FOUND)).toEqual([])
    expect(written.join('')).toBe(
      [
        'aviso: contraste do tema: --input sobre --card: 1.26 (mínimo 3)\n',
        'aviso: contraste do tema: --hex: #fff\n',
        'aviso: contraste do tema: 2 achado(s). Regra no primeiro ciclo de sync: vira erro no próximo (tooling.md §11.5).\n',
      ].join(''),
    )
  })

  it('in the project, with nothing found, writes nothing', () => {
    vi.stubEnv('KIT_RULE_CYCLE', '')
    const write = vi.spyOn(process.stderr, 'write').mockReturnValue(true)

    expect(FirstCycle.findings('contraste do tema', [])).toEqual([])
    expect(write).not.toHaveBeenCalled()
  })

  it('in the kit (KIT_RULE_CYCLE=enforce), hands the findings back for the test to fail on', () => {
    vi.stubEnv('KIT_RULE_CYCLE', 'enforce')
    const write = vi.spyOn(process.stderr, 'write').mockReturnValue(true)

    expect(FirstCycle.findings('contraste do tema', FOUND)).toEqual(FOUND)
    expect(write).not.toHaveBeenCalled()
  })
})
