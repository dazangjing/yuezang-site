#!/usr/bin/env node
/**
 * yuezang-site · 发布同步脚本
 *
 * yuezangjing 发版时（`sutra_lib_tool/scripts/release.mjs` 第 7 步）自动调用，
 * 亦可手动运行：
 *
 *   node sync-release.mjs [--version x.y.z] [--no-push] [--dir <仓库路径>]
 *
 * 流程：
 *   1. 取自 `dazangjing/sutra-web` 之 GitHub Release 列表（公开 API）；
 *   2. 以最新已发布 Release 之资产生成 `release.json`／`release.js`
 *      （下载地址为 GitHub 直链，SHA-256 取自资产之 `digest`）；
 *   3. 更新 `index.html` 之版本号（`data-current-version`／`ver-badge`／
 *      `hero-ver` 与下载地址 `releases/tag/v<版本>`）；
 *   4. 提交并推送（`--no-push` 只提交不推送）。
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
const RELEASES_REPO = 'dazangjing/sutra-web';
const SEMVER = /^\d+\.\d+\.\d+$/;

function fail(msg) {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) {
  console.log('用法：node sync-release.mjs [--version x.y.z] [--no-push] [--dir <仓库路径>]');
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
const noPush = argv.includes('--no-push');
const dir = path.resolve(flagValue('--dir') || here);
if (versionArg && !SEMVER.test(versionArg)) fail(`--version 不合：${versionArg}（须为 x.y.z）`);

const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });

/* ── 0. 工作树须洁净，且先与远端同步 ───────────────────── */

const dirty = git('status', '--porcelain').trim();
if (dirty) fail(`工作树不洁净，拒绝同步（以免混入无关改动）：\n${dirty}`);
git('pull', '--ff-only', 'origin', 'main');

/* ── 1. 取 Release 列表 ─────────────────────────────────── */

const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'yuezang-site-sync',
};
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

const res = await fetch(`https://api.github.com/repos/${RELEASES_REPO}/releases?per_page=100`, { headers });
if (!res.ok) fail(`取 GitHub Release 列表失败（HTTP ${res.status}）`);
const releases = await res.json();

const release = versionArg
  ? releases.find((r) => r.tag_name === `v${versionArg}` && !r.draft)
  : findRelease(releases);
if (!release) {
  fail(versionArg
    ? `未找到 v${versionArg} 之已发布 Release`
    : '未找到含安装包之已发布 Release');
}

/* ── 2. 生成清单 ────────────────────────────────────────── */

const manifest = createManifest(release);
const version = manifest.version;
await writeFile(path.join(dir, 'release.json'), JSON.stringify(manifest, null, 2) + '\n');
await writeFile(
  path.join(dir, 'release.js'),
  `/* Generated from GitHub release ${release.tag_name}. */\nwindow.RELEASE_MANIFEST = ${JSON.stringify(manifest)};\n`
);
console.log(`✓ release.json / release.js —— ${release.tag_name}，${manifest.packageCount} 件安装包`);

/* ── 3. index.html 之版本号与下载地址 ───────────────────── */

const idxPath = path.join(dir, 'index.html');
const html = await readFile(idxPath, 'utf8');
const updated = html
  .replace(/data-current-version="[^"]*"/, `data-current-version="${version}"`)
  .replace(/(id="ver-badge"[^>]*>)[^<]*(<)/, `$1v${version}$2`)
  .replace(/(id="hero-ver"[^>]*>)[^<]*(<)/, `$1v${version}$2`)
  .replace(/releases\/tag\/v\d+\.\d+\.\d+/g, `releases/tag/v${version}`);
if (updated === html) {
  console.warn('警告：index.html 未匹配到任何版本相关内容，跳过（请核对其标记）');
} else {
  await writeFile(idxPath, updated);
  console.log(`✓ index.html —— 版本号与下载地址已更新为 v${version}`);
}

/* ── 4. 提交并推送 ──────────────────────────────────────── */

git('add', '--all');
const staged = git('diff', '--cached', '--name-only').trim();
if (!staged) {
  console.log('无变更，无需推送');
  process.exit(0);
}
git('commit', '-m', `chore: 同步发布清单与版本号 —— v${version}`);
console.log(`✓ 已提交：${staged.split('\n').length} 个文件`);

if (noPush) {
  console.log('--no-push：已提交，未推送');
} else {
  git('push', 'origin', 'main');
  console.log('✓ 已推送 origin/main');
}
console.log(`完成：发布站已同步至 ${release.tag_name}`);
