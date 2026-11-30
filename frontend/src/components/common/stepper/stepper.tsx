import { CheckIcon } from '@phosphor-icons/react'
import type * as React from 'react'

import { Button } from '#/components/ui/button'
import { cn } from '#/lib/cn'
import { m } from '#/paraglide/messages'

/** Um passo do assistente: o `id` e o rótulo curto. */
export type StepperStep = {
  readonly id: string
  readonly label: string
}

type StepperProps = {
  /** O nome da sequência para o leitor de tela ("Etapas do cadastro da loja"). */
  readonly label: string
  readonly steps: ReadonlyArray<StepperStep>
  /** O `id` do passo atual; os anteriores contam como feitos. */
  readonly current: string
  /**
   * Going back to a step by clicking it (the "Voltar" of a long wizard). Without it the stepper only
   * shows the progress, as before.
   */
  readonly onNavigate?: (id: string) => void
  /**
   * Which steps the person may go to. By default the ones already done: a step ahead still needs
   * the answers of the current one. The current step is never a button, it is where the person is.
   */
  readonly isReachable?: (step: StepperStep, index: number) => boolean
  readonly className?: string
}

type StepState = 'done' | 'current' | 'upcoming'

/**
 * O andamento de um assistente em passos (DECISIONS.md #897): configuração inicial, cadastro em
 * etapas, importação. Os passos feitos levam o visto, o atual é `aria-current="step"`, e o estado
 * também vai no nome acessível ("Concluído", "Atual"), porque cor e ícone não chegam a todo mundo
 * (`frontend.md` §6.7). No celular só o número aparece; o rótulo fica no nome. Desenho do lowcodejs
 * (`routes/setup/-components/stepper.tsx`), sem o domínio do setup.
 *
 * Com `onNavigate`, o passo alcançável (`isReachable`, por padrão os feitos) vira botão, com o mesmo
 * nome acessível ("Passo 1 de 3: Loja, concluído"); o que não se alcança fica texto, e não um botão
 * desabilitado que o teclado visita para nada. O `aria-current` continua no item, não no botão
 * (`frontend.md` §10.2; WAI-ARIA `aria-current`, https://www.w3.org/TR/wai-aria-1.2/#aria-current).
 */
export function Stepper({
  label,
  steps,
  current,
  onNavigate,
  isReachable,
  className,
}: StepperProps): React.JSX.Element {
  const currentIndex = steps.findIndex((step) => step.id === current)

  return (
    <nav aria-label={label} data-slot="stepper" className={className}>
      <ol className="flex items-center gap-2">
        {steps.map((step, index) => {
          let state: StepState = 'upcoming'
          if (index < currentIndex) state = 'done'
          if (index === currentIndex) state = 'current'

          let ariaCurrent: 'step' | undefined
          if (state === 'current') ariaCurrent = 'step'

          const stateLabel = {
            done: m.kit_stepper_done(),
            current: m.kit_stepper_current(),
            upcoming: m.kit_stepper_upcoming(),
          }[state]

          const navigable =
            onNavigate !== undefined &&
            state !== 'current' &&
            (isReachable?.(step, index) ?? state === 'done')

          const marker = (
            <>
              <span
                aria-hidden
                className={cn(
                  'flex size-8 shrink-0 items-center justify-center rounded-full border text-supporting font-medium tabular-nums',
                  'group-data-[state=done]/step:border-primary group-data-[state=done]/step:bg-primary group-data-[state=done]/step:text-primary-foreground',
                  'group-data-[state=current]/step:border-primary group-data-[state=current]/step:text-primary',
                  'group-data-[state=upcoming]/step:text-muted-foreground',
                )}
              >
                {state === 'done' && (
                  <CheckIcon weight="bold" className="size-4" />
                )}
                {state !== 'done' && index + 1}
              </span>
              <span className="sr-only">
                {m.kit_stepper_step({
                  position: index + 1,
                  total: steps.length,
                  label: step.label,
                  state: stateLabel,
                })}
              </span>
              <span
                aria-hidden
                className="hidden truncate text-supporting group-data-[state=current]/step:font-medium group-data-[state=upcoming]/step:text-muted-foreground sm:inline"
              >
                {step.label}
              </span>
            </>
          )

          return (
            <li
              key={step.id}
              data-state={state}
              aria-current={ariaCurrent}
              className="group/step flex flex-1 items-center gap-2 last:flex-none"
            >
              {navigable && (
                <Button
                  type="button"
                  variant="ghost"
                  data-slot="stepper-step"
                  className="h-auto min-w-0 gap-2 p-0 hover:bg-transparent"
                  onClick={() => onNavigate?.(step.id)}
                >
                  {marker}
                </Button>
              )}
              {!navigable && (
                <span className="flex min-w-0 items-center gap-2">
                  {marker}
                </span>
              )}
              {index < steps.length - 1 && (
                <span
                  aria-hidden
                  className="h-px min-w-4 flex-1 bg-border group-data-[state=done]/step:bg-primary"
                />
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
