# vitaliq

Vitaliq on the wrist: a Xiaomi Vela quick app with six faces — Readiness, Sleep,
Heart, Body, Activity and the multi-metric Pattern alert. The readings are sample
data in `src/common/data.js`, kept in step with the phone app's
`src/data/sample.ts`.

## Scope: this is a demonstration, not a shipped feature

Vitaliq ships as a phone app on iOS and Android, reading whatever watch a student
already owns through HealthKit or Health Connect. This build exists to show the
pattern alert on a wrist. It is deliberately not on the roadmap, because it cannot
work for every student:

- **An iPhone cannot install an `.rpk`.** There is no sideload or store path, so
  the wrist experience would be Android-only.
- **`system.interconnect`, the watch-to-phone channel, pairs with an _Android_
  app.** It needs a shared package name and signing certificate, and Xiaomi has to
  authorise the pairing.
- **Device support is narrow.** `system.fetch` works on Watch S1 Pro, S3, S4, S5
  and Redmi Watch 5 and 6, but not on Band 8 Pro, Band 9, 9 Pro, Band 10 or Redmi
  Watch 4. Some global firmware never exposes third-party apps at all.

The package name matches the phone app (`com.fajimobile.vitaliqapp`) so the
interconnect route stays open if that decision is ever revisited. The `.rpk` is
still signed with the toolkit's bundled debug key, which would have to change
first.

## Layout

Six swipe pages in `src/pages/index/index.ux`, in the same order as the phone
app's watch preview. The screen is 480px tall and the page dots take 44px, so
every page has to fit inside 436px.

## Run

For a full walkthrough from a clean machine, see [SETUP.md](SETUP.md).

### Prerequisites

- **Node.js** 8.10+ (`engines`); developed on Node 26.
- **aiot-toolkit** — installed locally as a dev dependency, so `npx aiot …` works
  without a global install. A global copy (`npm i -g aiot-toolkit`) is only needed
  if you want the bare `aiot` command.
- For the emulator: Xiaomi's Vela simulator, created by the toolkit itself
  (`npx aiot createVVD`). It downloads on first use.
- For a real watch: the device in developer mode and connected over USB/ADB, plus
  the quick-app debugger installed on it (`npx aiot installDbgAndMkp`).

### Install

```
npm install
```

### Scripts

| Command | What it does |
| --- | --- |
| `npm run start` | Builds and launches on the Vela emulator, watching `src/` for changes |
| `npm run build` | Debug build into `build/`, plus the `.rpk` in `dist/` |
| `npm run release` | Release-mode build of the `.rpk` |
| `npm run lint` | ESLint over `src/` (`.ux` and `.js`), with `--fix` |

### On the emulator

```
npx aiot createVVD     # first time only — creates the Vela virtual device
npm run start          # builds, boots the emulator, installs and runs
```

`start` stays attached and rebuilds on save, so edits to
`src/pages/index/index.ux` reload without restarting.

### On a real watch

Only the devices listed above support third-party quick apps; a Band will not work.

```
npx aiot getConnectedDevices   # confirm the watch is visible
npx aiot installDbgAndMkp      # one-time: install the quick-app debugger
npm run build                  # produces dist/com.fajimobile.vitaliqapp.debug.1.0.0.rpk
```

Then push the `.rpk` with the debugger on the watch, or let `npm run start` install
it directly while the device is connected.

### Output

- `build/` — compiled JS and assets (gitignored)
- `dist/com.fajimobile.vitaliqapp.debug.<version>.rpk` — the installable package
  (gitignored), signed with the toolkit's bundled **debug** key

### Troubleshooting

- **Emulator never appears** — delete and recreate it: `npx aiot deleteVVD` then
  `npx aiot createVVD`.
- **Device not found** — check `adb devices` first; the toolkit only sees what ADB
  sees.
- **Blank or clipped page** — the watch screen is 480px and the page dots take
  44px; content over 436px tall gets cut. See [Layout](#layout).
- **Stale build after switching branches** — remove `build/` and `dist/`, then
  rebuild.
