/**
 * How the watch gets its readings.
 *
 * Every transport returns the same shape, so the faces in pages/index/index.ux
 * never learn where the numbers came from.
 *
 * TWO PLATFORM FACTS THAT SHAPE THIS FILE
 *
 * 1. A Vela quick app CANNOT read the watch's own vitals. The official JS API
 *    (iot.mi.com/vela/quickapp/en/features/) has no health module, and
 *    `system.sensor` exposes only subscribePressure, subscribeAccelerometer and
 *    subscribeCompass. There is no subscribeHeartRate and no system.health.
 *    So the watch can never be the ORIGIN of a heart rate, HRV or sleep figure.
 *    It can only display what the phone sends it. This is a platform limit, not
 *    missing work, and no amount of code here changes it.
 *
 * 2. The phone is therefore the only possible source. `system.interconnect` is
 *    the documented channel, and it is implemented for real below. What it
 *    still needs is NOT code:
 *      - the quick app's manifest `package` must equal the Android app's
 *        package name (already true: com.fajimobile.vitaliqapp), AND
 *      - the quick app must be signed with the Android app's signing
 *        certificate. This build uses the toolkit's bundled debug key, so
 *        interconnect will report "app not installed" (1001) until that
 *        changes.
 *      - the phone side needs an Expo native module that speaks the other end.
 *
 * Until then `getReadyState` reports disconnected and the store falls through
 * to the sample set, which the faces label as DEMO DATA.
 */

import sample from './data.js'

/** What every transport resolves with. */
export const SOURCE = {
  SAMPLE: 'sample',
  INTERCONNECT: 'interconnect'
}

/** Milliseconds to wait for the phone before giving up and showing the sample. */
const PHONE_TIMEOUT_MS = 2500

/**
 * Static readings, kept in step with the phone app's src/data/sample.ts.
 * Always available, never real.
 */
export const sampleTransport = {
  id: SOURCE.SAMPLE,
  label: 'Sample data',
  isAvailable() {
    return true
  },
  read() {
    return Promise.resolve({
      source: SOURCE.SAMPLE,
      // Deliberately null. Dating sample data "now" is how a demo starts being
      // mistaken for a reading.
      measuredAt: null,
      readings: sample
    })
  }
}

/**
 * Loads a @system.* module, or null when the firmware does not provide it.
 * Quick-app modules are imported by name; a missing one throws on require
 * rather than returning undefined, so this has to be wrapped.
 */
function systemModule(name) {
  try {
    // eslint-disable-next-line no-undef
    const mod = require('@system.' + name)
    return mod && (mod.default || mod)
  } catch (e) {
    return null
  }
}

/**
 * system.interconnect over the existing Bluetooth pairing.
 *
 * API per iot.mi.com/vela/quickapp/en/features/network/interconnect.html:
 *   interconnect.instance()            -> the singleton connection
 *   connect.getReadyState({success})   -> status 1 connected, 2 disconnected
 *   connect.diagnosis({timeout,...})   -> 0 ok, 204 timeout, 1001 app missing
 *   connect.send({data, success, fail})
 *   connect.onmessage = (data) => ...  -> data.data is a String
 */
export const interconnectTransport = {
  id: SOURCE.INTERCONNECT,
  label: 'Phone',

  isAvailable() {
    return Boolean(systemModule('interconnect'))
  },

  read() {
    const interconnect = systemModule('interconnect')
    if (!interconnect) {
      return Promise.reject(new Error('system.interconnect is not available on this watch'))
    }

    return new Promise(function (resolve, reject) {
      var connect
      try {
        connect = interconnect.instance()
      } catch (e) {
        reject(new Error('interconnect.instance() failed: ' + e.message))
        return
      }

      var settled = false
      var timer = setTimeout(function () {
        if (settled) return
        settled = true
        reject(new Error('the phone did not answer within ' + PHONE_TIMEOUT_MS + 'ms'))
      }, PHONE_TIMEOUT_MS)

      function finish(fn, arg) {
        if (settled) return
        settled = true
        clearTimeout(timer)
        fn(arg)
      }

      // The phone answers with the readings as a JSON string.
      connect.onmessage = function (message) {
        var raw = message && message.data
        if (!raw) return
        try {
          var payload = typeof raw === 'string' ? JSON.parse(raw) : raw
          if (!payload || payload.type !== 'readings') return
          finish(resolve, {
            source: SOURCE.INTERCONNECT,
            // The phone stamps the reading; the watch never invents a time.
            measuredAt: typeof payload.measuredAt === 'number' ? payload.measuredAt : null,
            readings: payload.readings
          })
        } catch (e) {
          finish(reject, new Error('the phone sent something unreadable: ' + e.message))
        }
      }

      connect.onerror = function (err) {
        finish(reject, new Error('interconnect error ' + (err && err.code ? err.code : 'unknown')))
      }

      connect.getReadyState({
        success: function (res) {
          if (!res || res.status !== 1) {
            finish(reject, new Error('the phone app is not connected (status ' + (res ? res.status : '?') + ')'))
            return
          }
          connect.send({
            data: { type: 'readings.request', version: 1 },
            fail: function (_data, code) {
              finish(reject, new Error('could not ask the phone for readings (code ' + code + ')'))
            }
          })
        },
        fail: function (_data, code) {
          finish(reject, new Error('getReadyState failed (code ' + code + ')'))
        }
      })
    })
  }
}

/**
 * Transports in preference order. The phone first, sample last so it is only
 * used when nothing real answers.
 *
 * There is no BLE transport here. The phone bridge is the only route the
 * official API documents, and a raw GATT link would still be phone-sourced
 * data - it would add a second unverifiable path to the same place.
 */
export const TRANSPORTS = [interconnectTransport, sampleTransport]
