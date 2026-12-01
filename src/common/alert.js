/**
 * The buzz on the wrist for a pattern alert.
 *
 * API per iot.mi.com/vela/quickapp/en/features/system/vibrator.html:
 *   vibrator.vibrate({ mode })   mode is 'long' or 'short'; default 'long'
 *   vibrator.start({ duration, interval, count })   -> task id
 *   vibrator.stop(id)
 *   vibrator.getSystemDefaultMode()                 -> 0 off, 1 standard, 2 enhanced
 *
 * Model support differs and that decides the shape of this file:
 *   vibrate()                     supported broadly, including Redmi Watch 4
 *   start()/stop()/default mode   officially listed for Watch S5 only
 *
 * So the pattern is built from repeated vibrate() calls rather than start(),
 * which would silently do nothing on most models.
 */

/** Gap between pulses. Long enough to read as separate taps, not a rattle. */
const GAP_MS = 220

function vibrator() {
  try {
    // eslint-disable-next-line no-undef
    const mod = require('@system.vibrator')
    return mod && (mod.default || mod)
  } catch (e) {
    return null
  }
}

/**
 * Two short pulses. Used when several readings move together - the one finding
 * the product exists to surface.
 *
 * Deliberately restrained: a reading drifting from a personal baseline is not
 * an emergency, and a long alarm buzz would overstate what Vitaliq knows.
 * Nothing here diagnoses anything, so nothing here should feel like an alarm.
 */
export function buzzPattern() {
  const v = vibrator()
  if (!v || typeof v.vibrate !== 'function') return false

  try {
    // Respect the watch's own setting: 0 means the wearer turned vibration off.
    if (typeof v.getSystemDefaultMode === 'function') {
      const mode = v.getSystemDefaultMode()
      if (mode === 0) return false
    }
  } catch (e) {
    // getSystemDefaultMode is Watch S5 only in the official table. If it is
    // missing we carry on, because vibrate() itself is widely supported.
  }

  try {
    v.vibrate({ mode: 'short' })
    setTimeout(function () {
      try {
        v.vibrate({ mode: 'short' })
      } catch (e) {
        // A failed second pulse is not worth reporting.
      }
    }, GAP_MS)
    return true
  } catch (e) {
    console.log('[alert] vibrate failed: ' + e.message)
    return false
  }
}

/** One short pulse, for a single reading that moved. */
export function buzzOnce() {
  const v = vibrator()
  if (!v || typeof v.vibrate !== 'function') return false
  try {
    v.vibrate({ mode: 'short' })
    return true
  } catch (e) {
    return false
  }
}

/** True when this watch can vibrate at all, for the faces to decide what to say. */
export function canVibrate() {
  const v = vibrator()
  return Boolean(v && typeof v.vibrate === 'function')
}
