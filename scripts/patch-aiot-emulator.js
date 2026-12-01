/**
 * Quotes the emulator binary path in @aiot-toolkit/emulator's start command.
 *
 * The package builds one command string and then does `cmd.split(' ')` before
 * spawning with `shell: true`, so an SDK path containing spaces (the default
 * `%USERPROFILE%\.vela` on Windows accounts with a space in the user name) is
 * torn apart and cmd.exe reports:
 *   'C:\Users\Firstname' is not recognized as an internal or external command
 *
 * Wrapping the path in quotes survives the split-then-rejoin, because
 * `shell: true` concatenates argv back together verbatim.
 *
 * Idempotent: safe to re-run, and runs on postinstall so a fresh
 * `npm install` does not reintroduce the bug.
 */
const fs = require('fs');
const path = require('path');

const target = path.join(
  __dirname,
  '..',
  'node_modules',
  '@aiot-toolkit',
  'emulator',
  'lib',
  'vvd',
  'index.js'
);

const NEEDLE = 'const cmd = `${emulatorBin} -vela';
const FIXED = 'const cmd = `"${emulatorBin}" -vela';

if (!fs.existsSync(target)) {
  // Emulator package not installed (e.g. CI install with --omit=dev).
  process.exit(0);
}

const source = fs.readFileSync(target, 'utf8');

if (source.includes(FIXED)) {
  console.log('[patch-aiot-emulator] already patched');
  process.exit(0);
}

if (!source.includes(NEEDLE)) {
  console.warn(
    '[patch-aiot-emulator] start command not found - the package changed, ' +
      're-check whether the space-in-path bug is still present'
  );
  process.exit(0);
}

fs.writeFileSync(target, source.replace(NEEDLE, FIXED));
console.log('[patch-aiot-emulator] quoted emulator binary path');
