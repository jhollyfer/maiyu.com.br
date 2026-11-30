import { BaseSeeder } from '@adonisjs/lucid/seeders'

import { SEED_CITIES } from '#database/data/cities'
import City from '#models/city'

/**
 * The platform's first cities (DECISIONS.md #390), in every environment: the tenant seed and the
 * city selector need them, and no key switches them off. The list is the project's
 * (`database/data/cities.project.ts`, DECISIONS.md #849). `firstOrCreate` by slug (DECISIONS.md
 * #292): a city the owner corrected in the panel is not reset on the next deploy, and a default the
 * owner already moved is not taken back: the mark only enters while the catalog has none (the
 * database holds one default, DECISIONS.md #845), also on a city that already exists unmarked.
 */
export default class extends BaseSeeder {
  override async run() {
    let defaultTaken = (await City.findBy('isDefault', true)) !== null

    for (const { slug, isDefault = false, ...city } of SEED_CITIES) {
      const mark = isDefault && !defaultTaken
      const row = await City.firstOrCreate(
        { slug },
        { ...city, isDefault: mark },
      )
      // The city already there without the mark (the first tenant holds it across a reset): the
      // catalog has no default, so the project's default takes it here, not only on create.
      if (mark && !row.isDefault) await row.merge({ isDefault: true }).save()
      defaultTaken = defaultTaken || mark || row.isDefault
    }
  }
}
