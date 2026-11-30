import factory from '@adonisjs/lucid/factories'

import {
  CONTACT_BUDGET,
  CONTACT_PROJECT_TYPE,
  CONTACT_STAGE,
  LOCALE,
} from '@maiyu/shared'

import Contact from '#models/contact'

/**
 * A pending contact message (`answeredAt` null). A spec that wants it answered or old asks
 * for it through `merge({ answeredAt })` or `merge({ createdAt })`.
 */
export const ContactFactory = factory
  .define(Contact, ({ faker }) => ({
    name: faker.person.fullName().slice(0, 120),
    email: faker.internet.email().toLowerCase(),
    phone: null,
    projectType: CONTACT_PROJECT_TYPE.CUSTOM_SYSTEM,
    stage: CONTACT_STAGE.FOR_ORGANIZATION,
    budget: CONTACT_BUDGET.UNSURE,
    message: faker.lorem.sentences(2),
    locale: LOCALE.PT_BR,
  }))
  .build()
