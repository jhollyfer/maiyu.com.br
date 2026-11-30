import { test } from '@japa/runner'

import { RouteRules } from './pattern-check.route-rules.ts'
import { PatternRules } from './pattern-check.rules.ts'
import type { SourceFile } from './pattern-check.rules.ts'
import { PatternCheck } from './pattern-check.ts'

/**
 * The backend layer rules of the catalog (DECISIONS.md #890): what `backend.md` §10 says
 * `pattern:check` refuses, each over the shape of the kit's own features.
 */
const run = (files: ReadonlyArray<SourceFile>) =>
  PatternCheck.run({ files, exceptions: [], baseline: [] })
const rules = (files: ReadonlyArray<SourceFile>) =>
  run(files).map((finding) => finding.rule)

test.group('pattern:check > backend layers (DECISIONS.md #890)', () => {
  const USE_CASE =
    'backend/app/features/platform/cities/update/update.use-case.ts'
  const CONTROLLER =
    'backend/app/features/platform/cities/update/update.controller.ts'
  const useCase = (body: string) =>
    [
      "import { left, right, type Either } from '@x/shared'",
      '',
      'type Payload = CitiesUpdatePayload',
      'type Response = Either<HTTPException, CityResponse>',
      '',
      'export default class PlatformCityUpdateUseCase {',
      '  async execute(payload: Payload): Promise<Response> {',
      body,
      "    HttpContext.getOrFail().logger.error({ err: error }, '[platform/cities > update][error]')",
      "    return left(HTTPException.InternalServerError(this.i18n.t('errors.internal'), 'PLATFORM_CITY_UPDATE_ERROR'))",
      '  }',
      '}',
      '',
    ].join('\n')
  const controller = (body: string) =>
    [
      'export default class PlatformCityUpdateController {',
      '  async handle(context: HttpContext) {',
      body,
      '  }',
      '}',
      '',
    ].join('\n')
  const lines = (files: ReadonlyArray<SourceFile>) =>
    run(files).map((finding) => [finding.rule, finding.line])

  test('a use-case and a controller in the shape of the standard pass', ({
    assert,
  }) => {
    assert.deepEqual(
      rules([
        { path: USE_CASE, text: useCase('    return right(payload)') },
        {
          path: CONTROLLER,
          text: controller(
            '    const payload = await context.request.validateUsing(V, { data: context.request.qs() })',
          ),
        },
      ]),
      [],
    )
  })

  test('an action outside its folder is refused; the health check is not', ({
    assert,
  }) => {
    assert.deepEqual(
      rules([
        {
          path: 'backend/app/features/platform/cities/update.controller.ts',
          text: '',
        },
        {
          path: 'backend/app/features/a/b/c/create/create.use-case.ts',
          text: '',
        },
        { path: 'backend/app/features/health-check.controller.ts', text: '' },
      ]),
      ['action-in-folder', 'action-in-folder'],
    )
  })

  test('the class derives from the path, resource literal or singular', ({
    assert,
  }) => {
    const named = (name: string) =>
      run([
        {
          path: CONTROLLER,
          text: `export default class ${name} {}\n`,
        },
      ]).map((finding) => finding.message)
    assert.deepEqual(named('PlatformCityUpdateController'), [])
    assert.deepEqual(named('PlatformCitiesUpdateController'), [])
    const [message] = named('CityUpdateController')
    assert.include(message, 'expected `PlatformCitiesUpdateController`')
    assert.include(message, '`PlatformCityUpdateController`')
  })

  test('singular candidates cover -ies, -es and -s', ({ assert }) => {
    assert.includeMembers([...PatternRules.singulars('cities')], ['city'])
    assert.includeMembers([...PatternRules.singulars('boxes')], ['box'])
    assert.includeMembers([...PatternRules.singulars('courses')], ['course'])
    assert.includeMembers(
      [...PatternRules.singulars('audit-logs')],
      ['audit-log'],
    )
  })

  test('the 500 code and the log tag carry module, resource and action', ({
    assert,
  }) => {
    const text = useCase('    return right(payload)').replace(
      'PLATFORM_CITY_UPDATE_ERROR',
      'CITY_UPDATE_ERROR',
    )
    assert.deepEqual(rules([{ path: USE_CASE, text }]), ['code-500'])
    // A tag without the module is refused like a tag of another resource (backend.md §3).
    for (const tag of ['[cities > update]', '[posts > show]'])
      assert.deepEqual(
        rules([
          {
            path: USE_CASE,
            text: useCase('    return right(payload)').replace(
              '[platform/cities > update]',
              tag,
            ),
          },
        ]),
        ['log-tag'],
        tag,
      )
    assert.deepEqual(
      rules([
        {
          path: USE_CASE,
          text: useCase('    return right(payload)').replace(
            '[platform/cities > update]',
            '[platform/city > update]',
          ),
        },
      ]),
      ['log-tag'],
    )
    assert.deepEqual(
      rules([
        {
          path: USE_CASE,
          text: useCase(
            "    logger.error({}, '[platform/cities > update][abort][error]')",
          ),
        },
      ]),
      [],
    )
  })

  test('a use-case without Response, or receiving without Payload, is refused', ({
    assert,
  }) => {
    const text = useCase('    return right(payload)')
    assert.deepEqual(
      lines([
        {
          path: USE_CASE,
          text: text
            .replace('type Payload = CitiesUpdatePayload\n', '')
            .replace('type Response =', 'type Result ='),
        },
      ]),
      [
        ['use-case-without-response', 1],
        ['use-case-without-payload', 6],
      ],
    )
    assert.deepEqual(
      rules([
        {
          path: USE_CASE,
          text: text
            .replace('type Payload = CitiesUpdatePayload\n', '')
            .replace('execute(payload: Payload)', 'execute()'),
        },
      ]),
      [],
    )
    assert.deepEqual(
      rules([
        {
          path: USE_CASE,
          text: 'export default class PlatformCityUpdateUseCase extends CityUseCase<X> {}\n',
        },
      ]),
      [],
    )
  })

  test('the actor under another name in the Payload is refused', ({
    assert,
  }) => {
    const text = useCase('    return right(payload)').replace(
      'type Payload = CitiesUpdatePayload',
      'type Payload = { userId: string; cityId: string }',
    )
    assert.deepEqual(lines([{ path: USE_CASE, text }]), [['actor-renamed', 3]])
    assert.deepEqual(
      rules([
        {
          path: USE_CASE,
          text: text.replace('userId: string', 'actor: Actor'),
        },
      ]),
      [],
    )
  })

  test('a use-case only rethrows the error its catch caught', ({ assert }) => {
    const thrown = (body: string) =>
      rules([{ path: USE_CASE, text: useCase(body) }])
    assert.deepEqual(thrown('    throw HTTPException.NotFound(m, c)'), [
      'throw-in-use-case',
    ])
    assert.deepEqual(thrown('    return Promise.reject(error)'), [
      'throw-in-use-case',
    ])
    assert.deepEqual(thrown("    if (!x) throw new Error('no profile')"), [
      'throw-in-use-case',
    ])
    assert.deepEqual(thrown('    throw refusal'), ['throw-in-use-case'])
    assert.deepEqual(
      thrown('    try { await x() } catch (error) {\n      throw error\n    }'),
      [],
    )
    assert.deepEqual(thrown('    // never throw HTTPException here'), [])
  })

  test('a repository throws only a bug or the error it caught', ({
    assert,
  }) => {
    const path = 'backend/app/repositories/post/post.lucid.repository.ts'
    const thrown = (text: string) => rules([{ path, text }])
    assert.deepEqual(
      thrown("throw HTTPException.NotFound('x', 'POST_NOT_FOUND')\n"),
      ['throw-in-repository'],
    )
    assert.deepEqual(thrown("throw { code: 'POST_TAKEN' }\n"), [
      'throw-in-repository',
    ])
    assert.deepEqual(thrown('return Promise.reject(error)\n'), [
      'throw-in-repository',
    ])
    assert.deepEqual(
      thrown("if (!trx) throw new Error('requires a transaction')\n"),
      [],
    )
    assert.deepEqual(
      thrown('try {\n  await q()\n} catch (error) {\n  throw error\n}\n'),
      [],
    )
    assert.deepEqual(
      rules([
        {
          path: 'backend/app/repositories/post/post.e2e.spec.ts',
          text: 'throw new HTTPException()\n',
        },
      ]),
      [],
    )
  })

  test('a controller reads the input only through validateUsing', ({
    assert,
  }) => {
    const read = (body: string) =>
      rules([{ path: CONTROLLER, text: controller(body) }])
    assert.deepEqual(read('    const x = context.request.body()'), [
      'raw-input-in-controller',
    ])
    assert.deepEqual(read("    const x = context.request.input('id')"), [
      'raw-input-in-controller',
    ])
    assert.deepEqual(read('    await V.validate(context.request.all())'), [
      'raw-input-in-controller',
    ])
    assert.deepEqual(
      read('    await this.useCase.execute({ ...context.request.body() })'),
      ['raw-body-spread'],
    )
    assert.deepEqual(
      read('    await this.useCase.execute({ ...ctx.params, actor })'),
      ['raw-body-spread'],
    )
  })

  test('a use-case importing a policy is refused', ({ assert }) => {
    assert.deepEqual(
      rules([
        {
          path: USE_CASE,
          text: "import CityPolicy from '#policies/city.policy'\n".concat(
            useCase('    return right(payload)'),
          ),
        },
      ]),
      ['policy-outside-use-case'],
    )
  })

  test('the trash filter by hand is refused outside the model and the migrations', ({
    assert,
  }) => {
    const text =
      "query.whereNull('deletedAt')\nq.whereNotNull('posts.deleted_at')\n"
    assert.deepEqual(
      lines([
        {
          path: 'backend/app/repositories/post/post.lucid.repository.ts',
          text,
        },
      ]),
      [
        ['trash-filter', 1],
        ['trash-filter', 2],
      ],
    )
    for (const path of [
      'backend/app/models/post.ts',
      'backend/database/migrations/1_purge_posts.ts',
      'backend/app/repositories/post/post.e2e.spec.ts',
    ])
      assert.deepEqual(rules([{ path, text }]), [], path)
  })

  test('VineJS comes from #core/validator and schemas live in app/validators', ({
    assert,
  }) => {
    const raw = "import vine from '@vinejs/vine'\n"
    assert.deepEqual(
      rules([
        { path: 'backend/app/validators/posts/posts.validator.ts', text: raw },
      ]),
      ['vine-banned'],
    )
    // Subpath, multi-line import and re-export are the same import (backend.md §4.4).
    const validator = 'backend/app/validators/posts/posts.validator.ts'
    for (const text of [
      "import type { FieldContext } from '@vinejs/vine/types'\n",
      "import {\n  SimpleMessagesProvider,\n  errors,\n} from '@vinejs/vine'\n",
      "export { errors } from '@vinejs/vine'\n",
    ])
      assert.deepEqual(
        run([{ path: validator, text }]).map((finding) => [
          finding.rule,
          finding.line,
        ]),
        [['vine-banned', text.split('\n').length - 1]],
        text,
      )
    for (const file of [
      // A job validates its own payload (backend.md §4.12, DECISIONS.md #1295).
      {
        path: 'backend/app/jobs/optimize-image.job.ts',
        text: "import { vine } from '#core/validator'\nconst V = vine.create({})\n",
      },
      { path: 'backend/app/core/validator.ts', text: raw },
      {
        path: validator,
        text: "import type { FieldContext } from '#core/validator'\nexport const V = vine.create({})\n",
      },
      { path: 'backend/app/core/slug.unit.spec.ts', text: raw },
    ])
      assert.deepEqual(rules([file]), [], file.path)
    assert.deepEqual(
      rules([
        {
          path: CONTROLLER,
          text: 'const V = vine.create({})\n',
        },
      ]),
      ['validator-per-resource'],
    )
  })

  test('a cross-cutting folder of an Adonis app/ missing is refused', ({
    assert,
  }) => {
    const dirs = [
      'abilities',
      'core',
      'domain',
      'exceptions',
      'features',
      'guards',
      'middleware',
      'models',
      'policies',
      'repositories',
      'services',
      'validators',
    ]
    const tree = dirs.map((dir) => ({
      path: `backend/app/${dir}/.gitkeep`,
      text: '',
    }))
    const adonis = { path: 'backend/adonisrc.ts', text: '' }
    assert.deepEqual(rules([adonis, ...tree]), [])
    assert.deepEqual(
      run([
        adonis,
        ...tree.filter((file) => !file.path.includes('/policies/')),
      ]).map((finding) => [finding.rule, finding.file]),
      [['required-directory', 'backend/app/policies/']],
    )
    // Not an Adonis backend: the tree is not this one.
    assert.deepEqual(rules(tree.slice(1)), [])
  })
})

/**
 * The edge guards of the catalog (DECISIONS.md #929, #930): the text field without a ceiling and the
 * public sign-up that answers a conflict to an anonymous caller.
 */
test.group('pattern:check > edge guards (DECISIONS.md #929, #930)', () => {
  const only = (id: string, files: ReadonlyArray<SourceFile>) =>
    run(files)
      .filter((finding) => finding.rule === id)
      .map((finding) => [finding.file, finding.line])

  test('a vine.string() without a ceiling is refused, at its line', ({
    assert,
  }) => {
    const path = 'backend/app/validators/posts/posts.validator.ts'
    const text = [
      'export const V = vine.create({',
      '  title: vine.string().trim(),',
      '  body: vine',
      '    .string()',
      '    .trim()',
      '    .minLength(1),',
      '  slug: vine.string().trim().use(slugRule()),',
      '  code: vine.string().parse(normalize).use(slugRule()),',
      '  name: vine',
      '    .string()',
      '    .parse((value) => vine.string().maxLength(9).in([value]))',
      '    .use(cepRule()),',
      '})',
    ].join('\n')

    // `.parse()` with a rule that is not a document format bounds nothing, and a `.maxLength()` or
    // `.in()` inside the callback is not a method of the chain (line 10's inner `vine.string()` is
    // its own chain, bounded by its own `.maxLength()`).
    assert.deepEqual(only('unbounded-string', [{ path, text }]), [
      [path, 2],
      [path, 3],
      [path, 7],
      [path, 8],
    ])
  })

  test('a ceiling, a bounded format, a closed list and the password pass', ({
    assert,
  }) => {
    const text = [
      'export const V = vine.create({',
      '  title: vine.string().trim().maxLength(160),',
      '  body: vine',
      '    .string()',
      '    .trim()',
      '    .maxLength(20_000),',
      '  cpf: vine.string().trim().fixedLength(11),',
      '  id: vine.string().uuid(),',
      "  kind: vine.string().trim().in(['a', 'b']),",
      '  opensAt: vine.string().trim().regex(TIME),',
      '  zip: vine.string().parse(normalize).use(cepRule()),',
      '  tax: vine.string().parse(normalize).use(cnpjRule()),',
      '  email: vine.string().trim().toLowerCase().email(),',
      '  password: vine.string().minLength(8),',
      '  passwordConfirmation: vine.string(),',
      '  currentPassword: vine.string().minLength(1),',
      '  // title: vine.string()',
      '  content: Rule.richText(),',
      '})',
    ].join('\n')

    assert.deepEqual(
      only('unbounded-string', [
        { path: 'backend/app/validators/posts/posts.validator.ts', text },
      ]),
      [],
    )
    // The rule method named `password` in `core/validator.ts` is the password too.
    assert.deepEqual(
      PatternRules.unboundedStrings(
        'class Rule {\n  static password() {\n    return vine.string().trim().minLength(8)\n  }\n  static search() {\n    return vine.string().trim()\n  }\n}',
      ),
      [6],
    )
  })

  test('the ceiling is read only in validators: a spec and a use-case are out of scope', ({
    assert,
  }) => {
    const text = 'const x = vine.string().trim()'
    assert.deepEqual(
      only('unbounded-string', [
        { path: 'backend/app/validators/posts/posts.unit.spec.ts', text },
        {
          path: 'backend/app/features/a/b/create/create.use-case.ts',
          text,
        },
      ]),
      [],
    )
  })

  test('a public sign-up that answers a conflict is refused, at its line', ({
    assert,
  }) => {
    const path =
      'backend/app/features/authentication/registration/sign-up/sign-up.use-case.ts'
    const text = [
      "import { UserRepository } from '#repositories/user/user.repository'",
      'if (found)',
      "  return left(HTTPException.Conflict(this.i18n.t('users.email_taken'), 'USER_ALREADY_EXISTS'))",
      "const code = 'EMAIL_IN_USE'",
      'context.response.status(409)',
      '// a 409 here would tell anyone that the e-mail has an account',
      "const other = 'PROFILE_INCOMPLETE'",
    ].join('\n')

    assert.deepEqual(PatternRules.signupConflicts(text), [3, 4, 5])
    // Without the user, the folder alone is not an account action (event registration).
    assert.deepEqual(
      only('signup-conflict', [
        { path, text: text.split('\n').slice(1).join('\n') },
      ]),
      [],
    )
    assert.deepEqual(only('signup-conflict', [{ path, text }]), [
      [path, 3],
      [path, 4],
      [path, 5],
    ])
  })

  test('the sign-up is found by folder: sign-up*, registrations; other actions and specs are out', ({
    assert,
  }) => {
    const text = [
      "import { User } from '#domain/user/user.entity'",
      "return left(HTTPException.Conflict('x', 'USER_ALREADY_EXISTS'))",
    ].join('\n')
    const paths = [
      'backend/app/features/authentication/registration/sign-up-producer/sign-up-producer.controller.ts',
      'backend/app/features/authentication/registrations/customers/create/create.use-case.ts',
      'backend/app/features/storefront/registrations/create/create.use-case.ts',
      'backend/app/features/accounts/register/register.use-case.ts',
      'backend/app/features/platform/cities/create/create.use-case.ts',
      'backend/app/features/authentication/registration/sign-up/sign-up.unit.spec.ts',
    ]

    assert.deepEqual(
      only(
        'signup-conflict',
        paths.map((path) => ({ path, text })),
      ).map(([file]) => file),
      paths.slice(0, 4),
    )
  })

  test('the conflict that lives in the imported refusal is followed: delivery case', ({
    assert,
  }) => {
    const refusal = {
      path: 'backend/app/features/_shared.customer-refusal.ts',
      text: [
        'export class CustomerRefusal {',
        '  static notFound(i18n: I18n): HTTPException {',
        "    return HTTPException.NotFound(i18n.t('x'), 'CUSTOMER_NOT_FOUND')",
        '  }',
        '  static emailRefused(i18n: I18n): HTTPException {',
        "    return HTTPException.Conflict(i18n.t('x'), 'CUSTOMER_EMAIL_DUPLICATE')",
        '  }',
        '}',
      ].join('\n'),
    }
    const path =
      'backend/app/features/authentication/registrations/customers/create/create.use-case.ts'
    const action = {
      path,
      text: [
        "import { CustomerRefusal } from '#features/_shared.customer-refusal'",
        "import { User } from '#domain/user/user.entity'",
        'if (!found) return left(CustomerRefusal.notFound(this.i18n))',
        'if (byEmail) return left(CustomerRefusal.emailRefused(this.i18n))',
        'if (byPhone) return left(Refusals.phoneTaken(this.i18n))',
        'const code = CODES.CUSTOMER_EMAIL_TAKEN',
        'const taken = await this.users.isEmailTaken(payload.email)',
      ].join('\n'),
    }

    assert.deepEqual(only('signup-conflict', [refusal, action]), [
      [path, 4],
      [path, 5],
      [path, 6],
    ])
    // Not imported, not followed: the refusal of another file is someone else's.
    assert.deepEqual(
      only('signup-conflict', [
        refusal,
        { path, text: action.text.split('\n').slice(1, 4).join('\n') },
      ]),
      [],
    )
  })

  test('an event registration of the storefront is not an account: adacaibs case', ({
    assert,
  }) => {
    const path =
      'backend/app/features/storefront/registrations/create/create.use-case.ts'
    const text = [
      "import { EventRepository } from '#repositories/event/event.repository'",
      "import { RegistrationRepository } from '#repositories/registration/registration.repository'",
      "if (taken) return left(HTTPException.Conflict('x', 'REGISTRATION_ALREADY_EXISTS'))",
    ].join('\n')

    assert.deepEqual(only('signup-conflict', [{ path, text }]), [])
  })
})

/**
 * The rules brought from the adacaibs (DECISIONS.md #987, #988): a controller no route reaches, a
 * per-record route without `ctx.bouncer`, the actor passed as an id and the page default redeclared.
 */
test.group(
  'pattern:check > route, bouncer, actor and page (DECISIONS.md #987, #988)',
  () => {
    const UPDATE =
      'backend/app/features/account/profile/update/update.controller.ts'
    const SIGN_IN =
      'backend/app/features/authentication/sessions/sign-in/sign-in.controller.ts'
    const HEALTH = 'backend/app/features/health-check.controller.ts'
    const routes = (text: string) => ({ path: 'backend/start/routes.ts', text })
    const controller = (path: string) => ({
      path,
      text: 'export default class X {}\n',
    })
    const unrouted = (files: ReadonlyArray<SourceFile>) =>
      run(files)
        .filter((finding) => finding.rule === 'controller-without-route')
        .map((finding) => finding.file)

    test('the route and bouncer ids are unique against the catalog and point at the standard', ({
      assert,
    }) => {
      const ids = [
        ...PatternRules.CATALOG,
        ...PatternRules.TREE,
        ...RouteRules.bouncerRequired([]),
        RouteRules.CONTROLLER_WITHOUT_ROUTE,
      ].map((rule) => rule.id)
      assert.lengthOf(new Set(ids), ids.length)
      assert.match(RouteRules.CONTROLLER_WITHOUT_ROUTE.section, /\.md §/)
    })

    test('the generated key nests every folder and Pascal-cases the file', ({
      assert,
    }) => {
      assert.equal(
        RouteRules.controllerKey(UPDATE),
        'controllers.account.profile.update.Update',
      )
      assert.equal(
        RouteRules.controllerKey(
          'backend/app/features/administration/audit-logs/paginate/paginate.controller.ts',
        ),
        'controllers.administration.auditLogs.paginate.Paginate',
      )
      assert.equal(
        RouteRules.controllerKey(SIGN_IN),
        'controllers.authentication.sessions.signIn.SignIn',
      )
      assert.equal(RouteRules.controllerKey(HEALTH), 'controllers.HealthCheck')
      assert.isNull(
        RouteRules.controllerKey('backend/app/core/x.controller.ts'),
      )
    })

    test('a controller that no route references is refused; a routed one is not', ({
      assert,
    }) => {
      const files = [
        controller(UPDATE),
        controller(SIGN_IN),
        controller(HEALTH),
        routes(
          [
            "router.get('/health-check', [controllers.HealthCheck])",
            "router.put('/', [controllers.account.profile.update.Update])",
          ].join('\n'),
        ),
      ]

      assert.deepEqual(unrouted(files), [SIGN_IN])
    })

    test('the reference is the whole key: a longer key or a comment does not route it', ({
      assert,
    }) => {
      const show =
        'backend/app/features/account/profile/show/show.controller.ts'
      assert.deepEqual(
        unrouted([
          controller(show),
          routes(
            [
              '// controllers.account.profile.show.Show is not ready',
              "router.get('/', [controllers.account.profile.show.ShowAll])",
            ].join('\n'),
          ),
        ]),
        [show],
      )
    })

    test('without a file in start/ there is no route list to read, so nothing is refused', ({
      assert,
    }) => {
      assert.deepEqual(unrouted([controller(SIGN_IN)]), [])
    })

    test('a listed controller without ctx.bouncer is refused with the reason; one that authorizes is not', ({
      assert,
    }) => {
      const archive =
        'backend/app/features/administrator/users/archive/archive.controller.ts'
      const check = (text: string) =>
        PatternCheck.run({
          files: [{ path: archive, text }],
          exceptions: [],
          baseline: [],
          bouncerRequired: [
            { file: archive, reason: 'nobody archives themselves' },
          ],
        }).filter((finding) => finding.rule.startsWith('bouncer-required'))

      const refused = check('return context.response.ok({})\n')
      assert.deepEqual(
        refused.map((finding) => finding.rule),
        ['bouncer-required'],
      )
      assert.include(refused[0]?.message ?? '', 'nobody archives themselves')
      assert.deepEqual(
        check(
          'await context.bouncer.with(UserPolicy).authorize("archive", user)\n',
        ),
        [],
      )
      // The call in a comment is not a call.
      assert.lengthOf(check('// context.bouncer.with(UserPolicy)\n'), 1)
    })

    test('an entry whose controller does not exist, or without a reason, fails', ({
      assert,
    }) => {
      const findings = PatternCheck.run({
        files: [],
        exceptions: [],
        baseline: [],
        bouncerRequired: [
          { file: 'backend/app/features/a/b/c/c.controller.ts', reason: ' ' },
        ],
      })

      assert.deepEqual(
        findings.map((finding) => finding.rule),
        ['bouncer-required-without-controller', 'exception-without-reason'],
      )
    })

    test('the kit controllers with a policy are checked where they exist, without a list', ({
      assert,
    }) => {
      const download =
        'backend/app/features/storages/files/download/download.controller.ts'
      assert.deepEqual(
        rules([{ path: download, text: 'return context.response.ok({})\n' }]),
        ['bouncer-required'],
      )
      // A block left off takes its controllers away: nothing to check, nothing missing.
      assert.deepEqual(rules([]), [])
    })

    test('the BOUNCER_REQUIRED list from outside is narrowed', ({ assert }) => {
      assert.throws(() => PatternCheck.bouncerEntries({}))
      assert.throws(() => PatternCheck.bouncerEntries([{ file: 'a' }]))
      assert.deepEqual(
        PatternCheck.bouncerEntries([{ file: 'a', reason: 'b' }]),
        [{ file: 'a', reason: 'b' }],
      )
    })

    test('the actor as an id in a use-case is refused; the Actor is not', ({
      assert,
    }) => {
      const path =
        'backend/app/features/platform/cities/update/update.use-case.ts'
      const lines = (text: string) =>
        run([{ path, text }])
          .filter((finding) => finding.rule === 'actor-as-id')
          .map((finding) => finding.line)

      assert.deepEqual(lines('type Payload = {\n  actor: string\n}\n'), [2])
      assert.deepEqual(lines('type Payload = { actor?: number }\n'), [1])
      assert.deepEqual(
        lines('type Payload = { actor: Actor; id: string }\n'),
        [],
      )
    })

    test('a page default redeclared in a feature is refused; the shared PAGINATION is not', ({
      assert,
    }) => {
      const path =
        'backend/app/features/platform/cities/paginate/paginate.use-case.ts'
      const hits = (text: string) =>
        run([{ path, text }])
          .filter((finding) => finding.rule === 'local-pagination-constant')
          .map((finding) => finding.line)

      assert.deepEqual(hits('const PER_PAGE = 20\nconst PAGE = 1\n'), [1, 2])
      assert.deepEqual(hits('export const DEFAULT_PAGE_SIZE = 10\n'), [1])
      assert.deepEqual(
        hits('const perPage = payload.perPage ?? PAGINATION.PER_PAGE\n'),
        [],
      )
    })
  },
)

test.group(
  'pattern:check > tenant scope declaration (DECISIONS.md #1012, #1013)',
  () => {
    const hits = (path: string, text: string) =>
      run([{ path, text }])
        .filter((finding) => finding.rule === 'tenant-scope-declaration')
        .map((finding) => finding.line)

    test('a route, use case or service that declares the scope is refused', ({
      assert,
    }) => {
      const body =
        'await TenantScope.system(() => sweep())\nTenantScope.of(id, run)\nJobDispatch.outsideRequest(go)\n'

      for (const path of [
        'backend/app/features/storages/files/delete/delete.use-case.ts',
        'backend/app/features/storages/files/delete/delete.controller.ts',
        'backend/app/services/storage/storage.service.ts',
        'backend/start/events.ts',
      ])
        assert.deepEqual(hits(path, body), [1, 2, 3], path)
    })

    test('every other way to reach the declaration is refused too (#1013)', ({
      assert,
    }) => {
      const path =
        'backend/app/features/storages/files/delete/delete.controller.ts'
      const forms: ReadonlyArray<readonly [string, string]> = [
        ['generic', 'TenantScope.system<void>(() => sweep())'],
        ['generic of', 'TenantScope.of<number>(id, run)'],
        ['spaces', 'TenantScope . system(run)'],
        ['line break', 'TenantScope\n  .system(run)'],
        ['call', 'TenantScope.system.call(TenantScope, run)'],
        ['index', "TenantScope['system'](run)"],
        ['destructuring', 'const { system } = TenantScope'],
        ['destructuring across lines', 'const {\n  of,\n} = TenantScope'],
        ['alias', 'const Scope = TenantScope\n'],
        [
          'renamed import',
          "import { TenantScope as Scope } from '#core/tenant-scope'",
        ],
        ['job dispatch', "import { JobDispatch } from '#core/tenant-scope'"],
      ]

      for (const [name, text] of forms)
        assert.isAbove(hits(path, text).length, 0, name)
    })

    test('a string or template that names the call is not a call', ({
      assert,
    }) => {
      assert.deepEqual(
        hits(
          'backend/app/features/storages/files/delete/delete.use-case.ts',
          [
            "const hint = 'wrap it in TenantScope.system(fn)'",
            'const also = `or TenantScope.of(id, fn)`',
            'const quoted = "JobDispatch"',
          ].join('\n'),
        ),
        [],
      )
    })

    test('reading the scope and the factories named of-something are not a declaration', ({
      assert,
    }) => {
      const path = 'backend/app/middleware/auth.middleware.ts'

      assert.deepEqual(
        hits(
          path,
          [
            "import { TenantScope } from '#core/tenant-scope'",
            'ctx.tenantScope = TenantScope.ofAccess(actor, has)',
            'const scope = TenantScope.ofPublic(id, [])',
            'TenantScope.ofCustomer(actor.id, null)',
            'const current = TenantScope.current()',
            'if (TenantScope.reads(id)) go()',
          ].join('\n'),
        ),
        [],
      )
    })

    test('commands, seeders, jobs, tests and specs declare it; a comment that names it is not a call', ({
      assert,
    }) => {
      const body = 'await TenantScope.system(() => sweep())\n'

      for (const path of [
        'backend/commands/storages-prune.command.ts',
        'backend/database/seeders/demo.seed.ts',
        'backend/app/jobs/optimize-image.job.ts',
        'backend/tests/http-context-fixtures.ts',
        'backend/app/core/tenant-scope.unit.spec.ts',
      ])
        assert.deepEqual(hits(path, body), [], path)
      assert.deepEqual(
        hits(
          'backend/app/core/audit-context.ts',
          '// a job declares TenantScope.of(tenantId, fn)\nconst x = 1\n',
        ),
        [],
      )
      // Reading the scope is not declaring it.
      assert.deepEqual(
        hits(
          'backend/app/repositories/shared/tenant-scoped.ts',
          'const scope = TenantScope.current()\n',
        ),
        [],
      )
    })
  },
)

test.group(
  'pattern:check > async context outside core (DECISIONS.md #1013)',
  () => {
    const hits = (path: string, text: string) =>
      run([{ path, text }])
        .filter((finding) => finding.rule === 'async-context-outside-core')
        .map((finding) => finding.line)
    const CONTROLLER =
      'backend/app/features/storages/files/delete/delete.controller.ts'

    test('leaving the context by hand outside core is refused', ({
      assert,
    }) => {
      const forms: ReadonlyArray<readonly [string, string]> = [
        ['runOutsideContext', 'HttpContext.runOutsideContext(() => go())'],
        ['own storage', "import { AsyncLocalStorage } from 'node:async_hooks'"],
        ['resource', "const resource = new AsyncResource('x')"],
        [
          'event emitter resource',
          "import { EventEmitterAsyncResource } from 'node:events'",
        ],
        [
          'event emitter resource subclass',
          'class Bus extends EventEmitterAsyncResource {}',
        ],
        [
          'Reflect over the scope',
          'Reflect.apply(TenantScope.of, null, [id, go])',
        ],
        ['Reflect over the dispatch', 'Reflect.get(JobDispatch, key)'],
      ]

      for (const [name, text] of forms)
        assert.isAbove(hits(CONTROLLER, text).length, 0, name)
    })

    test('core, the config flag and the specs are not refused', ({
      assert,
    }) => {
      const text = 'const storage = new AsyncLocalStorage<number>()\n'

      assert.deepEqual(
        hits('backend/app/core/transaction-context.ts', text),
        [],
      )
      assert.deepEqual(
        hits('backend/app/core/tenant-scope.unit.spec.ts', text),
        [],
      )
      assert.deepEqual(
        hits('backend/config/app.ts', 'useAsyncLocalStorage: true,\n'),
        [],
      )
      assert.deepEqual(hits(CONTROLLER, 'Reflect.has(target, key)\n'), [])
    })
  },
)

test.group(
  'pattern:check > spec seam outside spec (DECISIONS.md #1013)',
  () => {
    const hits = (path: string, text: string) =>
      run([{ path, text }])
        .filter((finding) => finding.rule === 'spec-seam-outside-spec')
        .map((finding) => finding.line)

    test('the application that calls dispatchingWith is refused, in any folder', ({
      assert,
    }) => {
      const body = 'await OptimizeImageJob.dispatchingWith(fake, () => go())\n'

      for (const path of [
        'backend/app/features/storages/files/complete/complete.controller.ts',
        'backend/start/events.ts',
        'backend/app/jobs/send-email.job.ts',
        'backend/commands/storages-prune.command.ts',
        'backend/app/jobs/optimize-image.job.ts',
      ])
        assert.deepEqual(hits(path, body), [1], path)

      const forms: ReadonlyArray<readonly [string, string]> = [
        ['line break', 'OptimizeImageJob\n  .dispatchingWith(fake, go)'],
        ['destructuring', 'const { dispatchingWith } = OptimizeImageJob'],
      ]
      for (const [name, text] of forms)
        assert.isAbove(hits('backend/start/events.ts', text).length, 0, name)
    })

    test('the declaration, the specs, tests/ and comments are not refused', ({
      assert,
    }) => {
      assert.deepEqual(
        hits(
          'backend/app/jobs/optimize-image.job.ts',
          '  static async dispatchingWith<TResult>(\n    dispatch: Dispatch,\n',
        ),
        [],
      )
      assert.deepEqual(
        hits(
          'backend/app/jobs/optimize-image.job.unit.spec.ts',
          'await OptimizeImageJob.dispatchingWith(fake, go)\n',
        ),
        [],
      )
      assert.deepEqual(
        hits(
          'backend/tests/queue-fixtures.ts',
          'await OptimizeImageJob.dispatchingWith(fake, go)\n',
        ),
        [],
      )
      assert.deepEqual(
        hits(
          'backend/start/events.ts',
          '// a spec swaps the queue by OptimizeImageJob.dispatchingWith\n',
        ),
        [],
      )
    })
  },
)
