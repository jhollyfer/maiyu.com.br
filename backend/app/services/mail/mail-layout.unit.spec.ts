import app from '@adonisjs/core/services/app'
import i18nManager from '@adonisjs/i18n/services/main'
import { test } from '@japa/runner'

import type { MailProject } from '#config/mail.project'
import MailLayout, { type MailContent } from '#services/mail/mail-layout'

const ATTACK = `<script>alert("x")</script> & 'quoted' "double"`

async function render(
  content: MailContent,
  locale = 'pt-BR',
  brand?: MailProject,
) {
  let layout = await app.container.make(MailLayout)
  if (brand) layout = await app.container.make(MailLayout, [brand])

  return layout.render(content, i18nManager.locale(locale))
}

test.group('services > mail > layout > escape (unit)', () => {
  test('a paragraph with script, quotes and ampersand is escaped in the HTML', async ({
    assert,
  }) => {
    const { html } = await render({ subject: 'S', paragraphs: [ATTACK] })

    assert.notInclude(html, '<script>')
    assert.include(
      html,
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;quoted&#39; &quot;double&quot;',
    )
  })

  test('the subject, the code and the link label are escaped too', async ({
    assert,
  }) => {
    const { html } = await render({
      subject: '<b>S</b>',
      paragraphs: [],
      code: '<i>c</i>',
      link: { label: '<u>go</u>', url: 'https://app.example.com/a?x=1&y="2"' },
    })

    assert.notInclude(html, '<b>S</b>')
    assert.notInclude(html, '<i>c</i>')
    assert.notInclude(html, '<u>go</u>')
    assert.include(html, '<title>&lt;b&gt;S&lt;/b&gt;</title>')
    assert.include(html, 'href="https://app.example.com/a?x=1&amp;y=%222%22"')
  })

  for (const url of [
    'javascript:alert(1)',
    ' JaVaScRiPt:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    '/relative/path',
    'https://admin:secret@app.example.com/x',
    'https://app.example.com@evil.example/x',
  ]) {
    test(`a link to "${url}" is refused: no href, only the label as text`, async ({
      assert,
    }) => {
      const { html, text } = await render({
        subject: 'S',
        paragraphs: [],
        link: { label: 'Open', url },
      })

      assert.notInclude(html, '<a ')
      assert.notInclude(html.toLowerCase(), 'javascript:')
      assert.notInclude(html, 'data:text')
      assert.include(html, 'Open')
      assert.notInclude(text.toLowerCase(), 'javascript:')
      assert.notInclude(text, 'data:text')
      assert.notInclude(html, 'evil.example')
      assert.notInclude(html, 'secret@')
    })
  }

  test('an http(s) link becomes a button that does not leak the opener', async ({
    assert,
  }) => {
    const { html, text } = await render({
      subject: 'S',
      paragraphs: [],
      link: { label: 'Open', url: 'https://app.example.com/x' },
    })

    assert.include(html, 'href="https://app.example.com/x"')
    assert.include(html, 'rel="noopener noreferrer"')
    assert.include(text, 'https://app.example.com/x')
  })

  test('a brand color that is not hex falls back to the neutral one', async ({
    assert,
  }) => {
    const { html } = await render({ subject: 'S', paragraphs: [] }, 'pt-BR', {
      brandName: '',
      accentColor: 'red;background:url(https://evil.example)',
      accentTextColor: '#fff',
    })

    assert.notInclude(html, 'evil.example')
    assert.include(html, 'background:#111827')
    assert.include(html, 'color:#fff')
  })
})

test.group('services > mail > layout > content (unit)', () => {
  test('the text alternative carries the same content without markup', async ({
    assert,
  }) => {
    const { subject, text } = await render({
      subject: 'Subject',
      paragraphs: ['First <p>', 'Second'],
      code: 'ab12',
    })

    assert.equal(subject, 'Subject')
    assert.include(text, 'First <p>')
    assert.include(text, 'Second')
    assert.include(text, 'ab12')
    assert.notInclude(text, '<table')
  })

  test('the brand name signs the footer and is escaped', async ({ assert }) => {
    const { html, text } = await render(
      { subject: 'S', paragraphs: [] },
      'pt-BR',
      { brandName: 'A&B', accentColor: '#000', accentTextColor: '#fff' },
    )

    assert.include(html, '© A&amp;B')
    assert.include(text, '© A&B')
  })

  test('the skeleton brand signs nothing', async ({ assert }) => {
    const { html } = await render({ subject: 'S', paragraphs: [] })

    assert.notInclude(html, '©')
  })

  for (const [locale, footer] of [
    ['pt-BR', 'Mensagem automática'],
    ['en', 'Automatic message'],
    ['es', 'Mensaje automático'],
  ] as const) {
    test(`the fixed text and the lang attribute follow the locale (${locale})`, async ({
      assert,
    }) => {
      const { html, text } = await render(
        { subject: 'S', paragraphs: [] },
        locale,
      )

      assert.include(html, `<html lang="${locale}">`)
      assert.include(html, footer)
      assert.include(text, footer)
    })
  }
})
