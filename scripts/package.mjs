import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

function readJson(relPath) {
  const full = join(ROOT, relPath);
  return JSON.parse(readFileSync(full, 'utf8'));
}

const pluginManifest = readJson('plugin.json');
const sidecarManifest = readJson('sidecars/periodic_table/sidecar.json');

if (!pluginManifest.name || !pluginManifest.version) {
  throw new Error('plugin.json must define "name" and "version".');
}
if (sidecarManifest.command !== 'node') {
  throw new Error(
    `sidecars/periodic_table/sidecar.json must use portable "command": "node" in git (found ${JSON.stringify(sidecarManifest.command)}).`
  );
}

const version = String(pluginManifest.version).replace(/^v/i, '');
const pluginDirName = pluginManifest.name;
const zipFileName = `${pluginDirName}-v${version}.zip`;

const distDir = join(ROOT, 'dist');
mkdirSync(distDir, { recursive: true });
const zipOutPath = join(distDir, zipFileName);
const shaOutPath = join(distDir, 'SHA256SUMS.txt');

const stageBase = join(tmpdir(), `${pluginDirName}-stage-${Date.now()}`);
const stagePluginDir = join(stageBase, pluginDirName);

try {
  mkdirSync(stagePluginDir, { recursive: true });

  const filesToCopy = [
    'plugin.json',
    'README.md',
    'README.zh-CN.md',
    'LICENSE',
    'install-mac.sh',
    'install-windows.ps1'
  ];
  for (const rel of filesToCopy) {
    const src = join(ROOT, rel);
    if (existsSync(src)) {
      cpSync(src, join(stagePluginDir, rel));
    }
  }

  cpSync(join(ROOT, 'assets'), join(stagePluginDir, 'assets'), { recursive: true });
  cpSync(join(ROOT, 'sidecars'), join(stagePluginDir, 'sidecars'), { recursive: true });

  const statusFile = join(stagePluginDir, 'sidecars', 'periodic_table', 'status.json');
  if (existsSync(statusFile)) {
    rmSync(statusFile, { force: true });
  }

  const macInstaller = join(stagePluginDir, 'install-mac.sh');
  if (existsSync(macInstaller)) {
    chmodSync(macInstaller, 0o755);
  }

  rmSync(zipOutPath, { force: true });
  execFileSync('zip', ['-qr', zipOutPath, pluginDirName], { cwd: stageBase, stdio: 'inherit' });

  const zipBytes = readFileSync(zipOutPath);
  const sha256 = createHash('sha256').update(zipBytes).digest('hex');
  writeFileSync(shaOutPath, `${sha256}  ${zipFileName}\n`, 'utf8');

  console.log(`Packaged ${zipFileName} (${zipBytes.length} bytes)`);
  console.log(`SHA256: ${sha256}`);
} finally {
  rmSync(stageBase, { recursive: true, force: true });
}
