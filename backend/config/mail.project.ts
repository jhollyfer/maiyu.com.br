export type MailProject = {
  /**
   * The name the footer signs every e-mail with (`© <name>`). Empty: the footer carries only the
   * automatic-message notice. A brand name does not translate, so it is a value here and not a
   * message key.
   */
  readonly brandName: string
  /** Header band and link button background, as hex (`#1d4ed8`). */
  readonly accentColor: string
  /** Text over the accent, as hex: the subject in the header and the button label. */
  readonly accentTextColor: string
}

/**
 * The brand of the common e-mail layout (`MailLayout`, mail block, DECISIONS.md #947). It is the
 * project's file (KIT.md §3.4): the sync creates this neutral skeleton when it is missing and never
 * overwrites it. Values, not ENV: they are neither secrets nor different between environments. A
 * color that is not hex falls back to the neutral one, so a typo never reaches a `style` attribute.
 *
 * Example: `brandName: 'Curupira'`, `accentColor: '#166534'`, `accentTextColor: '#ffffff'`.
 */
export const MAIL_PROJECT: MailProject = {
  brandName: '',
  accentColor: '#111827',
  accentTextColor: '#ffffff',
}
