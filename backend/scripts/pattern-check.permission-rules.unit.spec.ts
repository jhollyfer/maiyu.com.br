import { test } from '@japa/runner'

import { PermissionRules } from './pattern-check.permission-rules.ts'
import { RouteRules } from './pattern-check.route-rules.ts'
import { PatternRules } from './pattern-check.rules.ts'
import type { SourceFile } from './pattern-check.rules.ts'
import { PatternCheck } from './pattern-check.ts'

/**
 * The permission rules of the catalog (`backend.md` §4.14, DECISIONS.md #1236): a route behind the
 * session names who may call it, and every slug of the catalog has its label in every language.
 */
const ROUTES = 'backend/start/routes.ts'
const OTHER = 'backend/start/routes.panel.ts'
const routes = (...lines: ReadonlyArray<string>): SourceFile => ({
  path: ROUTES,
  text: [...lines, ''].join('\n'),
})
const run = (
  files: ReadonlyArray<SourceFile>,
  anyAccountRoutes: ReadonlyArray<{ route: string; reason: string }> = [],
) => PatternCheck.run({ files, exceptions: [], baseline: [], anyAccountRoutes })
const required = (
  files: ReadonlyArray<SourceFile>,
  anyAccountRoutes: ReadonlyArray<{ route: string; reason: string }> = [],
) =>
  run(files, anyAccountRoutes).filter(
    (finding) => finding.rule === 'permission-required',
  )

test.group('pattern:check > permission-required', () => {
  const group = (use: string, ...body: ReadonlyArray<string>) => [
    'router',
    '  .group(() => {',
    ...body.map((line) => `    ${line}`),
    '  })',
    "  .prefix('administration/notices')",
    `  .use(${use})`,
  ]
  const create = [
    'router',
    "  .post('/', [controllers.administration.notices.create.Create])",
    "  .as('administration.notices.create')",
  ]

  test('the ids are unique against the whole catalog and point at the standard', ({
    assert,
  }) => {
    const mine = [
      ...PermissionRules.permissionRequired([]),
      PermissionRules.catalogLabels([]),
    ]
    const ids = [
      ...PatternRules.CATALOG,
      ...PatternRules.TREE,
      ...RouteRules.bouncerRequired([]),
      RouteRules.CONTROLLER_WITHOUT_ROUTE,
      ...mine,
    ].map((rule) => rule.id)

    assert.lengthOf(new Set(ids), ids.length)
    for (const rule of mine) assert.match(rule.section, /\.md §/)
  })

  test('a group behind auth() and can() passes', ({ assert }) => {
    const file = routes(
      ...group(
        '[middleware.auth(), middleware.can(PERMISSION.NOTICES_MANAGE)]',
        ...create,
      ),
    )

    assert.deepEqual(required([file]), [])
  })

  test('a group behind auth() alone fails on the line of the route, naming it', ({
    assert,
  }) => {
    const file = routes(...group('middleware.auth()', ...create))
    const [finding, ...rest] = required([file])

    assert.lengthOf(rest, 0)
    assert.equal(finding?.file, ROUTES)
    assert.equal(finding?.line, 3)
    assert.equal(finding?.section, 'backend.md §4.14')
    assert.include(finding?.message ?? '', 'administration.notices.create')
  })

  test('a read behind auth() alone fails too: any account is a decision, never a default', ({
    assert,
  }) => {
    const file = routes(
      ...group(
        'middleware.auth()',
        'router',
        "  .get('/', [controllers.administration.notices.paginate.Paginate])",
        "  .as('administration.notices.paginate')",
      ),
    )

    assert.lengthOf(required([file]), 1)
  })

  test('owner() on the group passes', ({ assert }) => {
    const file = routes(
      ...group('[middleware.auth(), middleware.owner()]', ...create),
    )

    assert.deepEqual(required([file]), [])
  })

  test('the can() of the route itself passes inside a group that is only auth()', ({
    assert,
  }) => {
    const file = routes(
      ...group(
        'middleware.auth()',
        ...create,
        '  .use(middleware.can(PERMISSION.NOTICES_MANAGE))',
        'router',
        "  .delete(':id', [controllers.administration.notices.delete.Delete])",
        "  .as('administration.notices.delete')",
      ),
    )
    const findings = required([file])

    assert.lengthOf(findings, 1)
    assert.include(findings[0]?.message ?? '', 'administration.notices.delete')
  })

  test('a nested group inherits the auth() of the outer one and brings its own can()', ({
    assert,
  }) => {
    const file = routes(
      'router',
      '  .group(() => {',
      ...group('middleware.can(PERMISSION.NOTICES_MANAGE)', ...create).map(
        (line) => `    ${line}`,
      ),
      '    router',
      "      .get('me', [controllers.administration.me.show.Show])",
      "      .as('administration.me.show')",
      '  })',
      '  .use(middleware.auth())',
    )
    const findings = required([file])

    assert.lengthOf(findings, 1)
    assert.include(findings[0]?.message ?? '', 'administration.me.show')
  })

  test('a route by role still passes: the role middlewares leave in the batch that removes the tenant', ({
    assert,
  }) => {
    for (const guard of [
      'middleware.role(STAFF_USER_ROLES)',
      'middleware.staff({ roles: STAFF_USER_ROLES })',
      'middleware.platform()',
      'middleware.customer()',
    ]) {
      const file = routes(...group(`[middleware.auth(), ${guard}]`, ...create))

      assert.deepEqual(required([file]), [], guard)
    }
  })

  test('a route with no auth() on the chain is not this rule: public, optional or 401', ({
    assert,
  }) => {
    const file = routes(
      'router',
      "  .post('sign-in', [controllers.authentication.sessions.signIn.SignIn])",
      "  .as('authentication.sessions.sign-in')",
      '  .use([middleware.public(), signInThrottle])',
      'router',
      "  .get('cart', [controllers.storefront.cart.show.Show])",
      "  .as('storefront.cart.show')",
      '  .use(middleware.silentAuth())',
      "router.get('/forgotten', [controllers.Forgotten]).as('forgotten')",
    )

    assert.deepEqual(required([file]), [])
  })

  test('a can() inside a comment is not a guard', ({ assert }) => {
    const file = routes(
      ...group(
        'middleware.auth() /* middleware.can(PERMISSION.NOTICES_MANAGE) */',
        '// .use(middleware.can(PERMISSION.NOTICES_MANAGE))',
        ...create,
      ),
    )

    assert.lengthOf(required([file]), 1)
  })

  test('a parenthesis inside a path does not move the end of the call', ({
    assert,
  }) => {
    const file = routes(
      ...group(
        '[middleware.auth(), middleware.can(PERMISSION.NOTICES_MANAGE)]',
        'router',
        "  .get('files/:name(.*)', [controllers.administration.files.show.Show])",
        "  .as('administration.files.show')",
        ...create,
      ),
    )

    assert.deepEqual(required([file]), [])
  })

  test('the kit routes any account calls pass without an entry of the project', ({
    assert,
  }) => {
    const file = routes(
      'router',
      '  .group(() => {',
      '    router',
      "      .put('/', [controllers.account.profile.update.Update])",
      "      .as('account.profile.update')",
      '  })',
      "  .prefix('account/profile')",
      '  .use(middleware.auth())',
    )

    assert.deepEqual(required([file]), [])
  })

  test('a route the project lists as any-account passes, and only that one', ({
    assert,
  }) => {
    const file = routes(
      ...group(
        'middleware.auth()',
        'router',
        "  .get('mine', [controllers.orders.mine.Mine])",
        "  .as('orders.mine')",
        ...create,
      ),
    )
    const findings = required(
      [file],
      [{ route: 'orders.mine', reason: 'the account reads its own orders' }],
    )

    assert.lengthOf(findings, 1)
    assert.include(findings[0]?.message ?? '', 'administration.notices.create')
  })

  test('an unnamed route behind auth() alone is named by its verb and path', ({
    assert,
  }) => {
    const file = routes(
      ...group(
        'middleware.auth()',
        "router.post('publish', [controllers.Publish])",
      ),
    )

    assert.include(required([file])[0]?.message ?? '', 'POST publish')
  })

  test('an entry of the project that names no route, or has no reason, fails', ({
    assert,
  }) => {
    const file = routes(...group('middleware.auth()', ...create))
    const metas = run(
      [file],
      [
        { route: 'orders.gone', reason: 'the account reads its own orders' },
        { route: 'administration.notices.create', reason: ' ' },
      ],
    ).map((finding) => finding.rule)

    assert.include(metas, 'any-account-without-route')
    assert.include(metas, 'exception-without-reason')
  })

  test('routes(): verb, name, path and the guards of the whole chain', ({
    assert,
  }) => {
    const file = routes(
      ...group(
        '[middleware.auth(), middleware.can(PERMISSION.NOTICES_MANAGE)]',
        ...create,
        '  .use([uploadThrottle, middleware.idempotency({ required: true })])',
      ),
    )

    assert.deepEqual(PermissionRules.routes(file.text), [
      {
        line: 3,
        verb: 'POST',
        path: '/',
        name: 'administration.notices.create',
        guards: ['idempotency', 'auth', 'can'],
        opaque: false,
      },
    ])
  })
})

test.group('pattern:check > permission-required: every way to register', () => {
  const inGroup = (use: string, ...body: ReadonlyArray<string>) =>
    routes(
      'router',
      '  .group(() => {',
      ...body.map((line) => `    ${line}`),
      '  })',
      `  .use(${use})`,
    )
  const RESOURCE = [
    'router',
    "  .resource('notices', controllers.administration.Notices)",
    "  .as('administration.notices')",
  ]

  test('router.resource() behind auth() alone fails, named by its `.as()`', ({
    assert,
  }) => {
    const [finding, ...rest] = required([
      inGroup('middleware.auth()', ...RESOURCE),
    ])

    assert.lengthOf(rest, 0)
    assert.equal(finding?.line, 3)
    assert.include(finding?.message ?? '', 'administration.notices')
  })

  test('router.resource() passes with the can() of the group or of its own `*`', ({
    assert,
  }) => {
    const byGroup = inGroup(
      '[middleware.auth(), middleware.can(PERMISSION.NOTICES_MANAGE)]',
      ...RESOURCE,
    )
    const byItself = routes(
      ...RESOURCE,
      "  .use('*', [middleware.auth(), middleware.can(PERMISSION.NOTICES_MANAGE)])",
    )

    assert.deepEqual(required([byGroup, { ...byItself, path: OTHER }]), [])
  })

  test('a can() on some actions of a resource does not guard the others', ({
    assert,
  }) => {
    const file = inGroup(
      'middleware.auth()',
      ...RESOURCE,
      "  .use(['destroy'], middleware.can(PERMISSION.NOTICES_DELETE))",
    )

    assert.lengthOf(required([file]), 1)
  })

  test('auth() on some actions of a resource already puts it behind the session', ({
    assert,
  }) => {
    const file = routes(
      ...RESOURCE,
      "  .use(['store', 'update'], middleware.auth())",
    )

    assert.lengthOf(required([file]), 1)
  })

  test('router.route() behind auth() alone fails, and passes with can()', ({
    assert,
  }) => {
    const ROUTE = [
      'router',
      "  .route('publish', ['POST', 'PUT'], [controllers.Publish])",
      "  .as('administration.notices.publish')",
    ]
    const open = inGroup('middleware.auth()', ...ROUTE)
    const guarded = inGroup('[middleware.auth(), middleware.owner()]', ...ROUTE)

    assert.include(
      required([open])[0]?.message ?? '',
      'administration.notices.publish',
    )
    assert.deepEqual(required([guarded]), [])
  })

  test('a guard handed by a variable is not read: the rule asks for the literal form', ({
    assert,
  }) => {
    for (const use of [
      'guards',
      '[middleware.auth(), ...administration]',
      'staffOnly()',
    ]) {
      const [finding, ...rest] = required([
        inGroup(
          use,
          'router',
          "  .get('/', [controllers.administration.notices.paginate.Paginate])",
          "  .as('administration.notices.paginate')",
        ),
      ])

      assert.lengthOf(rest, 0, use)
      assert.include(finding?.message ?? '', 'variable', use)
    }
  })

  test('a variable beside a literal can() passes, and so does a limiter', ({
    assert,
  }) => {
    const file = inGroup(
      '[middleware.auth(), middleware.can(PERMISSION.NOTICES_MANAGE), ...extra]',
      'router',
      "  .post('/', [controllers.administration.notices.create.Create])",
      "  .as('administration.notices.create')",
      '  .use([uploadThrottle, middleware.idempotency({ required: true })])',
    )

    assert.deepEqual(required([file]), [])
  })

  test('a limiter alone is not a variable guard: the public route stays out of the rule', ({
    assert,
  }) => {
    const file = routes(
      'router',
      "  .post('refresh', [controllers.authentication.sessions.refresh.Refresh])",
      "  .as('authentication.sessions.refresh')",
      '  .use([middleware.public(), refreshThrottle])',
      'router',
      "  .post('contact', [controllers.Contact])",
      "  .as('contact')",
      '  .use(contactThrottle)',
    )

    assert.deepEqual(required([file]), [])
  })

  test('a variable on a public route is not accused: the door is written', ({
    assert,
  }) => {
    const file = routes(
      'router',
      "  .get('feed', [controllers.Feed])",
      "  .as('feed')",
      '  .use([middleware.public(), ...cache])',
    )

    assert.deepEqual(required([file]), [])
  })
})

test.group('pattern:check > permission-catalog-labels', () => {
  const KIT = 'shared/src/enums/permission.ts'
  const PROJECT = 'shared/src/enums/permission.project.ts'
  const kit: SourceFile = {
    path: KIT,
    text: [
      '/** `KIT_PERMISSION = { ... }` in prose is not the catalog. */',
      'export const KIT_PERMISSION = {',
      "  USERS_MANAGE: 'USERS_MANAGE',",
      "  GROUPS_MANAGE: 'GROUPS_MANAGE',",
      '} as const',
      '',
    ].join('\n'),
  }
  const project: SourceFile = {
    path: PROJECT,
    text: [
      'export const PROJECT_PERMISSION = {',
      "  NOTICES_MANAGE: 'NOTICES_MANAGE',",
      '} as const',
      '',
    ].join('\n'),
  }
  const messages = (
    locale: string,
    keys: ReadonlyArray<string>,
  ): SourceFile => ({
    path: `frontend/messages/${locale}.json`,
    text: JSON.stringify(
      Object.fromEntries(keys.map((key) => [key, 'x'])),
      null,
      2,
    ),
  })
  const ALL = [
    'kit_permission_users_manage',
    'kit_permission_groups_manage',
    'permission_notices_manage',
  ]
  // The groups screen reads the labels; without it (block `groups` off) none is checked (#1295).
  const screen: SourceFile = {
    path: 'frontend/src/lib/permission-labels.ts',
    text: '',
  }
  const labels = (files: ReadonlyArray<SourceFile>) =>
    run([screen, ...files]).filter(
      (finding) => finding.rule === 'permission-catalog-labels',
    )

  test('every slug with its label in every language passes', ({ assert }) => {
    const files = [
      kit,
      project,
      messages('pt-BR', ALL),
      messages('es', ALL),
      messages('en', ALL),
    ]

    assert.deepEqual(labels(files), [])
  })

  test('a kit slug with no label in one language fails on that file, naming the key', ({
    assert,
  }) => {
    const files = [
      kit,
      project,
      messages('pt-BR', ALL),
      messages(
        'es',
        ALL.filter((key) => key !== 'kit_permission_groups_manage'),
      ),
    ]
    const [finding, ...rest] = labels(files)

    assert.lengthOf(rest, 0)
    assert.equal(finding?.file, 'frontend/messages/es.json')
    assert.equal(finding?.section, 'backend.md §4.14')
    assert.include(finding?.message ?? '', 'kit_permission_groups_manage')
    assert.notInclude(finding?.message ?? '', 'kit_permission_users_manage')
  })

  test('a slug of the project asks for `permission_<slug>`, not for the kit key', ({
    assert,
  }) => {
    const files = [
      kit,
      project,
      messages('pt-BR', [
        'kit_permission_users_manage',
        'kit_permission_groups_manage',
        'kit_permission_notices_manage',
      ]),
    ]

    assert.include(labels(files)[0]?.message ?? '', 'permission_notices_manage')
  })

  test('the kit message files and other JSON are not a language of the project', ({
    assert,
  }) => {
    const files = [
      kit,
      messages('pt-BR', ALL.slice(0, 2)),
      { path: 'frontend/messages/kit/pt-BR.json', text: '{}' },
      { path: 'frontend/package.json', text: '{}' },
    ]

    assert.deepEqual(labels(files), [])
  })

  test('a project with no frontend has no label to check', ({ assert }) => {
    assert.deepEqual(labels([kit, project]), [])
  })

  test('without the groups screen (block `groups` off) no label is checked', ({
    assert,
  }) => {
    const files = [kit, project, messages('pt-BR', []), messages('en', [])]

    assert.deepEqual(
      run(files).filter(
        (finding) => finding.rule === 'permission-catalog-labels',
      ),
      [],
    )
    assert.lengthOf(labels(files), 2)
  })

  test('a message file that is not JSON fails instead of passing empty', ({
    assert,
  }) => {
    const files = [kit, { path: 'frontend/messages/en.json', text: '{' }]

    assert.include(
      labels(files)[0]?.message ?? '',
      'kit_permission_users_manage',
    )
  })

  test('slugs(): the keys of the two catalogs, comments out', ({ assert }) => {
    assert.deepEqual(PermissionRules.slugs([kit, project]), [
      { slug: 'USERS_MANAGE', key: 'kit_permission_users_manage' },
      { slug: 'GROUPS_MANAGE', key: 'kit_permission_groups_manage' },
      { slug: 'NOTICES_MANAGE', key: 'permission_notices_manage' },
    ])
  })
})
