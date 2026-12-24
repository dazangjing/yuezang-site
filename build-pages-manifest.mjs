#!/usr/bin/env node
/**
 * yuezang-site · 发布清单生成（自 GitHub Releases）
 *
 * 本站收录两个产品之发行件，故清单亦分两种：
 *   · `sutra`   —— 阅藏（仓库 dazangjing/sutra-web）
 *                  资产名：`sutra-{平台}-{架构}[-{变体}]-jk-v{版本}.{后缀}`
 *   · `chanxiu` —— 禅修（仓库 dazangjing/cyber_chanxiu）
 *                  资产名：`chanxiu-{平台}-{版本}[-{变体}].{后缀}`
 *
 * 用法：
 *   node build-pages-manifest.mjs <github-release.json> <output.json> [产品]
 *   （产品缺省即 sutra；输出之同名 `.js` 亦随之生成，注入 window 变量）
 *
 * ⚠ 所取之 SHA-256 来自 GitHub 资产之 `digest` 字段 —— 即**发布时所上传者**，
 * 与读者下载所得一致（本地构建之哈希每次皆异，故不可用之充数）。
 */

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

/* ── 阅藏 ─────────────────────────────────────────────────── */

function sutraDetails(asset) {
  // 变体包（如 Windows「7 兼容包」`sutra-windows-x64-win7-jk-v1.0.2.exe`）
  // 于「架构」之后、「jk」之前缀一节变体标识
  const modern = asset.name.match(
    /^sutra-(macos|windows|android|ios|ohos)-(x64|arm64|universal)(?:-([a-z0-9][a-z0-9-]*))?-jk-v(\d+\.\d+\.\d+)\.(dmg|msi|exe|apk|ipa|hap|app(?:\.zip)?)$/
  );
  if (modern) {
    const [, platform, arch, variant, version, ext] = modern;
    return variant ? { platform, arch, variant, version, ext } : { platform, arch, version, ext };
  }

  const legacy = asset.name.match(
    /^_?(\d+\.\d+\.\d+)_(x64|arm64|aarch64)(?:_zh-CN|-setup)?\.(dmg|msi|exe)$/
  );
  if (!legacy) return null;

  const [, version, sourceArch, ext] = legacy;
  return {
    platform: ext === 'dmg' ? 'macos' : 'windows',
    arch: sourceArch === 'aarch64' ? 'arm64' : sourceArch,
    version,
    ext,
  };
}

/* ── 禅修 ─────────────────────────────────────────────────── */

/** 禅修之平台 → 显示名 */
export const CHANXIU_PLATFORMS = {
  web: 'Web（PWA）',
  desktop: '桌面',
  android: 'Android',
  ios: 'iOS',
};

/** 禅修之变体 → 显示名 */
export const CHANXIU_VARIANTS = {
  'darwin-arm64': 'macOS（Apple Silicon）',
  'darwin-x64': 'macOS（Intel）',
  'linux-x64': 'Linux（x64）',
  'windows-x64': 'Windows（x64）',
  debug: '调试签名',
  simulator: '模拟器包',
};

function chanxiuDetails(asset) {
  // `chanxiu-{平台}-{版本}[-{变体}].{zip|apk}`
  //   web-0.1.1.zip ／ desktop-0.1.1-darwin-arm64.zip
  //   android-0.1.1-debug.apk ／ ios-0.1.1-simulator.zip
  const m = asset.name.match(
    /^chanxiu-(web|desktop|android|ios)-(\d+\.\d+\.\d+)(?:-([a-z0-9]+(?:-[a-z0-9]+)*))?\.(zip|apk)$/
  );
  if (!m) return null;
  const [, platform, version, variant, ext] = m;
  return variant
    ? { platform, variant, version, ext }
    : { platform, version, ext };
}

/* ── 产品注册 ─────────────────────────────────────────────── */

const PRODUCTS = {
  sutra: {
    title: '阅藏',
    details: sutraDetails,
    manifestName: 'yuezang-site',
    jsVar: 'RELEASE_MANIFEST',
  },
  chanxiu: {
    title: '禅修',
    details: chanxiuDetails,
    manifestName: 'yuezang-site-chanxiu',
    jsVar: 'CHANXIU_MANIFEST',
  },
};

export function createManifest(release, product = 'sutra') {
  const spec = PRODUCTS[product];
  if (!spec) throw new Error(`Unknown product: ${product}（可选：${Object.keys(PRODUCTS).join('、')}）`);
  const packages = (release.assets || [])
    .map((asset) => {
      const details = spec.details(asset);
      if (!details) return null;
      if (!asset.browser_download_url || !/^sha256:[a-f0-9]{64}$/.test(asset.digest || '')) {
        throw new Error(`Release asset lacks a download URL or SHA-256 digest: ${asset.name}`);
      }
      return {
        ...details,
        name: asset.name,
        size: asset.size,
        sha256: asset.digest.slice('sha256:'.length),
        packagedAt: asset.updated_at,
        path: asset.browser_download_url,
        source: asset.browser_download_url,
      };
    })
    .filter(Boolean);

  const versions = [...new Set(packages.map((pkg) => pkg.version))];
  if (versions.length !== 1) {
    throw new Error(`Expected one release version, found: ${versions.join(', ') || 'no packages'}`);
  }

  return {
    name: spec.manifestName,
    title: spec.title,
    version: versions[0],
    generatedAt: new Date().toISOString(),
    packageCount: packages.length,
    packages,
  };
}

export function findRelease(releaseData, product = 'sutra') {
  const spec = PRODUCTS[product];
  if (!spec) throw new Error(`Unknown product: ${product}`);
  const releases = Array.isArray(releaseData) ? releaseData : [releaseData];
  return releases.find(
    (candidate) =>
      !candidate.draft &&
      (candidate.assets || []).some((asset) => spec.details(asset))
  );
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [inputPath, outputPath, product = 'sutra'] = process.argv.slice(2);
  if (!inputPath || !outputPath) {
    throw new Error(
      'Usage: node build-pages-manifest.mjs <github-release.json> <output.json> [sutra|chanxiu]'
    );
  }
  const spec = PRODUCTS[product];
  const releaseData = JSON.parse(await readFile(inputPath, 'utf8'));
  const release = findRelease(releaseData, product);
  if (!release) {
    throw new Error(`No published release with recognized ${product} assets was found`);
  }
  const manifest = createManifest(release, product);
  await writeFile(outputPath, `${JSON.stringify(manifest, null, 2)}\n`);
  const scriptPath = join(dirname(outputPath), outputPath.endsWith('.json')
    ? outputPath.replace(/\.json$/, '.js')
    : 'release.js');
  await writeFile(
    scriptPath,
    `/* Generated from GitHub release ${release.tag_name}. */\nwindow.${spec.jsVar} = ${JSON.stringify(manifest)};\n`
  );
  console.log(
    `Generated ${outputPath} and ${scriptPath} from ${release.tag_name}: ${manifest.packageCount} packages`
  );
}
