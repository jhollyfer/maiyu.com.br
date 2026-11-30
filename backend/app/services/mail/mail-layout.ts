import type { I18n } from '@adonisjs/i18n'

import { MAIL_PROJECT, type MailProject } from '#config/mail.project'
import type { MailMessage } from '#services/mail/mail.contract'

/** A call to action: the label is ours (a message key), the URL is built by the caller. */
export type MailLink = {
  readonly label: string
  readonly url: string
}

/**
 * What one e-mail says, as plain strings: every value is escaped here, so a caller never writes
 * HTML. `code` is the token or one-time code the reader copies; `link` becomes a button only for an
 * `http:` or `https:` URL.
 */
export type MailContent = {
  readonly subject: string
  readonly paragraphs: ReadonlyArray<string>
  readonly code?: string
  readonly link?: MailLink
}

export type RenderedMail = Required<Omit<MailMessage, 'to'>>

const NEUTRAL_ACCENT = '#111827'
const NEUTRAL_ACCENT_TEXT = '#ffffff'
const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i
const SAFE_PROTOCOLS = new Set(['http:', 'https:'])
const HTML_ENTITIES = new Map([
  ['&', '&amp;'],
  ['<', '&lt;'],
  ['>', '&gt;'],
  ['"', '&quot;'],
  ["'", '&#39;'],
])

/**
 * The single HTML shell of every e-mail of the mail block (DECISIONS.md #947), with its plain text
 * alternative. The page documents both inline bodies, `html` and `text` ("Email contents",
 * _doc-lib/adonisjs.md#guides/digging-deeper/mail,
 * https://docs.adonisjs.com/guides/digging-deeper/mail); the kit has no Edge view, so the shell is
 * code and the escape is ours: every interpolated value passes `escape`, the text in an element and
 * the value in an attribute alike.
 *
 * The link refuses any scheme but `http:`/`https:`: a `javascript:` or `data:` URL in an `href`
 * runs in the clients that follow it, in an e-mail the platform signs (lowcodejs kept the same
 * guard in `mail-template-escape`). It also refuses userinfo, which hides the real host behind a
 * trusted-looking prefix. A refused link leaves only its label, as text.
 *
 * The brand comes from `config/mail.project.ts`, the project's file; the constructor takes it so the
 * unit test covers another brand with `container.make(MailLayout, [brand])`.
 */
export default class MailLayout {
  constructor(private readonly project: MailProject = MAIL_PROJECT) {}

  render(content: MailContent, i18n: I18n): RenderedMail {
    return {
      subject: content.subject,
      html: this.html(content, i18n),
      text: this.text(content, i18n),
    }
  }

  private html(content: MailContent, i18n: I18n): string {
    const accent = this.color(this.project.accentColor, NEUTRAL_ACCENT)
    const accentText = this.color(
      this.project.accentTextColor,
      NEUTRAL_ACCENT_TEXT,
    )
    const body = content.paragraphs.map(
      (paragraph) =>
        `<p style="margin:0 0 16px;color:#1f2937;font-size:16px;line-height:1.6">${this.escape(paragraph)}</p>`,
    )
    if (content.code !== undefined) {
      body.push(
        `<p style="margin:0 0 16px"><code style="display:inline-block;padding:12px 16px;background:#f3f4f6;border-radius:6px;font-size:18px;letter-spacing:1px;word-break:break-all">${this.escape(content.code)}</code></p>`,
      )
    }
    if (content.link) body.push(this.linkHtml(content.link, accent, accentText))

    const footer = this.footer(i18n).map(
      (line) =>
        `<p style="margin:0 0 4px;color:#6b7280;font-size:12px;text-align:center">${this.escape(line)}</p>`,
    )

    return [
      '<!DOCTYPE html>',
      `<html lang="${this.escape(i18n.locale)}">`,
      '<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">',
      `<title>${this.escape(content.subject)}</title></head>`,
      '<body style="margin:0;padding:0;background:#f9fafb;font-family:Arial,Helvetica,sans-serif">',
      '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f9fafb"><tr><td align="center" style="padding:32px 16px">',
      '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border-radius:8px">',
      `<tr><td style="background:${this.escape(accent)};padding:24px 32px;border-radius:8px 8px 0 0"><h1 style="margin:0;color:${this.escape(accentText)};font-size:20px;font-weight:600">${this.escape(content.subject)}</h1></td></tr>`,
      `<tr><td style="padding:32px">${body.join('')}</td></tr>`,
      `<tr><td style="padding:16px 32px;border-top:1px solid #e5e7eb">${footer.join('')}</td></tr>`,
      '</table></td></tr></table></body></html>',
    ].join('\n')
  }

  private text(content: MailContent, i18n: I18n): string {
    const lines = [content.subject, '', ...content.paragraphs]
    if (content.code !== undefined) lines.push('', content.code)
    if (content.link) {
      lines.push('', content.link.label)
      const url = this.safeUrl(content.link.url)
      if (url) lines.push(url)
    }
    lines.push('', '--', ...this.footer(i18n))

    return lines.join('\n')
  }

  private linkHtml(link: MailLink, accent: string, accentText: string): string {
    const url = this.safeUrl(link.url)
    if (!url) {
      return `<p style="margin:0 0 16px;color:#1f2937">${this.escape(link.label)}</p>`
    }

    return `<p style="margin:0 0 16px"><a href="${this.escape(url)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;background:${this.escape(accent)};color:${this.escape(accentText)};border-radius:6px;text-decoration:none;font-weight:600">${this.escape(link.label)}</a></p>`
  }

  private footer(i18n: I18n): string[] {
    const lines = [i18n.t('email.layout_automatic')]
    const brand = this.project.brandName.trim()
    if (brand) lines.push(`© ${brand}`)

    return lines
  }

  /**
   * The normalized URL when it is absolute, with an allowed scheme and no userinfo; `null`
   * otherwise. `URL` trims and lowercases ` JaVaScRiPt:` before the check, and its `href` is what
   * goes out, not the raw text.
   */
  private safeUrl(url: string): string | null {
    const parsed = URL.parse(url)
    if (!parsed || !SAFE_PROTOCOLS.has(parsed.protocol)) return null
    // `https://app.example.com@evil.example` opens evil.example.
    if (parsed.username || parsed.password) return null

    return parsed.href
  }

  private color(value: string, fallback: string): string {
    if (HEX_COLOR.test(value)) return value

    return fallback
  }

  private escape(value: string): string {
    return value.replace(/[&<>"']/g, (char) => HTML_ENTITIES.get(char) ?? char)
  }
}
