import type { Locale } from '../enums/locale.js'

/**
 * The friendly name of each field of the project's own resources (title, gallery,
 * presenters), in the form that fits well after "Informe", merged with the kit's in
 * `FIELD_LABELS`. It is the project's file (KIT.md §3.4): the sync creates this empty
 * skeleton when it is missing and never overwrites it, so `validator.ts` always has
 * something to import. Each key needs the three languages and the same text in
 * `resources/lang/<l>/validator/shared/fields.json` of the backend.
 */
export const PROJECT_FIELD_LABELS = {
  'pt-BR': {
    projectType: 'o tipo de projeto',
    stage: 'o momento do projeto',
    budget: 'a faixa de investimento',
    message: 'a mensagem',
    locale: 'o idioma',
    website: 'o site',
  },
  es: {
    projectType: 'el tipo de proyecto',
    stage: 'la etapa del proyecto',
    budget: 'el rango de inversión',
    message: 'el mensaje',
    locale: 'el idioma',
    website: 'el sitio',
  },
  en: {
    projectType: 'the project type',
    stage: 'the project stage',
    budget: 'the investment range',
    message: 'the message',
    locale: 'the language',
    website: 'the website',
  },
} as const satisfies Record<Locale, Readonly<Record<string, string>>>
