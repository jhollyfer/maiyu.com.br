import academyScreen from '#/assets/screens/academy-home-desktop.webp'
import adacaibsScreen from '#/assets/screens/adacaibs-home-desktop.webp'
import aportaScreen from '#/assets/screens/aporta-guide-desktop.webp'
import curupiraMobileScreen from '#/assets/screens/curupira-home-mobile.webp'
import type { FaqId } from '#/lib/faq'
import { m } from '#/paraglide/messages'
import type { ContactProjectType } from '@maiyu/shared'

/**
 * A real screen of a Maiyu system, with its intrinsic size (it reserves the space) and the caption
 * that says which system and which screen it is.
 */
export type ServiceScreen = Readonly<{
  src: string
  width: number
  height: number
  caption: () => string
  /** A phone screen is drawn narrower, centred, instead of stretched to the frame. */
  device: 'desktop' | 'mobile'
}>

/** The services the form also offers, minus `unsure`. */
export type ServiceId = Exclude<ContactProjectType, 'unsure'>

export type Service = Readonly<{
  id: ServiceId
  /** The address of the service page, without the language prefix: `/services/<slug>`. */
  slug: string
  name: () => string
  summary: () => string
  problem: () => string
  offer: () => string
  /** The real case, in text. Absent when the owner has no case to name yet. */
  example?: () => string
  metaTitle: () => string
  /** Absent when there is no real screen to show: nothing is drawn in its place. */
  screen?: ServiceScreen
  /** 3 to 5 questions of the FAQ, the ones this page answers. */
  faq: ReadonlyArray<FaqId>
  /**
   * Whether `/services/<slug>` exists. The MVP page went first and the other five followed (owner,
   * 2026-11-30); a service still without a page sends every link to its tab on the home
   * (`serviceAnchor`), never to an empty `#`.
   */
  hasPage: boolean
}>

const DESKTOP = { width: 1600, height: 1000, device: 'desktop' } as const

/**
 * The six services, in the order of the home tabs. Each one says only what the owner confirmed
 * (`docs/DECISIONS.md`, LP de serviços): integration and AI have the LowCodeJS MCP fact in text,
 * without a screen; no payment gateway case is named, because there is none to name yet.
 */
export const SERVICES: readonly [Service, ...Service[]] = [
  {
    id: 'custom_system',
    slug: 'custom-systems',
    name: m.service_custom_name,
    summary: m.service_custom_summary,
    problem: m.service_custom_problem,
    offer: m.service_custom_offer,
    example: m.service_custom_example,
    metaTitle: m.service_custom_meta_title,
    screen: { src: adacaibsScreen, caption: m.screen_adacaibs, ...DESKTOP },
    faq: ['start', 'price', 'code', 'maintenance'],
    hasPage: true,
  },
  {
    id: 'mvp',
    slug: 'mvp',
    name: m.service_mvp_name,
    summary: m.service_mvp_summary,
    problem: m.service_mvp_problem,
    offer: m.service_mvp_offer,
    example: m.service_mvp_example,
    metaTitle: m.service_mvp_meta_title,
    screen: { src: aportaScreen, caption: m.screen_aporta, ...DESKTOP },
    faq: ['mvpTime', 'start', 'price', 'code'],
    hasPage: true,
  },
  {
    id: 'app',
    slug: 'apps',
    name: m.service_app_name,
    summary: m.service_app_summary,
    problem: m.service_app_problem,
    offer: m.service_app_offer,
    example: m.service_app_example,
    metaTitle: m.service_app_meta_title,
    screen: {
      src: curupiraMobileScreen,
      caption: m.screen_curupira_mobile,
      width: 585,
      height: 1266,
      device: 'mobile',
    },
    faq: ['tech', 'price', 'maintenance'],
    hasPage: true,
  },
  {
    id: 'integration',
    slug: 'integrations',
    name: m.service_integration_name,
    summary: m.service_integration_summary,
    problem: m.service_integration_problem,
    offer: m.service_integration_offer,
    example: m.service_integration_example,
    metaTitle: m.service_integration_meta_title,
    faq: ['ai', 'tech', 'price', 'maintenance'],
    hasPage: true,
  },
  {
    id: 'hosting',
    slug: 'hosting',
    name: m.service_hosting_name,
    summary: m.service_hosting_summary,
    problem: m.service_hosting_problem,
    offer: m.service_hosting_offer,
    example: m.service_hosting_example,
    metaTitle: m.service_hosting_meta_title,
    screen: { src: academyScreen, caption: m.screen_academy, ...DESKTOP },
    faq: ['hosting', 'maintenance', 'code'],
    hasPage: true,
  },
  {
    id: 'ai',
    slug: 'ai',
    name: m.service_ai_name,
    summary: m.service_ai_summary,
    problem: m.service_ai_problem,
    offer: m.service_ai_offer,
    example: m.service_ai_example,
    metaTitle: m.service_ai_meta_title,
    faq: ['ai', 'tech', 'price'],
    hasPage: true,
  },
]

/** The services that already have their own page: the sitemap and the route read this list. */
export const SERVICE_PAGES = SERVICES.filter((service) => service.hasPage)

/**
 * The service of a page address, or `undefined` for a slug without a page yet (the route's 404).
 */
export function getServiceBySlug(slug: string): Service | undefined {
  return SERVICE_PAGES.find((service) => service.slug === slug)
}

/** The id of a service's place on the home, where its tab opens: `/#servico-<slug>`. */
export function serviceAnchor(service: Service): string {
  return 'servico-'.concat(service.slug)
}
