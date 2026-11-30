import { m } from '#/paraglide/messages'
import type {
  ArticleCategory,
  ContactBudget,
  ContactProjectType,
  ContactStage,
  JobPosition,
  ProjectStatus,
} from '@maiyu/shared'

/**
 * The labels of each vocabulary value, in the request's language.
 *
 * Kept apart from the triplets of `projects.ts`, `jobs.ts` and `articles.ts`: there the value is an
 * identifier, here it is interface text. The difference from the siblings is that the value here is
 * a **function** and not a string: the paraglide message has to be read at render time, in the
 * language of whoever visits, and a string resolved when the module loads would freeze the language
 * of the server's first request.
 *
 * A `Record` with a closed key, so a new vocabulary value without a label here does not compile.
 */

export const JOB_POSITION_LABELS = {
  development: () => m.career_area_development(),
  design: () => m.career_area_design(),
  data: () => m.career_area_data(),
} satisfies Record<JobPosition, () => string>

export const PROJECT_STATUS_LABELS = {
  production: () => m.project_status_production(),
  validation: () => m.project_status_validation(),
} satisfies Record<ProjectStatus, () => string>

export const ARTICLE_CATEGORY_LABELS = {
  tech: () => m.blog_category_tech(),
  design: () => m.blog_category_design(),
  marketing: () => m.blog_category_marketing(),
} satisfies Record<ArticleCategory, () => string>

export const CONTACT_PROJECT_TYPE_LABELS = {
  custom_system: () => m.contact_type_custom_system(),
  mvp: () => m.contact_type_mvp(),
  app: () => m.contact_type_app(),
  integration: () => m.contact_type_integration(),
  hosting: () => m.contact_type_hosting(),
  ai: () => m.contact_type_ai(),
  unsure: () => m.contact_type_unsure(),
} satisfies Record<ContactProjectType, () => string>

export const CONTACT_STAGE_LABELS = {
  idea: () => m.contact_stage_idea(),
  for_organization: () => m.contact_stage_for_organization(),
  existing_system: () => m.contact_stage_existing_system(),
} satisfies Record<ContactStage, () => string>

export const CONTACT_BUDGET_LABELS = {
  up_to_15k: () => m.contact_budget_up_to_15k(),
  from_15k_to_40k: () => m.contact_budget_from_15k_to_40k(),
  from_40k_to_100k: () => m.contact_budget_from_40k_to_100k(),
  over_100k: () => m.contact_budget_over_100k(),
  unsure: () => m.contact_budget_unsure(),
} satisfies Record<ContactBudget, () => string>
