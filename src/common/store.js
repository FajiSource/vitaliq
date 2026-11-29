/**
 * The watch's reading store.
 *
 * It picks the best available transport, holds the last successful result, and
 * exposes the shape the faces already expect, so pages/index/index.ux changes
 * by one import rather than being rewritten.
 *
 * Two rules it will not bend:
 *
 *  1. It never invents a value. If no transport answers, the faces show the
 *     sample set AND `isLive` is false, so the screen can say so. A watch face
 *     that cannot tell you it is showing a demo is worse than a blank one.
 *  2. It never dates sample data "now". `measuredAt` stays null unless a real
 *     transport supplied a timestamp (the phone app's FR-23: never present
 *     stale readings as current).
 */

import { TRANSPORTS, SOURCE, sampleTransport } from './transport.js'
import { buzzPattern } from './alert.js'

/** Readings older than this are stale: shown, but labelled. */
const STALE_AFTER_MS = 30 * 60 * 1000

var state = {
  source: SOURCE.SAMPLE,
  isLive: false,
  measuredAt: null,
  readings: null,
  error: null
}

var listeners = []

/** Title of the last pattern buzzed about, so the same one does not re-buzz. */
var lastBuzzed = null

function emit() {
  for (var i = 0; i < listeners.length; i += 1) {
    try {
      listeners[i](state)
    } catch (e) {
      console.log('[store] listener failed: ' + e.message)
    }
  }
}

/** Subscribe to changes. Returns an unsubscribe function. */
export function subscribe(fn) {
  listeners.push(fn)
  return function () {
    listeners = listeners.filter(function (l) {
      return l !== fn
    })
  }
}

export function getState() {
  return state
}

/** True when the newest reading is old enough that the face should say so. */
export function isStale() {
  if (!state.measuredAt) return true
  return Date.now() - state.measuredAt > STALE_AFTER_MS
}

/**
 * Try each transport in order. The first that is available and answers wins.
 * Sample is the last entry in TRANSPORTS, so this always resolves.
 */
export function refresh() {
  var queue = TRANSPORTS.filter(function (t) {
    return t.isAvailable()
  })
  // isAvailable() is a capability check, not a guarantee, so sample stays as a
  // final fallback even if a real transport claimed to be there and then failed.
  if (queue.indexOf(sampleTransport) === -1) queue.push(sampleTransport)

  var lastError = null

  function attempt(i) {
    if (i >= queue.length) {
      state = {
        source: SOURCE.SAMPLE,
        isLive: false,
        measuredAt: null,
        readings: state.readings,
        error: lastError ? lastError.message : 'no transport answered'
      }
      emit()
      return Promise.resolve(state)
    }

    var transport = queue[i]
    return transport.read().then(
      function (result) {
        state = {
          source: result.source,
          isLive: result.source !== SOURCE.SAMPLE,
          measuredAt: result.measuredAt,
          readings: result.readings,
          error: null
        }
        // Buzz only for a real pattern from the phone. Sample data must never
        // vibrate the wrist: a demo that feels like an alert is a lie.
        var pattern = result.readings && result.readings.pattern
        if (state.isLive && pattern && pattern.title && pattern.title !== lastBuzzed) {
          lastBuzzed = pattern.title
          buzzPattern()
        }
        emit()
        return state
      },
      function (err) {
        lastError = err
        console.log('[store] ' + transport.id + ' failed: ' + err.message)
        return attempt(i + 1)
      }
    )
  }

  return attempt(0)
}

/** The label a face shows so the wearer always knows what they are looking at. */
export function sourceLabel() {
  if (!state.isLive) return 'DEMO DATA'
  if (isStale()) return 'LAST SYNCED EARLIER'
  return 'LIVE'
}
