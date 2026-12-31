import type * as React from 'react'

import { FieldSelect } from '#/components/common/field/field-select'
import { FieldText } from '#/components/common/field/field-text'
import { FieldTextarea } from '#/components/common/field/field-textarea'
import { FormRootError } from '#/components/common/form-root-error/form-root-error'
import { PlainForm } from '#/components/common/plain-form/plain-form'
import { SubmitButton } from '#/components/common/submit-button/submit-button'
import { Alert, AlertDescription, AlertTitle } from '#/components/ui/alert'
import { FieldDescription, FieldGroup } from '#/components/ui/field'
import { useMutationForm } from '#/hooks/use-mutation-form'
import { AppField } from '#/integrations/react-hook-form/app-field'
import { useStorefrontContactCreateMutation } from '#/integrations/tanstack-query/mutations/contacts'
import {
  CONTACT_BUDGET_LABELS,
  CONTACT_PROJECT_TYPE_LABELS,
  CONTACT_STAGE_LABELS,
} from '#/lib/labels'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import {
  CONTACT_BUDGETS,
  CONTACT_PROJECT_TYPES,
  CONTACT_STAGES,
  StorefrontContactCreateValidator,
  type ContactProjectType,
  type StorefrontContactCreatePayload,
  type StorefrontContactCreateResponse,
  type z,
} from '@maiyu/shared'

/**
 * The form without `locale`: the visitor never picks it, the page language goes with the payload.
 * The same shared validator the backend pairs with, so a 422 and the screen agree.
 */
const ContactFormValidator = StorefrontContactCreateValidator.omit({
  locale: true,
})

type ContactFormValues = z.input<typeof ContactFormValidator>
type ContactFormOutput = z.output<typeof ContactFormValidator>

/** The fields the backend may flag, so its 422 lands on the right input. */
const FIELDS = [
  'name',
  'email',
  'phone',
  'projectType',
  'stage',
  'budget',
  'message',
] as const

function focusReceipt(notice: HTMLDivElement | null): void {
  notice?.focus()
}

type ContactFormProps = Readonly<{
  /** The service page marks its own type before the visitor types (`lib/services.ts`). */
  projectType?: ContactProjectType
}>

/**
 * The storefront contact form (`POST /storefront/contacts`): name, e-mail, optional phone, what
 * the visitor wants built, where it stands, the investment range and the message.
 *
 * `website` is the honeypot: drawn but `inert` and off screen, so no person and no screen reader
 * reaches it, and only a robot that fills every input does. It travels like any field and the
 * backend answers the robot with the same receipt.
 *
 * The option labels are read at render, never at module load: a list built once would freeze the
 * language of the server's first request and the preselected type would hydrate in another one.
 *
 * After the receipt the form gives way to the notice: the message was stored, and saying so is
 * the only honest answer (the old notice said the form was offline, `DECISIONS.md` #17, revised).
 */
export function ContactForm({
  projectType,
}: ContactFormProps): React.JSX.Element {
  const { form, mutation, onSubmit } = useMutationForm<
    ContactFormValues,
    StorefrontContactCreateResponse,
    StorefrontContactCreatePayload,
    ContactFormOutput
  >({
    validator: ContactFormValidator,
    defaults: {
      name: '',
      email: '',
      phone: '',
      projectType,
      message: '',
      website: '',
    },
    fields: FIELDS,
    mutation: useStorefrontContactCreateMutation,
    payload: (values) => ({ ...values, locale: getLocale() }),
  })

  if (mutation.isSuccess)
    return (
      <Alert
        data-slot="contact-form-sent"
        className="scroll-mt-24 p-6 focus-ring"
        role="status"
        tabIndex={-1}
        ref={focusReceipt}
      >
        <AlertTitle className="text-h4">
          {m.contact_form_sent_title()}
        </AlertTitle>
        <AlertDescription className="mt-2 text-body">
          {m.contact_form_sent_body()}
        </AlertDescription>
      </Alert>
    )

  return (
    <PlainForm
      data-slot="contact-form"
      aria-busy={mutation.isPending}
      onSubmit={onSubmit}
    >
      <FieldGroup className="grid gap-6 md:grid-cols-2">
        <AppField control={form.control} name="name">
          <FieldText
            label={m.contact_form_name()}
            autoComplete="name"
            slot="contact-name"
            required
          />
        </AppField>
        <AppField control={form.control} name="email">
          <FieldText
            type="email"
            label={m.contact_form_email()}
            autoComplete="email"
            slot="contact-email"
            required
          />
        </AppField>
        <AppField control={form.control} name="phone">
          <FieldText
            label={m.contact_form_phone()}
            description={m.contact_form_phone_hint()}
            autoComplete="tel"
            slot="contact-phone"
          />
        </AppField>
        <AppField control={form.control} name="projectType">
          <FieldSelect
            slot="contact-project-type"
            label={m.contact_form_project_type()}
            placeholder={m.contact_form_choose()}
            items={CONTACT_PROJECT_TYPES.map((value) => ({
              value,
              label: CONTACT_PROJECT_TYPE_LABELS[value](),
            }))}
            required
          />
        </AppField>
        <AppField control={form.control} name="stage">
          <FieldSelect
            slot="contact-stage"
            label={m.contact_form_stage()}
            placeholder={m.contact_form_choose()}
            items={CONTACT_STAGES.map((value) => ({
              value,
              label: CONTACT_STAGE_LABELS[value](),
            }))}
            required
          />
        </AppField>
        <AppField control={form.control} name="budget">
          <FieldSelect
            slot="contact-budget"
            label={m.contact_form_budget()}
            placeholder={m.contact_form_choose()}
            items={CONTACT_BUDGETS.map((value) => ({
              value,
              label: CONTACT_BUDGET_LABELS[value](),
            }))}
            required
          />
        </AppField>
        <div className="md:col-span-2">
          <AppField control={form.control} name="message">
            <FieldTextarea
              label={m.contact_form_message()}
              placeholder={m.contact_form_message_placeholder()}
              rows={5}
              required
            />
          </AppField>
        </div>
        <div inert className="sr-only">
          <AppField control={form.control} name="website">
            <FieldText
              label={m.contact_form_website()}
              autoComplete="off"
              slot="contact-website"
            />
          </AppField>
        </div>
      </FieldGroup>
      <FieldDescription>{m.contact_form_privacy()}</FieldDescription>
      <FormRootError message={form.formState.errors.root?.message} />
      <SubmitButton
        isPending={mutation.isPending}
        size="lg"
        className="min-h-12 w-full self-start sm:w-auto"
      >
        {m.contact_form_submit()}
      </SubmitButton>
    </PlainForm>
  )
}
