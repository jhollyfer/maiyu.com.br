/**
 * What the account refuses, as a fact (`_standards/domain.md` §2): no HTTP status or screen
 * text, the use case translates each one. An account is reached by its e-mail or its phone
 * (DECISIONS.md #396); one with neither has no way in, and the database refuses it too
 * (`users_contact_required`). An account without a name has nothing to show where the name goes.
 */
export type UserError =
  | { readonly code: 'USER_CONTACT_REQUIRED' }
  | { readonly code: 'USER_NAME_EMPTY' }
  // Another account already signs in with this phone: the unique index would say it too, but as a
  // database error that writes the number in the log (DECISIONS.md #408).
  | { readonly code: 'USER_PHONE_TAKEN' }
  // The new password is the one the owner already has: nothing would change, yet every session
  // would end, so it is refused at the field instead of silently signing the owner out.
  | { readonly code: 'PASSWORD_SAME_AS_CURRENT' }
  // Another account already signs in with this e-mail (DECISIONS.md #442). The unique index on
  // `lower(email)` would say it too, but as a database error that writes the address in the log.
  | { readonly code: 'USER_EMAIL_TAKEN' }

/**
 * The trash facts of the account (`Trash`, `_standards/backend.md` §4.8), apart from `UserError`:
 * only the administration's trash actions meet them, and the profile's refusal table stays as it is.
 */
export type UserAlreadyArchived = { readonly code: 'USER_ALREADY_ARCHIVED' }
export type UserNotArchived = { readonly code: 'USER_NOT_ARCHIVED' }

/**
 * Why a manager may not edit an account (DECISIONS.md #953): the account's role is not below the
 * manager's, the change touches the access of the manager's own account, or the role it asks for is
 * not below the manager's. `UserPolicy` answers them in the controller, and the update use case asks
 * again over the row it locked, so a role that changed between the two reads does not slip through.
 */
export type UserAdministrationRefusal =
  | { readonly code: 'USER_PRIVILEGED' }
  | { readonly code: 'USER_SELF' }
  | { readonly code: 'USER_ROLE_FORBIDDEN' }
