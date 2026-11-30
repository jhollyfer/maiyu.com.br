import { FirstCycle } from './eslint/first-cycle.js'

// The whole config with the rules of the first sync cycle as `error`: what the kit holds itself to
// (`kit-check`, the kit's lint tests). The `?enforce` makes this a second instance of the module,
// evaluated while `FirstCycle` is enforcing (`_standards/tooling.md` §11.5, DECISIONS.md #1251).
export default await FirstCycle.enforced(async () => {
  const config = await import('./eslint.config.js?enforce')

  return config.default
})
