#!/usr/bin/env node
/**
 * yuezang-site · 本地构建（预览清单与打包自检）
 *
 * 扫描**产品工程之打包产物目录**，生成：
 *   1. `preview-release.json` —— 本地预览之清单（平台／架构／版本／体积／SHA-256）
 *   2. `preview-release.js`   —— 同一清单注入 `window.RELEASE_MANIFEST`
 *      （免 fetch，`file://` 亦可用）
 * 并与**入库之正式清单**（`release.json`）比对体积与 SHA-256 ——
 * 供发版前自检：本地之包与已发布者是否一致。
 *
 * ⚠ **不动正式清单** —— `release.json`／`release.js` 乃入库之正式发布清单，
 * 由 `sync-release.mjs` 自 GitHub Releases 生成（SHA-256 取自资产之 `digest`），
 * **勿以本地构建之值覆盖之**（本地重建之物每次皆有微差：签名与打包时间戳，
 * 读者照之校验**必验不过**）。故本脚本之产物为 `preview-*`，不入库。
 *
 * ⚠ **下载地址一律为已发布之正式链接**（GitHub Releases 直链）——
 * 取自正式清单所载之资产地址；本地预览亦同，**不另生成本地安装包链接**
 * （`packages/` 已废）。故所出清单之 `path` 与正式清单同构。
 *
 * 用法：
 *   node build.mjs [安装包目录]     # 省略则依次探测下列默认目录
 *   node build.mjs --help
 *
 * 默认探测（取第一个含有合规命名之包者）：
 *   ./dist  →  ../yuezangjing/dist  →  ../sutra-web/dist  →  ../../yuezangjing/dist
 * 亦可由环境变量 `SUTRA_DIST_ROOT` 指定。
 *
 * 安装包命名约定（见 yuezangjing 根 AGENTS.md「打包产物之规范」）：
 *   `sutra-{平台}-{架构缩写}-jk-v{版本}.{后缀}`。
 * 不符合命名之文件不入清单（仅警告），以免杂乱之原名入发行目录。
 */

import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readdir, lstat, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

/** 默认探测之安装包目录（相对本仓） */
const DEFAULT_DIST_CANDIDATES = [
  'dist',
  '../yuezangjing/dist',
  '../sutra-web/dist',
  '../../yuezangjing/dist',
];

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

/** GitHub 仓库 —— 正式 Release 之所在 */
const REPO = 'dazangjing/sutra-web';

/* ── 参数 ─────────────────────────────────────────────────────────── */

const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) {
  console.log(`用法：
  node build.mjs [安装包目录]   # 省略则探测：${DEFAULT_DIST_CANDIDATES.join(' → ')}
  node build.mjs --help

产物：
  preview-release.json / preview-release.js   本地预览之清单（勿入库）

环境变量：
  SUTRA_DIST_ROOT   指定安装包目录（等价于第一参数）

⚠ 本脚本**不动**入库之正式清单（release.json／release.js）——
  正式清单由 sync-release.mjs 自 GitHub Releases 生成。`);
  process.exit(0);
}
const explicit = argv.find((a) => !a.startsWith('-'));

/* ── 正式清单（下载地址之准绳）────────────────────────────── */

/**
 * 已发布之正式清单 —— 入库之 `release.json`（由 `sync-release.mjs` 生成）。
 *
 * 本地预览之清单亦以其所载之**正式 Release 直链**为下载地址；
 * 未匹配者（本地之版本尚未发布）退回 GitHub Release 直链之模板。
 */
let official = [];
try {
  const raw = JSON.parse(await readFile(path.join(here, 'release.json'), 'utf8'));
  official = Array.isArray(raw.packages) ? raw.packages : [];
} catch {
  /* 无正式清单（如尚未跑过 sync-release.mjs）—— 皆退回模板 */
}

/** 本地包 → 已发布之正式资产（同平台、同架构、同版本） */
function officialAsset(pkg) {
  const same = official.filter(
    (a) => a.platform === pkg.platform && a.arch === pkg.arch && a.version === pkg.version
  );
  if (!same.length) return null;
  /* 同平台同架构者若有多款（如变体包），取无变体者 */
  return same.find((a) => !a.variant) || same[0];
}

/* ── SHA-256 缓存：按「文件名＋体积＋修改时间」判键，免重复哈希 800 MB ── */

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

/* ── 扫描安装包目录 ───────────────────────────────────────── */

/**
 * 列目录中之安装包（**不计算哈希** —— 探测候选目录时免去 800 MB 之 I/O）
 *
 * @returns {Array<object>} 包之清单（未含哈希）
 */
async function listPackages(root) {
  const found = [];
  for (const p of PLATFORMS) {
    const dir = path.join(root, p.dir);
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
        found.push({ name, abs, invalid: true });
        continue;
      }
      const [, platform, arch, version, ext] = m;
      found.push({
        name,
        abs,
        platform,
        arch,
        version,
        ext,
        size: st.size,
        mtimeMs: st.mtimeMs,
      });
    }
  }
  return found;
}

/** 择定安装包目录：显式指定 > 环境变量 > 默认探测 */
async function pickDist() {
  const explicitRoot = explicit || process.env.SUTRA_DIST_ROOT;
  if (explicitRoot) {
    const root = path.resolve(explicitRoot);
    return { root, source: explicit ? '参数' : 'SUTRA_DIST_ROOT' };
  }
  const probed = [];
  for (const cand of DEFAULT_DIST_CANDIDATES) {
    const root = path.resolve(here, cand);
    if (!existsSync(root)) {
      probed.push(`✗ ${root}（无此目录）`);
      continue;
    }
    const found = await listPackages(root);
    const valid = found.filter((x) => !x.invalid);
    if (valid.length) {
      probed.push(`✓ ${root}（${valid.length} 件安装包）`);
      return { root, source: '探测', probed };
    }
    probed.push(`✗ ${root}（无可用安装包）`);
  }
  return { root: null, source: '探测', probed };
}

const picked = await pickDist();

if (!picked.root) {
  console.error('✗ 未找到安装包目录 —— 站点本地预览之清单无从生成。');
  console.error('  已探测：');
  for (const line of picked.probed) console.error(`    ${line}`);
  console.error('  请显式指定产品工程之打包产物目录：');
  console.error('    node build.mjs ../yuezangjing/dist');
  console.error('  或由环境变量指定：SUTRA_DIST_ROOT=../yuezangjing/dist node build.mjs');
  process.exit(1);
}

const distRoot = picked.root;
const found = await listPackages(distRoot);
const invalid = found.filter((x) => x.invalid);
const packages = found.filter((x) => !x.invalid);

if (!packages.length) {
  console.error(`✗ ${distRoot} 下未找到符合命名规范之安装包。`);
  console.error('  命名约定：sutra-{平台}-{架构}-jk-v{版本}.{后缀}');
  if (invalid.length) {
    console.error('  不合规之文件（已跳过）：');
    for (const f of invalid) console.error(`    ${f.name}`);
  }
  process.exit(1);
}

const warnings = invalid.map((f) => `跳过不符合命名规范之文件：${f.name}`);

const version = [...new Set(packages.map((x) => x.version))].sort((a, b) =>
  b.localeCompare(a, undefined, { numeric: true })
)[0];

const manifest = {
  name: 'yuezang-site-preview',
  title: '阅藏（本地预览）',
  version,
  generatedAt: new Date().toISOString(),
  packageCount: packages.length,
  packages: [],
};

/* ── 逐包：算哈希、定正式链接、与正式清单比对 ─────────────── */

const fmt = (n) => (n >= 1 << 30 ? `${(n / (1 << 30)).toFixed(1)} GB` : `${(n / (1 << 20)).toFixed(1)} MB`);
const diffs = [];

for (const pkg of packages) {
  const key = `${pkg.name}:${pkg.size}:${pkg.mtimeMs}`;
  const sha = await sha256(pkg.abs, key);
  /* 下载地址取已发布之正式链接 —— 本地预览亦然（本地包链接已废） */
  const asset = officialAsset({ platform: pkg.platform, arch: pkg.arch, version: pkg.version });
  const url = asset?.path ?? `https://github.com/${REPO}/releases/download/v${pkg.version}/${pkg.name}`;
  manifest.packages.push({
    platform: pkg.platform,
    arch: pkg.arch,
    version: pkg.version,
    ext: asset?.ext ?? pkg.ext,
    name: asset?.name ?? pkg.name,
    size: pkg.size,
    sha256: sha,
    packagedAt: new Date(pkg.mtimeMs).toISOString(),
    path: url,
    source: url,
  });

  /* 与正式清单比对（同名者比体积与哈希） */
  const off = official.find((a) => a.name === (asset?.name ?? pkg.name));
  if (!off) {
    diffs.push(`${pkg.name} —— 正式清单无此资产（本地版本尚未发布？）`);
  } else if (off.size !== pkg.size) {
    diffs.push(`${pkg.name} —— 体积不同：正式 ${off.size} B，本地 ${pkg.size} B`);
  } else if (off.sha256 !== sha) {
    diffs.push(`${pkg.name} —— SHA-256 不同（本地重建之物本有微差：签名与打包时间戳）`);
  }
}

await writeFile(
  path.join(here, 'preview-release.json'),
  JSON.stringify(manifest, null, 2) + '\n'
);
await writeFile(
  path.join(here, 'preview-release.js'),
  `/* 由 build.mjs 生成，勿手改；勿入库（本地预览之清单） */\nwindow.RELEASE_MANIFEST = ${JSON.stringify(manifest)};\n`
);
await writeFile(CACHE_FILE, JSON.stringify(cache, null, 2) + '\n');

/* ── 汇总 ───────────────────────────────────────────────── */

console.log(`版本 v${version}，共 ${packages.length} 件安装包（目录：${distRoot}，来源：${picked.source}）：`);
for (const p of manifest.packages) {
  console.log(`  ${p.name}  ${fmt(p.size)}  ${p.sha256.slice(0, 12)}…`);
}
for (const w of warnings) console.warn(`警告：${w}`);
console.log('→ preview-release.json / preview-release.js 已生成（本地预览，不入库）');
console.log('  正式清单 release.json／release.js 未动（由 sync-release.mjs 自 GitHub Releases 生成）');
if (diffs.length) {
  console.log('与正式清单之差异：');
  for (const d of diffs) console.log(`  · ${d}`);
} else {
  console.log('与正式清单一致：体积与 SHA-256 皆相符。');
}
