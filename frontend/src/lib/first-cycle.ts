/**
 * A contract test in its first sync cycle (`_standards/tooling.md` §11.5, DECISIONS.md #1251): a new
 * test that fails project code arrives as a notice. In the project it lists what it found, on every
 * run, and the test passes; from the next cycle on the upstream takes the test out of here and it
 * fails. The kit holds itself to the rule from the first day: with `KIT_RULE_CYCLE=enforce` (the
 * upstream's own run, `scripts/kit-theme.test.mjs`) the findings go back to the test, which fails.
 *
 * The lint has the same cycle by another door, the config file (`eslint/first-cycle.js`).
 */
export class FirstCycle {
  static enforced(): boolean {
    return process.env.KIT_RULE_CYCLE === 'enforce'
  }

  /**
   * What the test asserts to be empty. Enforcing, the findings themselves; in the project, nothing,
   * after writing each one as `aviso: <rule>: <finding>`.
   */
  static findings(
    rule: string,
    found: ReadonlyArray<string>,
  ): ReadonlyArray<string> {
    if (FirstCycle.enforced()) return found
    if (found.length === 0) return []

    for (const each of found) process.stderr.write(`aviso: ${rule}: ${each}\n`)
    process.stderr.write(
      `aviso: ${rule}: ${found.length} achado(s). Regra no primeiro ciclo de sync: vira erro no próximo (tooling.md §11.5).\n`,
    )

    return []
  }
}
