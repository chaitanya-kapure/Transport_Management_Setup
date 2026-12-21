// Downloads the prebuilt better-sqlite3 binary matching the installed Electron
// ABI (no Visual Studio / node-gyp required), then verifies it loads.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const bsDir = path.join(root, 'node_modules', 'better-sqlite3');
const electronDir = path.join(root, 'node_modules', 'electron');

if (!fs.existsSync(bsDir)) {
  console.error('better-sqlite3 is not installed. Run: npm install');
  process.exit(1);
}
if (!fs.existsSync(electronDir)) {
  console.error('electron is not installed. Run: npm install');
  process.exit(1);
}

const electronVersion = JSON.parse(fs.readFileSync(path.join(electronDir, 'package.json'), 'utf8')).version;
console.log(`Electron ${electronVersion} — downloading matching better-sqlite3 prebuild...`);

const prebuildBin = [
  path.join(root, 'node_modules', 'prebuild-install', 'bin.js'),
  path.join(bsDir, 'node_modules', 'prebuild-install', 'bin.js'),
].find((p) => fs.existsSync(p));

if (!prebuildBin) {
  console.error('prebuild-install not found. Run: npm install');
  process.exit(1);
}

const dl = spawnSync(
  process.execPath,
  [prebuildBin, `--runtime=electron`, `--target=${electronVersion}`, '--arch=x64'],
  { cwd: bsDir, stdio: 'inherit', env: { ...process.env, npm_config_runtime: 'electron', npm_config_target: electronVersion } }
);
if (dl.status !== 0) {
  console.error('Failed to download prebuilt better-sqlite3 for Electron.');
  process.exit(dl.status ?? 1);
}

// Verify: run under Electron (ELECTRON_RUN_AS_NODE) so the ABI matches the app.
const electronExe = path.join(electronDir, 'dist', process.platform === 'win32' ? 'electron.exe' : 'electron');
const check = spawnSync(
  electronExe,
  [
    '-e',
    'const D=require("better-sqlite3");const d=new D(":memory:");d.exec("CREATE TABLE t(a)");d.prepare("INSERT INTO t VALUES (?)").run(1);console.log("better-sqlite3 OK under Electron, rows="+d.prepare("SELECT COUNT(*) c FROM t").get().c);',
  ],
  { cwd: root, stdio: 'inherit', env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } }
);
if (check.status !== 0) {
  console.error('better-sqlite3 failed to load under Electron.');
  process.exit(check.status ?? 1);
}
console.log('Native module ready for Electron.');
