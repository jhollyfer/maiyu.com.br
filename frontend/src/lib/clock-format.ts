const SECONDS_PER_MINUTE = 60
const SECONDS_PER_HOUR = 3600

/** A duration written as a clock, for the `Timer`. */
export class ClockFormat {
  /** `m:ss`, or `h:mm:ss` from one hour up; negative and fractional values are clamped to whole seconds. */
  static duration(total: number): string {
    const whole = Math.max(0, Math.floor(total))
    const hours = Math.floor(whole / SECONDS_PER_HOUR)
    const minutes = Math.floor((whole % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE)
    const ss = String(whole % SECONDS_PER_MINUTE).padStart(2, '0')

    if (hours === 0) return `${minutes}:${ss}`

    return `${hours}:${String(minutes).padStart(2, '0')}:${ss}`
  }
}
