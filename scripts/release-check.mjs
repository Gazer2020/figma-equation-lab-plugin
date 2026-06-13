import { access, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const manifestPath = path.join(root, 'manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));

assert(manifest.name === 'Equation Lab', 'manifest name must be Equation Lab');
assert(/^\d+$/.test(manifest.id), 'manifest id must be a numeric Figma plugin id');
assert(manifest.documentAccess === 'dynamic-page', 'dynamic page loading must be enabled');
assert(
  manifest.networkAccess?.allowedDomains?.length === 1 &&
    manifest.networkAccess.allowedDomains[0] === 'none',
  'network access must be explicitly disabled',
);

await checkFile('dist/code.js');
await checkFile('dist/ui.html');
await checkPng('publishing/icon-128.png', 128, 128);
await checkPng('publishing/cover-1920x1080.png', 1920, 1080);

console.log('release checks passed');

async function checkFile(relativePath) {
  const absolutePath = path.join(root, relativePath);
  await access(absolutePath);
  const fileStat = await stat(absolutePath);
  assert(fileStat.size > 0, `${relativePath} must not be empty`);
}

async function checkPng(relativePath, expectedWidth, expectedHeight) {
  const absolutePath = path.join(root, relativePath);
  const data = await readFile(absolutePath);
  const signature = data.subarray(0, 8).toString('hex');

  assert(signature === '89504e470d0a1a0a', `${relativePath} must be a PNG`);
  assert(data.subarray(12, 16).toString('ascii') === 'IHDR', `${relativePath} has no IHDR`);

  const width = data.readUInt32BE(16);
  const height = data.readUInt32BE(20);
  assert(
    width === expectedWidth && height === expectedHeight,
    `${relativePath} must be ${expectedWidth}x${expectedHeight}, got ${width}x${height}`,
  );
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`Release check failed: ${message}`);
  }
}
