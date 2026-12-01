# Setting up the Vitaliq watch app

Step-by-step setup for the Xiaomi Vela quick app in this repo, from a clean
machine to the six faces running on an emulator and on a real watch.

Written for Windows, since that is where the toolkit's emulator is most
commonly used; macOS and Linux differ only in the paths noted per step.

---

## Step 0 — Check what the app can run on

Before installing anything, make sure you have a target that can actually run it.

| Target | Works? |
| --- | --- |
| Vela emulator (any desktop OS) | Yes — easiest path, start here |
| Watch S1 Pro, S3, S4, S5, Redmi Watch 5 / 6 | Yes |
| Band 8 Pro, Band 9, 9 Pro, Band 10, Redmi Watch 4 | No — no third-party quick apps |
| iPhone-paired watch | No — an iPhone cannot install an `.rpk` |

Some global firmware never exposes third-party apps at all. If you only want to
see the screens, use the emulator and skip Step 6 entirely.

---

## Step 1 — Install Node.js

The project declares `"node": ">=8.10"`, but it is developed on Node 26 and that
is what to use.

```
node -v
npm -v
```

Expect something like `v26.13.1` and `11.20.0`. If `node` is not found, install
the current LTS or later from [nodejs.org](https://nodejs.org) and reopen your
terminal.

---

## Step 2 — Get the repo and install dependencies

```
git clone <repo-url>
cd xiaomi-watch-app
npm install
```

`npm install` pulls in `aiot-toolkit` and `@aiot-toolkit/jsc` as dev
dependencies, so every `npx aiot …` command below works without a global
install. A global copy (`npm i -g aiot-toolkit`) is only needed if you want to
type a bare `aiot`.

**Watch the install output for this line:**

```
[patch-aiot-emulator] quoted emulator binary path
```

That is `scripts/patch-aiot-emulator.js` running on `postinstall`. It fixes a
bug in `@aiot-toolkit/emulator` where an SDK path containing a space (the
default `%USERPROFILE%\.vela` on any Windows account whose user name has a
space) gets split apart before spawning, and cmd.exe reports:

```
'C:\Users\Firstname' is not recognized as an internal or external command
```

The patch is idempotent and re-runs on every install, so a fresh `npm install`
never reintroduces it. If you see `[patch-aiot-emulator] start command not
found`, the upstream package changed — check whether the bug is still there
before trusting the emulator.

Verify the toolkit is reachable:

```
npx aiot --help
```

---

## Step 3 — Build once, before touching any device

This proves the project compiles independently of emulator or watch setup.

```
npm run build
```

Output:

- `build/` — compiled JS and assets (gitignored)
- `dist/com.fajimobile.vitaliqapp.debug.1.0.0.rpk` — the installable package
  (gitignored), signed with the toolkit's bundled **debug** key

If the build fails here, fix it before going further — nothing downstream will
work.

---

## Step 4 — Run on the Vela emulator

### 4a. Create the virtual device (first time only)

```
npx aiot createVVD
```

The Vela simulator downloads on first use, so this takes a while and needs
network. It lands under `%USERPROFILE%\.vela` on Windows (`~/.vela` elsewhere).

### 4b. Start the app

```
npm run start
```

This builds, boots the emulator, installs the `.rpk` and runs it. It stays
attached and rebuilds on save, so edits to `src/pages/index/index.ux` reload
without restarting.

### 4c. Check the six faces

Swipe through the pages in order — Readiness, Sleep, Heart, Body, Activity, and
the multi-metric Pattern alert. They are defined in
`src/pages/index/index.ux`, in the same order as the phone app's watch preview.

Every face should show a **DEMO DATA** label. That is correct on the emulator,
and it is worth understanding why before you treat it as a bug.

The faces no longer read `src/common/data.js` directly. `src/common/store.js`
asks each transport in `src/common/transport.js` in order — the phone over
`system.interconnect` first, the sample set last — and the first one that
answers wins. On the emulator there is no paired phone, so interconnect fails
and the store falls through to the sample readings, which are kept in step with
the phone app's `src/data/sample.ts`.

Two consequences for a first run:

- **The first paint can take up to ~2.5s.** That is `PHONE_TIMEOUT_MS` in
  `transport.js` — the store waits for a phone that is not there before giving
  up. It is not a slow build.
- **`measuredAt` stays null and nothing vibrates.** The store never dates
  sample data "now", and never buzzes the wrist for sample readings.

A watch can never be the origin of a heart rate, HRV or sleep figure here: the
Vela JS API has no health module, and `system.sensor` exposes only pressure,
accelerometer and compass. The phone is the only possible source. See the header
comment in `src/common/transport.js`.

---

## Step 5 — Know what the declared features need

`src/manifest.json` declares three features, and two of them need more than a
build to do anything:

| Feature | State on the emulator | State on a real watch |
| --- | --- | --- |
| `system.router` | Works | Works |
| `system.interconnect` | Unavailable — falls back to sample data | Reports code **1001, app not installed** |
| `system.vibrator` | No-op | Works on most models |

### Interconnect is not usable yet, by design

The channel is fully implemented in `src/common/transport.js`. What it is still
missing is **not code**:

1. The quick app's manifest `package` must equal the Android app's package name
   — already true (`com.fajimobile.vitaliqapp`).
2. The quick app must be **signed with the Android app's signing certificate**.
   This build uses the toolkit's bundled debug key, so interconnect reports
   `1001` until that changes.
3. The phone side needs an Expo native module that speaks the other end. It does
   not exist yet.
4. Xiaomi has to authorise the pairing.

So there is no path to live data today on any device. Expect `DEMO DATA`.

### Vibration support is uneven

`src/common/alert.js` builds its two-pulse pattern out of repeated `vibrate()`
calls rather than `start()`, because `start()`/`stop()`/`getSystemDefaultMode()`
are officially listed for **Watch S5 only** while `vibrate()` is supported
broadly. It also honours the watch's own vibration setting: if the wearer turned
vibration off, `buzzPattern()` returns false and stays silent.

---

## Step 6 — Run on a real watch (optional)

Only the devices in Step 0 will work. A Band will not.

### 6a. Put the watch in developer mode and connect it over USB

### 6b. Confirm ADB sees it

```
adb devices
```

The toolkit only sees what ADB sees, so if this list is empty, stop and fix the
connection first (cable, USB debugging prompt on the watch, drivers).

### 6c. Confirm the toolkit sees it

```
npx aiot getConnectedDevices
```

### 6d. Install the quick-app debugger (one time per device)

```
npx aiot installDbgAndMkp
```

This installs `org.hapjs.debugger` and `org.hapjs.mockup` on the watch.

### 6e. Install the app

Either let `npm run start` install it directly while the device is connected, or
build and push the `.rpk` by hand with the debugger on the watch:

```
npm run build
# then push dist/com.fajimobile.vitaliqapp.debug.1.0.0.rpk via the debugger
```

---

## Step 7 — Day-to-day commands

| Command | What it does |
| --- | --- |
| `npm run start` | Builds and launches on the emulator, watching `src/` for changes |
| `npm run build` | Debug build into `build/`, plus the `.rpk` in `dist/` |
| `npm run release` | Release-mode build of the `.rpk` |
| `npm run lint` | ESLint over `src/` (`.ux` and `.js`), with `--fix` |

Other toolkit commands worth knowing:

| Command | What it does |
| --- | --- |
| `npx aiot getPlatforms` | Lists platform versions available on the connected device |
| `npx aiot initEmulatorEnv` | Resets the emulator environment |
| `npx aiot deleteVVD` | Deletes virtual device(s) |
| `npx aiot resign` | Re-signs `build/` into a `dist/` `.rpk` |

---

## Step 8 — Know the layout constraint before you edit

The watch screen is **480px** tall and the page dots take **44px**, so every
page must fit inside **436px**. Content taller than that is silently clipped.
`designWidth` is 480 in `src/manifest.json`.

---

## Troubleshooting

- **`'C:\Users\Firstname' is not recognized…`** — the emulator patch did not
  apply. Re-run `npm install` and look for
  `[patch-aiot-emulator] quoted emulator binary path`, or run
  `node scripts/patch-aiot-emulator.js` directly.
- **Emulator never appears** — delete and recreate it:
  `npx aiot deleteVVD` then `npx aiot createVVD`. If that fails too,
  `npx aiot initEmulatorEnv` first.
- **Device not found** — check `adb devices` before anything else; the toolkit
  only sees what ADB sees.
- **Blank or clipped page** — content is over 436px tall. See Step 8.
- **Stale build after switching branches** — remove `build/` and `dist/`, then
  rebuild.
- **Always says DEMO DATA, even on a real watch** — expected. Interconnect
  needs the app signed with the Android app's certificate and a phone-side
  module that does not exist yet. See Step 5.
- **No buzz on the wrist for a pattern alert** — the store only buzzes for a
  *live* pattern it has not already buzzed about, so sample data never
  vibrates. On a real watch, also check the watch's own vibration setting
  (`getSystemDefaultMode()` returning 0 means the wearer turned it off).
- **App installs but will not launch on the watch** — confirm the firmware
  exposes third-party quick apps at all, and that
  `minPlatformVersion` (1200 in `src/manifest.json`) is met; check with
  `npx aiot getPlatforms`.

---

## A note on signing and the phone app

The package name matches the phone app (`com.fajimobile.vitaliqapp`) so the
`system.interconnect` watch-to-phone route stays open if that decision is ever
revisited. Interconnect needs a shared package name **and** signing certificate,
plus Xiaomi's authorisation, plus an Expo native module on the phone that does
not exist yet. The `.rpk` here is still signed with the toolkit's bundled debug
key, which would have to change first. Step 5 has the full list.

This build is a demonstration of the pattern alert on a wrist, not a shipped
feature — see the README's scope section for why it is not on the roadmap.
