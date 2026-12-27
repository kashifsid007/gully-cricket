import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const publicPath = name => resolve(root, 'public', name);

test('every installed app icon in the manifest exists at the expected size', () => {
  const manifest = JSON.parse(readFileSync(publicPath('manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.name, 'Gully Cricket');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  for (const icon of manifest.icons) {
    assert.ok(icon.src.startsWith('./'), `${icon.src} must work under the GitHub Pages subpath`);
    const file = publicPath(icon.src.slice(2));
    assert.ok(existsSync(file), `${icon.src} is missing`);
    if (icon.type === 'image/png') {
      const png = readFileSync(file);
      assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
      const size = Number(icon.sizes.split('x')[0]);
      assert.equal(png.readUInt32BE(16), size);
      assert.equal(png.readUInt32BE(20), size);
    }
  }
});

test('browser, Apple and loading icons use relative paths', () => {
  const html = readFileSync(resolve(root, 'index.html'), 'utf8');
  for (const file of ['favicon.svg', 'favicon.ico', 'icon-32.png', 'apple-touch-icon.png', 'manifest.webmanifest']) {
    assert.ok(html.includes(`./${file}`), `${file} is not linked relative to the app`);
    assert.ok(existsSync(publicPath(file)), `${file} is missing`);
  }
});
