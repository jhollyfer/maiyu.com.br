import type { Group } from '@japa/runner/core'

import SecurityEvent, { type SecurityEventDetail } from '#core/security-event'

/** A security event as a spec reads it: its detail, plus the name under `event`. */
export type RecordedSecurityEvent = SecurityEventDetail

/**
 * The security events a use case records (`core/security-event.ts`), read by its unit spec. A
 * class with statics: a kit fixture has a home like any other function
 * (`_standards/typescript.md` §6).
 */
export class SecurityEventFixtures {
  /**
   * Keeps, for every test of the group, what the code under test hands to
   * `SecurityEvent.recordCurrent`, and returns the reader of the events so far, in order. The
   * method writes on the logger of `HttpContext.get()`, which the framework fills only inside
   * `server.handle`: a unit spec has no request, so the group replaces the method and puts it back
   * in the cleanup. The line itself (tag, redaction, pseudonym) is `security-event.unit.spec.ts`.
   */
  static capture(group: Group): () => ReadonlyArray<RecordedSecurityEvent> {
    const events: Array<RecordedSecurityEvent> = []

    group.each.setup(() => {
      const recordCurrent = SecurityEvent.recordCurrent.bind(SecurityEvent)
      events.length = 0
      SecurityEvent.recordCurrent = (event, detail = {}) => {
        events.push({ ...detail, event })
      }

      return () => {
        SecurityEvent.recordCurrent = recordCurrent
      }
    })

    return () => [...events]
  }
}
