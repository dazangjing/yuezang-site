import assert from 'node:assert/strict';
import test from 'node:test';
import { createManifest } from './build-pages-manifest.mjs';

test('includes every v1.0.0 installer, including the zipped OHOS app', () => {
  const names = [
    'sutra-macos-arm64-jk-v1.0.0.dmg',
    'sutra-windows-x64-jk-v1.0.0.exe',
    'sutra-android-universal-jk-v1.0.0.apk',
    'sutra-ios-arm64-jk-v1.0.0.ipa',
    'sutra-ohos-universal-jk-v1.0.0.app.zip',
  ];
  const release = {
    assets: names.map((name) => ({
      name,
      size: 1,
      digest: `sha256:${'a'.repeat(64)}`,
      browser_download_url: `https://example.test/${name}`,
    })),
  };

  const manifest = createManifest(release);

  assert.equal(manifest.packageCount, 5);
  assert.deepEqual(
    manifest.packages.map(({ platform, ext }) => [platform, ext]),
    [
      ['macos', 'dmg'],
      ['windows', 'exe'],
      ['android', 'apk'],
      ['ios', 'ipa'],
      ['ohos', 'app.zip'],
    ],
  );
});

test('recognises the Windows 7 compatible variant package', () => {
  const name = 'sutra-windows-x64-win7-jk-v1.0.0.exe';
  const release = {
    assets: [
      {
        name,
        size: 1,
        digest: `sha256:${'b'.repeat(64)}`,
        browser_download_url: `https://example.test/${name}`,
      },
    ],
  };

  const manifest = createManifest(release);

  assert.equal(manifest.packageCount, 1);
  assert.deepEqual(
    manifest.packages.map(({ platform, arch, variant, ext }) => [platform, arch, variant, ext]),
    [['windows', 'x64', 'win7', 'exe']],
  );
});

test('parses 禅修 assets and skips its .sha256 sidecars', () => {
  const names = [
    'chanxiu-web-0.1.1.zip',
    'chanxiu-desktop-0.1.1-darwin-arm64.zip',
    'chanxiu-android-0.1.1-debug.apk',
    'chanxiu-ios-0.1.1-simulator.zip',
    'chanxiu-web-0.1.1.zip.sha256',
    'chanxiu-android-0.1.1-debug.apk.sha256',
  ];
  const release = {
    assets: names.map((name) => ({
      name,
      size: 1,
      digest: `sha256:${'c'.repeat(64)}`,
      browser_download_url: `https://example.test/${name}`,
    })),
  };

  const manifest = createManifest(release, 'chanxiu');

  assert.equal(manifest.name, 'yuezang-site-chanxiu');
  assert.equal(manifest.title, '禅修');
  assert.equal(manifest.version, '0.1.1');
  assert.equal(manifest.packageCount, 4);
  assert.deepEqual(
    manifest.packages.map(({ platform, variant, ext }) => [platform, variant ?? '', ext]),
    [
      ['web', '', 'zip'],
      ['desktop', 'darwin-arm64', 'zip'],
      ['android', 'debug', 'apk'],
      ['ios', 'simulator', 'zip'],
    ],
  );
});

test('rejects an unknown product', () => {
  const release = { assets: [] };
  assert.throws(() => createManifest(release, 'nope'), /Unknown product/);
});
