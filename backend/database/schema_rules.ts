import { type SchemaRules } from '@adonisjs/lucid/types/schema_generator'

/**
 * What the `database/schema.ts` generator cannot read from the database. `serializeAs: null`
 * declared on the model would not survive the next generation; here it does. Only what is
 * equivalent to a credential goes in: the response shape is each presenter's job. Every credential
 * column (`password`, `hash`, `token`, or a name ending in `_password`, `_hash`, `_token` or
 * `_digest`) has its line here; `tests/schema-credentials.unit.spec.ts` fails on the one missing.
 */
export default {
  tables: {
    auth_access_tokens: {
      columns: {
        hash: {
          tsType: 'string',
          decorators: [{ name: '@column', args: { serializeAs: null } }],
        },
      },
    },
    consumed_refresh_tokens: {
      columns: {
        hash: {
          tsType: 'string',
          decorators: [{ name: '@column', args: { serializeAs: null } }],
        },
      },
    },
    email_changes: {
      columns: {
        token_hash: {
          tsType: 'string',
          decorators: [{ name: '@column', args: { serializeAs: null } }],
        },
      },
    },
    users: {
      columns: {
        password: {
          tsType: 'string',
          decorators: [{ name: '@column', args: { serializeAs: null } }],
        },
      },
    },
  },
} satisfies SchemaRules
