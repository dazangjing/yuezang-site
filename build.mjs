#!/usr/bin/env node
/**
 * yuezang-site · 本地预览构建脚本
 *
 * 扫描安装包目录（默认仓库根 `dist/`，可用第一个参数或环境变量
 * `SUTRA_DIST_ROOT` 指定，如 `../yuezangjing/dist`），生成：
 *   1. `release.json` —— 机器可读之发布清单（平台／架构／版本／体积／SHA-256）
 *   2. `release.js`   —— 同一清单注入 `window.RELEASE_MANIFEST`（免 fetch，`file://` 亦可用）
 *   3. `packages/`    —— 指向安装包实际文件之符号链接（勿复制 800 MB 之体量）
 *
 * ⚠ 本脚本所出清单**仅供本地预览** —— 本地产物每次重建皆有微差
 * （签名与打包时间戳），SHA-256 与已发布者不同。
 * **正式发布之清单**由 `sync-release.mjs` 自 GitHub Releases 生成
 * （SHA-256 取自资产之 `digest`，即发布时所上传者）。
 *
 * `privacy.html` 为入库之静态页，本脚本不再生成 ——
 * 其真源为 yuezangjing 仓库之 `packages/sutra-shared/public/privacy.md`。
 *
 * 用法：
 *   node build.mjs [安装包目录]
 *
 * 安装包命名约定（见 yuezangjing 根 AGENTS.md「打包产物之规范」）：
 *   `sutra-{平台}-{架构缩写}-jk-v{版本}.{后缀}`。
 * 不符合命名之文件不入清单（仅警告），以免杂乱之原名入发行目录。
 */

import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, readdir, lstat, rm, symlink, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const distRoot = path.resolve(
  process.argv[2] || process.env.SUTRA_DIST_ROOT || path.join(here, 'dist')
);

/** 平台 → dist 子目录与后缀（顺序即页面陈列序）
 *
 * ⚠ 鸿蒙之产物为 **`.app`**（AppGallery 之应用包格式，内含 entry-default.hap），
 * 非 `.hap`（后者为侧载用之单模块包）—— 见 yuezangjing 根 `AGENTS.md`「打包产物之规范」。
 * Windows 只出 NSIS `exe`（MSI 逾 WiX 单 CAB 之 65535 上限，不可出）。
 */
const PLATFORMS = [
  { key: 'macos', dir: 'sutra-macos', exts: ['dmg'] },
  { key: 'windows', dir: 'sutra-windows', exts: ['exe'] },
  { key: 'android', dir: 'sutra-android', exts: ['apk'] },
  { key: 'ios', dir: 'sutra-ios', exts: ['ipa'] },
  { key: 'ohos', dir: 'sutra-ohos', exts: ['app'] },
];

const NAME_RE = /^sutra-(macos|windows|android|ios|ohos)-(x64|arm64|universal)-jk-v(\d+\.\d+\.\d+)\.(dmg|exe|apk|ipa|app)$/;

/** SHA-256 缓存：按「文件名＋体积＋修改时间」判键，免重复哈希 800 MB 之体量 */
const CACHE_FILE = path.join(here, '.sha256-cache.json');
let cache = {};
try {
  cache = JSON.parse(await readFile(CACHE_FILE, 'utf8'));
} catch {
  /* 无缓存则从零起 */
}

async function sha256(file, key) {
  const cached = cache[key];
  if (cached) return cached;
  const hash = createHash('sha256');
  await new Promise((res, rej) => {
    createReadStream(file, { highWaterMark: 1 << 20 })
      .on('data', (d) => hash.update(d))
      .on('end', res)
      .on('error', rej);
  });
  const hex = hash.digest('hex');
  cache[key] = hex;
  return hex;
}

/* ── 扫描安装包目录 ─────────────────────────────────────── */

const packages = [];
const warnings = [];

for (const p of PLATFORMS) {
  const dir = path.join(distRoot, p.dir);
  let entries = [];
  try {
    entries = await readdir(dir);
  } catch {
    continue; // 目录不存在（如 windows 未打包）
  }
  for (const name of entries) {
    if (name.startsWith('.')) continue;
    const abs = path.join(dir, name);
    const st = await lstat(abs);
    if (!st.isFile()) continue;
    const m = name.match(NAME_RE);
    if (!m) {
      warnings.push(`跳过不符合命名规范之文件：${abs}`);
      continue;
    }
    const [, platform, arch, version, ext] = m;
    const key = `${name}:${st.size}:${st.mtimeMs}`;
    const sha = await sha256(abs, key);
    packages.push({
      platform,
      arch,
      version,
      ext,
      name,
      size: st.size,
      sha256: sha,
      packagedAt: new Date(st.mtimeMs).toISOString(),
      path: `packages/${name}`,
      source: path.relative(here, abs),
    });
  }
}

const version = packages.length
  ? [...new Set(packages.map((x) => x.version))].sort((a, b) =>
      b.localeCompare(a, undefined, { numeric: true })
    )[0]
  : null;

/* 空清单会覆盖入库之正式清单（sync-release.mjs 所出）—— 故无包即报错退出 */
if (!packages.length && !process.argv.includes('--force')) {
  console.error(`✗ ${distRoot} 下未找到符合命名规范之安装包（拒绝覆盖现有 release.json／release.js）。`);
  console.error('  确需生成空清单请加 --force；本地预览可指定目录：node build.mjs ../yuezangjing/dist');
  process.exit(1);
}

const manifest = {
  name: 'yuezang-site',
  title: '阅藏',
  version,
  generatedAt: new Date().toISOString(),
  packageCount: packages.length,
  packages,
};

await writeFile(path.join(here, 'release.json'), JSON.stringify(manifest, null, 2) + '\n');
await writeFile(path.join(here, 'release.js'), `/* 由 build.mjs 生成，勿手改 */\nwindow.RELEASE_MANIFEST = ${JSON.stringify(manifest)};\n`);
await writeFile(CACHE_FILE, JSON.stringify(cache, null, 2) + '\n');

/* ── 同步 packages/ 符号链接 ─────────────────────────────── */

const packagesDir = path.join(here, 'packages');
await mkdir(packagesDir, { recursive: true });
const wanted = new Set(packages.map((x) => x.name));
for (const entry of await readdir(packagesDir)) {
  if (!wanted.has(entry)) {
    const abs = path.join(packagesDir, entry);
    const st = await lstat(abs);
    if (st.isSymbolicLink()) {
      await rm(abs);
      console.log(`- 移除失效链接 packages/${entry}`);
    } else {
      warnings.push(`packages/${entry} 非符号链接且不在清单，未动`);
    }
  }
}
const distRel = path.relative(packagesDir, distRoot);
for (const pkg of packages) {
  const link = path.join(packagesDir, pkg.name);
  const target = path.join(distRel, path.dirname(path.relative(here, path.resolve(distRoot, pkg.source))));
  try {
    const st = await lstat(link);
    if (st.isSymbolicLink()) {
      const cur = await readFile(link, { encoding: 'utf8' }).catch(() => null);
      if (cur === null) await rm(link);
      else {
        // 已为符号链接：核对指向
        const real = path.resolve(packagesDir, cur);
        if (real !== path.resolve(packagesDir, target)) {
          await rm(link);
          await symlink(target, link, 'junction');
        }
        continue;
      }
    }
  } catch {
    /* 不存在，创建 */
  }
  await symlink(target, link, 'junction');
}

/* ── 汇总 ───────────────────────────────────────────────── */

const fmt = (n) => (n >= 1 << 30 ? `${(n / (1 << 30)).toFixed(1)} GB` : `${(n / (1 << 20)).toFixed(1)} MB`);
console.log(`版本 v${version}，共 ${packages.length} 件安装包（目录：${distRoot}）：`);
for (const p of packages) console.log(`  ${p.name}  ${fmt(p.size)}  ${p.sha256.slice(0, 12)}…`);
for (const w of warnings) console.warn(`警告：${w}`);
console.log('→ release.json / release.js / packages/ 已更新（仅供本地预览）');
