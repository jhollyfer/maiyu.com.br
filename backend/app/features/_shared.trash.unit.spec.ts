import i18nManager from '@adonisjs/i18n/services/main'
import { test } from '@japa/runner'
import { DateTime } from 'luxon'

import {
  BASE_LOCALE,
  TRASHED_MODE,
  left,
  right,
  type Either,
  type TrashedMode,
} from '@maiyu/shared'

import { Trash } from '#domain/shared/trash.value-object'
import HTTPException from '#exceptions/http.exception'
import {
  TRASH_ACTION,
  TrashUseCaseBase,
  type TrashAction,
  type TrashStore,
} from '#features/_shared.trash.base'
import { ClockFake } from '#services/clock/clock.fake'
import { insideHttpContext } from '#tests/http-context-fixtures'

const i18n = i18nManager.locale(BASE_LOCALE)
const NOW = DateTime.fromISO('2026-03-01T10:00:00.000Z', { zone: 'utc' })
const ID = '00000000-0000-4000-8000-000000000001'

/** A resource with a trash, as a project writes one: the `Trash` in its props, facts renamed. */
class Note {
  private constructor(
    readonly id: string,
    private trash: Trash,
  ) {}

  static restore(id: string, deletedAt: Date | null): Note {
    return new Note(id, Trash.restore(deletedAt))
  }

  get deletedAt(): Date | null {
    return this.trash.deletedAt
  }

  archive(at: Date): Either<{ readonly code: 'NOTE_ALREADY_ARCHIVED' }, Note> {
    const moved = this.trash.archive(at)
    if (moved.isLeft()) return left({ code: 'NOTE_ALREADY_ARCHIVED' })
    this.trash = moved.value

    return right(this)
  }

  unarchive(): Either<{ readonly code: 'NOTE_NOT_ARCHIVED' }, Note> {
    const moved = this.trash.unarchive()
    if (moved.isLeft()) return left({ code: 'NOTE_NOT_ARCHIVED' })
    this.trash = moved.value

    return right(this)
  }

  deletable(): Either<{ readonly code: 'NOTE_NOT_ARCHIVED' }, Note> {
    if (this.trash.deletable().isLeft())
      return left({ code: 'NOTE_NOT_ARCHIVED' })

    return right(this)
  }
}

/** The rows, by id, with the trash slice the lookup asks for. */
class NoteStore implements TrashStore<Note> {
  readonly rows = new Map<string, Date | null>()
  /** What the next write answers: a fact, a throw, a row that left meanwhile, or the write. */
  next: 'write' | 'fact' | 'throw' | 'gone' = 'write'

  findWritable(id: string, trashed: TrashedMode): Promise<Note | null> {
    if (!this.rows.has(id)) return Promise.resolve(null)
    const deletedAt = this.rows.get(id) ?? null
    if (trashed !== TRASHED_MODE.WITH && deletedAt !== null)
      return Promise.resolve(null)

    return Promise.resolve(Note.restore(id, deletedAt))
  }

  save(note: Note): Promise<Either<{ readonly code: 'NOTE_TAKEN' }, void>> {
    if (this.next === 'throw') return Promise.reject(new Error('db down'))
    if (this.next === 'fact')
      return Promise.resolve(left({ code: 'NOTE_TAKEN' }))
    this.rows.set(note.id, note.deletedAt)

    return Promise.resolve(right(undefined))
  }

  delete(note: Note): Promise<boolean> {
    if (this.next === 'throw') return Promise.reject(new Error('db down'))
    if (this.next === 'gone') return Promise.resolve(false)

    return Promise.resolve(this.rows.delete(note.id))
  }
}

/** One subclass for the three actions: the spec only varies the `action`. */
class NoteTrash extends TrashUseCaseBase<Note, string | null> {
  protected readonly logTag = '[notes > trash][error]'

  constructor(
    protected readonly action: TrashAction,
    protected readonly repository: NoteStore,
    protected readonly clock: ClockFake,
  ) {
    super()
  }

  protected notFound(): HTTPException {
    return HTTPException.NotFound(i18n.t('errors.not_found'), 'NOTE_NOT_FOUND')
  }

  protected conflict(): HTTPException {
    return HTTPException.Conflict(i18n.t('errors.internal'), 'NOTE_CONFLICT')
  }

  protected failure(): HTTPException {
    return HTTPException.InternalServerError(
      i18n.t('errors.internal'),
      'NOTE_TRASH_ERROR',
    )
  }

  protected output(note: Note): string | null {
    if (this.action === TRASH_ACTION.DELETE) return null

    return note.id
  }
}

function setup(action: TrashAction, deletedAt: Date | null) {
  const store = new NoteStore()
  store.rows.set(ID, deletedAt)

  return { store, useCase: new NoteTrash(action, store, new ClockFake(NOW)) }
}

const ARCHIVED_AT = new Date('2026-02-01T00:00:00.000Z')

test.group('features > trash base (unit)', (group) => {
  insideHttpContext(group)

  test('archive writes the clock instant and answers the record', async ({
    assert,
  }) => {
    const { store, useCase } = setup(TRASH_ACTION.ARCHIVE, null)

    const result = await useCase.execute({ id: ID })

    assert.equal(result.value, ID)
    assert.equal(store.rows.get(ID)?.getTime(), NOW.toMillis())
  })

  test('unarchive clears the instant, found on the trash side', async ({
    assert,
  }) => {
    const { store, useCase } = setup(TRASH_ACTION.UNARCHIVE, ARCHIVED_AT)

    const result = await useCase.execute({ id: ID })

    assert.isTrue(result.isRight())
    assert.isNull(store.rows.get(ID))
  })

  test('delete removes only an archived record and answers null', async ({
    assert,
  }) => {
    const { store, useCase } = setup(TRASH_ACTION.DELETE, ARCHIVED_AT)

    const result = await useCase.execute({ id: ID })

    assert.isTrue(result.isRight())
    assert.isNull(result.value)
    assert.isFalse(store.rows.has(ID))
  })

  test('a missing record is 404, not 409', async ({ assert }) => {
    const { useCase } = setup(TRASH_ACTION.ARCHIVE, null)

    const result = await useCase.execute({
      id: '00000000-0000-4000-8000-000000000002',
    })

    assert.deepInclude(result.value, { status: 404, code: 'NOTE_NOT_FOUND' })
  })

  test('the refused transition is the 409 and writes nothing', async ({
    assert,
  }) => {
    const archived = setup(TRASH_ACTION.ARCHIVE, ARCHIVED_AT)
    const live = setup(TRASH_ACTION.UNARCHIVE, null)
    const kept = setup(TRASH_ACTION.DELETE, null)

    for (const { useCase } of [archived, live, kept]) {
      assert.deepInclude((await useCase.execute({ id: ID })).value, {
        status: 409,
        code: 'NOTE_CONFLICT',
      })
    }
    assert.equal(archived.store.rows.get(ID)?.getTime(), ARCHIVED_AT.getTime())
    assert.isNull(live.store.rows.get(ID))
    assert.isTrue(kept.store.rows.has(ID))
  })

  test('a left from save is 500, never success: nothing was stored', async ({
    assert,
  }) => {
    const { store, useCase } = setup(TRASH_ACTION.ARCHIVE, null)
    store.next = 'fact'

    const result = await useCase.execute({ id: ID })

    assert.isTrue(result.isLeft())
    assert.deepInclude(result.value, { status: 500, code: 'NOTE_TRASH_ERROR' })
    assert.isNull(store.rows.get(ID))
  })

  test('a subclass that knows the fact of save answers it instead of the 500', async ({
    assert,
  }) => {
    /** A resource with a natural key unique among the live ones: the unarchive may find it taken. */
    class KeyedNoteTrash extends NoteTrash {
      protected override refused(fact: unknown): HTTPException {
        return HTTPException.Conflict(
          i18n.t('errors.internal'),
          `KEYED_${JSON.stringify(fact)}`,
        )
      }
    }
    const store = new NoteStore()
    store.rows.set(ID, ARCHIVED_AT)
    store.next = 'fact'
    const useCase = new KeyedNoteTrash(
      TRASH_ACTION.UNARCHIVE,
      store,
      new ClockFake(NOW),
    )

    const result = await useCase.execute({ id: ID })

    assert.deepInclude(result.value, {
      status: 409,
      code: 'KEYED_{"code":"NOTE_TAKEN"}',
    })
    assert.equal(store.rows.get(ID)?.getTime(), ARCHIVED_AT.getTime())
  })

  test('a delete that removed no row is 404, never success', async ({
    assert,
  }) => {
    const { store, useCase } = setup(TRASH_ACTION.DELETE, ARCHIVED_AT)
    store.next = 'gone'

    const result = await useCase.execute({ id: ID })

    assert.deepInclude(result.value, { status: 404, code: 'NOTE_NOT_FOUND' })
  })

  test('a thrown write is 500, for save and for delete', async ({ assert }) => {
    const archive = setup(TRASH_ACTION.ARCHIVE, null)
    const remove = setup(TRASH_ACTION.DELETE, ARCHIVED_AT)
    archive.store.next = 'throw'
    remove.store.next = 'throw'

    for (const { useCase } of [archive, remove]) {
      assert.deepInclude((await useCase.execute({ id: ID })).value, {
        status: 500,
        code: 'NOTE_TRASH_ERROR',
      })
    }
    assert.isTrue(remove.store.rows.has(ID))
  })
})
