#!/usr/bin/env node
/**
 * yuezang-site · 发布同步脚本
 *
 * yuezangjing 发版时（`sutra_lib_tool/scripts/release.mjs` 第 7 步）自动调用，
 * 亦可手动运行：
 *
 *   node sync-release.mjs [--tag <tag>] [--version x.y.z] [--no-push] [--dir <仓库路径>]
 *
 * 流程（**两个产品**）：
 *   1. 取 `dazangjing/sutra-web`（阅藏）之 GitHub Release 列表，生成
 *      `release.json`／`release.js`（下载地址为 GitHub 直链，SHA-256 取自
 *      资产之 `digest`），并更新 `index.html` 之版本号与下载地址；
 *   2. 取 `dazangjing/cyber_chanxiu`（禅修）之 Release 列表，生成
 *      `chanxiu-release.json`／`chanxiu-release.js`，并更新
 *      `chanxiu.html` 之版本号；
 *   3. 提交并推送（`--no-push` 只提交不推送）。
 *
 * ⚠ **禅修之同步为「尽力而为」** —— 该产品未必随阅藏发版而更新，
 * 且其 Release 可能尚不存在；此时跳过并告警，不阻断阅藏之同步。
 *
 * `--tag` 指定确切之 Release tag（发版管线用之，如 v0.2 式非严格
 * semver 之 tag）；`--version` 则按版本号找对应 tag。二者皆无则取
 * 最新已发布之 Release。
 *
 * 前提：工作树洁净（否则拒跑，以免混入无关改动）；推送须 git 凭据具
 * `dazangjing/yuezang-site` 之写权限。API 限速时可用环境变量
 * `GITHUB_TOKEN` 供给令牌（公开仓库非必需）。
 */

import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createManifest, findRelease } from './build-pages-manifest.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const SEMVER = /^\d+\.\d+\.\d+$/;

/** 产品 → GitHub 仓库、清单档名、页面、版本标记之位置 */
const PRODUCTS = [
  {
    id: 'sutra',
    title: '阅藏',
    repo: 'dazangjing/sutra-web',
    json: 'release.json',
    js: 'release.js',
    page: 'index.html',
    jsVar: 'RELEASE_MANIFEST',
    optional: false,
  },
  {
    id: 'chanxiu',
    title: '禅修',
    repo: 'dazangjing/cyber_chanxiu',
    json: 'chanxiu-release.json',
    js: 'chanxiu-release.js',
    page: 'chanxiu.html',
    jsVar: 'CHANXIU_MANIFEST',
    optional: true, // 禅修未必随阅藏发版 —— 无其 Release 则跳过
  },
];

function fail(msg) {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) {
  console.log('用法：node sync-release.mjs [--tag <tag>] [--version x.y.z] [--no-push] [--dir <仓库路径>]');
  process.exit(0);
}
function flagValue(name) {
  const i = argv.indexOf(name);
  if (i === -1) return undefined;
  const v = argv[i + 1];
  if (!v || v.startsWith('--')) fail(`${name} 须带值`);
  return v;
}
const versionArg = flagValue('--version');
const tagArg = flagValue('--tag');
const noPush = argv.includes('--no-push');
const dir = path.resolve(flagValue('--dir') || here);
if (versionArg && !SEMVER.test(versionArg)) fail(`--version 不合：${versionArg}（须为 x.y.z）`);

const git = (...args) =>
  execFileSync('git', ['-c', 'http.lowSpeedLimit=0', '-c', 'http.lowSpeedTime=999999', ...args], {
    cwd: dir,
    encoding: 'utf8',
  });

/* ── 0. 工作树须洁净，且先与远端同步 ───────────────────── */

const dirty = git('status', '--porcelain').trim();
if (dirty) fail(`工作树不洁净，拒绝同步（以免混入无关改动）：\n${dirty}`);
// 与远端同步为**尽力而为** —— 网络拥塞时不可阻断同步（本地多为最新）
try {
  git('pull', '--ff-only', 'origin', 'main');
} catch (err) {
  console.warn(`⚠ 自远端同步失败（${String(err.message).split('\n')[0]}）—— 继续（若推送被拒，再手动处理）`);
}

/* ── 1. 取 Release 列表 ─────────────────────────────────── */

const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'yuezang-site-sync',
};
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function fetchReleases(repo) {
  const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100`, { headers });
  if (!res.ok) fail(`取 ${repo} 之 Release 列表失败（HTTP ${res.status}）`);
  return res.json();
}

/** 依 --tag／--version 择定 Release；皆无则取最新含资产者 */
function pickRelease(releases, product) {
  if (tagArg) return releases.find((r) => r.tag_name === tagArg && !r.draft);
  if (versionArg) return releases.find((r) => r.tag_name === `v${versionArg}` && !r.draft);
  return findRelease(releases, product.id);
}

/* ── 2. 逐产品生成清单并更新页面 ────────────────────────── */

const synced = [];

for (const product of PRODUCTS) {
  let releases;
  try {
    releases = await fetchReleases(product.repo);
  } catch (err) {
    if (product.optional) {
      console.warn(`⚠ ${product.title}：${err.message} —— 跳过（不影响${product.id === 'sutra' ? '阅藏' : '其他'}之同步）`);
      continue;
    }
    throw err;
  }

  const release = pickRelease(releases, product);
  if (!release) {
    if (product.optional) {
      console.warn(`⚠ ${product.title}：未找到符合条件之已发布 Release —— 跳过（清单保持原状）`);
      continue;
    }
    fail(tagArg
      ? `未找到 ${tagArg} 之已发布 Release`
      : versionArg
        ? `未找到 v${versionArg} 之已发布 Release`
        : '未找到含安装包之已发布 Release');
  }

  const manifest = createManifest(release, product.id);
  const version = manifest.version;
  await writeFile(path.join(dir, product.json), JSON.stringify(manifest, null, 2) + '\n');
  await writeFile(
    path.join(dir, product.js),
    `/* Generated from GitHub release ${release.tag_name}. */\nwindow.${product.jsVar} = ${JSON.stringify(manifest)};\n`
  );
  console.log(`✓ ${product.json} / ${product.js} —— ${release.tag_name}，${manifest.packageCount} 件安装包`);

  // 页面之版本号（页眉徽标、首屏大字、data-current-version）与下载地址
  const pagePath = path.join(dir, product.page);
  let html = await readFile(pagePath, 'utf8');
  const hasMarkers = /data-current-version="[^"]*"/.test(html) && /id="ver-badge"/.test(html);
  const updated = html
    .replace(/data-current-version="[^"]*"/, `data-current-version="${version}"`)
    .replace(/(id="ver-badge"[^>]*>)[^<]*(<)/, `$1v${version}$2`)
    .replace(/(id="hero-ver"[^>]*>)[^<]*(<)/, `$1v${version}$2`)
    .replace(/releases\/tag\/v\d+\.\d+\.\d+/g, `releases/tag/v${version}`)
    // 上架素材（logo、截图、文案）之直链亦随版本而变
    .replace(/releases\/download\/v\d+\.\d+\.\d+/g, `releases/download/v${version}`);
  if (!hasMarkers) {
    console.warn(`警告：${product.page} 未匹配到版本标记（data-current-version／ver-badge）—— 跳过，请核对其标记`);
  } else if (updated === html) {
    console.log(`· ${product.page} —— 版本号无变化（已为 v${version}）`);
  } else {
    await writeFile(pagePath, updated);
    console.log(`✓ ${product.page} —— 版本号与下载地址已更新为 v${version}`);
  }

  synced.push({ product, release, version });
}

/* ── 3. 提交并推送 ──────────────────────────────────────── */

git('add', '--all');
const staged = git('diff', '--cached', '--name-only').trim();
if (!staged) {
  console.log('无变更，无需推送');
  process.exit(0);
}
const label = synced.map((s) => `${s.product.title} v${s.version}`).join('、');
git('commit', '-m', `chore: 同步发布清单与版本号 —— ${label}`);
console.log(`✓ 已提交：${staged.split('\n').length} 个文件`);

if (noPush) {
  console.log('--no-push：已提交，未推送');
} else {
  git('push', 'origin', 'main');
  console.log('✓ 已推送 origin/main');
}
console.log(`完成：发布站已同步 —— ${label}`);
