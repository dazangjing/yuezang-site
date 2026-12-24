#!/usr/bin/env node
/**
 * yuezang-site · 发布同步脚本
 *
 * yuezangjing 发版时（`sutra_lib_tool/scripts/release.mjs` 第 7 步）自动调用，
 * 亦可手动运行：
 *
 *   node sync-release.mjs [--tag <tag>] [--version x.y.z] [--no-push] [--dir <仓库路径>]
 *                          [--meta <release.json>]… [--no-docs]
 *
 * 流程（**两个产品**）：
 *   1. 取 `dazangjing/sutra-web`（阅藏）之 GitHub Release 列表，生成
 *      `release.json`／`release.js`（下载地址为 GitHub 直链，SHA-256 取自
 *      资产之 `digest`），并更新 `index.html` 之版本号与下载地址；
 *   2. 取 `dazangjing/cyber_chanxiu`（禅修）之 Release 列表，生成
 *      `chanxiu-release.json`／`chanxiu-release.js`，并更新
 *      `chanxiu.html` 之版本号；
 *   3. **收录发布元数据** —— `--meta <档>` 指向各产品之 release json
 *      （契约见 `schemas/release-v1.schema.json`；由产品工程之发版工具生成），
 *      复制入 `releases/`（改名 `<产品>_v<版本>.json`）；
 *   4. **重生成发行说明** —— 据 `releases/` 下之 release json 生成
 *      `<产品>_v<版本>.md` 与 `.html`（工具见 `tools/release-doc.mjs`）；
 *   5. 提交并推送（`--no-push` 只提交不推送）。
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
 *
 * ⚠ **接口之单向性** —— 发布站与各产品工程之接口**唯 release json**：
 * 站点不反查产品工程之内部资料，一切事实由该 json 陈述；
 * 故产品工程发版时须先生成此 json，再以 `--meta` 交付站点。
 */

import { readFile, writeFile, mkdir, readdir, copyFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createManifest, findRelease } from './build-pages-manifest.mjs';
import { generate as generateDoc } from './tools/release-doc.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const SEMVER = /^\d+\.\d+\.\d+$/;

/**
 * 落地首页（列两项目之概要与 LOGO）—— **项目页之外之一页**
 *
 * 其版本徽标与发行说明链接，随各产品之同步而更新。
 */
const LANDING = 'index.html';

/** 产品 → GitHub 仓库、清单档名、页面、版本标记之位置 */
const PRODUCTS = [
  {
    id: 'sutra',
    /** release json 之 `product.id` —— 产品工程自用之机器名（与站内 id 不同） */
    metaId: 'yuezang',
    title: '阅藏',
    repo: 'dazangjing/sutra-web',
    json: 'release.json',
    js: 'release.js',
    page: 'yuezang.html',
    jsVar: 'RELEASE_MANIFEST',
    optional: false,
  },
  {
    id: 'chanxiu',
    metaId: 'chanxiu',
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
  console.log('用法：node sync-release.mjs [--tag <tag>] [--version x.y.z] [--no-push] [--dir <仓库路径>] [--meta <release.json>]… [--no-docs]');
  process.exit(0);
}
function flagValue(name) {
  const i = argv.indexOf(name);
  if (i === -1) return undefined;
  const v = argv[i + 1];
  if (!v || v.startsWith('--')) fail(`${name} 须带值`);
  return v;
}
/** `--meta` 可重复给（各产品之 release json） */
function flagValues(name) {
  const out = [];
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] !== name) continue;
    const v = argv[i + 1];
    if (!v || v.startsWith('--')) fail(`${name} 须带值`);
    out.push(v);
    i += 1;
  }
  return out;
}
const versionArg = flagValue('--version');
const tagArg = flagValue('--tag');
const noPush = argv.includes('--no-push');
const noDocs = argv.includes('--no-docs');
const metaArgs = flagValues('--meta');
/** `--assets <目录>` —— 产品工程所交付之素材（如预览图），复制入 `public/` */
const assetsArgs = flagValues('--assets');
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

  // 落地首页之版本徽标（data-version-of）随之更新
  const landingPath = path.join(dir, LANDING);
  if (existsSync(landingPath)) {
    const html = await readFile(landingPath, 'utf8');
    const updated = html.replace(
      new RegExp(`(data-version-of="${product.id}">)[^<]*(</span>)`, 'g'),
      `$1v${version}$2`
    );
    if (updated !== html) {
      await writeFile(landingPath, updated, 'utf8');
      console.log(`✓ ${LANDING} —— ${product.title} 之版本徽标已更新为 v${version}`);
    }
  }

  synced.push({ product, release, version });
}

/* ── 3. 收录发布元数据（release json）───────────────────────── */

/**
 * 收录各产品之素材（如预览图）—— 复制入 `public/`（同名者覆盖）。
 *
 * ⚠ **同名覆盖** —— 产品工程之 `docs/preview-*.jpg` 为真源，
 * 发布站之 `public/` 为其副本；产品工程更新预览图后，须以本参数交付之，
 * 免得站点留着旧图。
 */
for (const assetsDir of assetsArgs) {
  const abs = path.resolve(assetsDir);
  if (!existsSync(abs)) {
    console.warn(`⚠ 无素材目录：${abs} —— 跳过`);
    continue;
  }
  const dest = path.join(dir, 'public');
  await mkdir(dest, { recursive: true });
  for (const f of await readdir(abs)) {
    const src = path.join(abs, f);
    if (!(await stat(src)).isFile()) continue;
    await copyFile(src, path.join(dest, f));
    console.log(`✓ public/${f}`);
  }
}

/**
 * 收录各产品之 release json —— **发布站与产品工程之接口唯此**。
 *
 * 档名以 json 自身之事实为准（`<产品>_v<版本>.json`），不取源档名，
 * 免得产品工程所出之名与契约不符而致站点文档散乱。
 */
const releasesDir = path.join(dir, 'releases');
const metaDocs = [];

for (const metaPath of metaArgs) {
  const abs = path.resolve(metaPath);
  if (!existsSync(abs)) fail(`无此 release json：${abs}`);
  let meta;
  try {
    meta = JSON.parse(await readFile(abs, 'utf8'));
  } catch (err) {
    fail(`release json 不可解析（${abs}）：${String(err.message || err).split('\n')[0]}`);
  }
  const base = `${meta.product.id}_v${meta.product.softwareVersion}`;
  await mkdir(releasesDir, { recursive: true });
  const dest = path.join(releasesDir, `${base}.json`);
  await writeFile(dest, `${JSON.stringify(meta, null, 2)}\n`, 'utf8');
  console.log(`✓ releases/${base}.json —— ${meta.product.name} v${meta.product.softwareVersion}`);
  metaDocs.push({ meta, base });
}

/**
 * 更新页面中之发行说明链接（按产品）
 *
 * · `data-release-of="<产品>"` —— 指向发行说明之**网页**；
 * · `data-release-md-of="<产品>"` —— 指向发行说明之 **Markdown**；
 * · `data-release-path-of="<产品>"`／`data-release-md-path-of="<产品>"` ——
 *   显示用之路径文字。
 *
 * ⚠ 逐产品各行其是 —— 落地页并载两产品之链接，故按标记之 id 而非全页替换。
 */
function updateReleaseLinks(html, productId, base) {
  const htmlRel = `releases/${base}.html`;
  const mdRel = `releases/${base}.md`;
  return html
    .replace(new RegExp(`(<a href=")[^"]*(" data-release-of="${productId}")`, 'g'), `$1${htmlRel}$2`)
    .replace(new RegExp(`(<a href=")[^"]*(" data-release-md-of="${productId}")`, 'g'), `$1${mdRel}$2`)
    .replace(new RegExp(`(data-release-path-of="${productId}">)[^<]*(</p>)`, 'g'), `$1${htmlRel}$2`)
    .replace(new RegExp(`(data-release-md-path-of="${productId}">)[^<]*(</p>)`, 'g'), `$1${mdRel}$2`);
}

/* ── 4. 重生成发行说明（Markdown／HTML）────────────────────── */

/**
 * 依 `releases/` 下之 release json 重生成发行说明。
 *
 * 文档生成工具居 `tools/release-doc.mjs`（与 json 契约同仓，故同版本）。
 * `--no-docs` 可略之（只收 json，不出文档）。
 */
if (!noDocs) {
  const docs = metaDocs.length
    ? metaDocs
    : (existsSync(releasesDir)
        ? (await readdir(releasesDir))
            .filter((f) => f.endsWith('.json'))
            .sort()
            .map((f) => path.join(releasesDir, f))
            .map((f) => ({ file: f }))
        : []);
  for (const item of docs) {
    const meta = item.meta ?? JSON.parse(await readFile(item.file, 'utf8'));
    const out = generateDoc(meta, { outDir: releasesDir, root: dir, format: 'both' });
    await writeFile(path.join(releasesDir, `${out.base}.md`), out.md, 'utf8');
    await writeFile(path.join(releasesDir, `${out.base}.html`), out.html, 'utf8');
    console.log(`✓ releases/${out.base}.md ／ releases/${out.base}.html`);

    // 各页面之「发行说明」链接随之更新（落地页、项目页皆在其列）
    const product = PRODUCTS.find((p) => p.metaId === meta.product.id);
    if (!product) {
      console.warn(`⚠ 无产品对应之页面（product.id=${meta.product.id}）—— 跳过链接更新`);
      continue;
    }
    const base = out.base;
    for (const pageName of [LANDING, ...PRODUCTS.map((p) => p.page)]) {
      const pagePath = path.join(dir, pageName);
      if (!existsSync(pagePath)) continue;
      const html = await readFile(pagePath, 'utf8');
      const updated = updateReleaseLinks(html, product.id, base);
      if (updated !== html) {
        await writeFile(pagePath, updated, 'utf8');
        console.log(`✓ ${pageName} —— 发行说明链接已更新为 releases/${base}.html`);
      }
    }
  }
}

/* ── 5. 提交并推送 ──────────────────────────────────────── */

git('add', '--all');
const staged = git('diff', '--cached', '--name-only').trim();
if (!staged) {
  console.log('无变更，无需推送');
  process.exit(0);
}
const label = synced.map((s) => `${s.product.title} v${s.version}`).join('、');
const docLabel = metaDocs.map((m) => `${m.meta.product.name} v${m.meta.product.softwareVersion}`).join('、');
const commitMsg = docLabel
  ? `chore: 同步发布清单、发布元数据与发行说明 —— ${label}；${docLabel}`
  : `chore: 同步发布清单与版本号 —— ${label}`;
git('commit', '-m', commitMsg);
console.log(`✓ 已提交：${staged.split('\n').length} 个文件`);

if (noPush) {
  console.log('--no-push：已提交，未推送');
} else {
  git('push', 'origin', 'main');
  console.log('✓ 已推送 origin/main');
}
console.log(`完成：发布站已同步 —— ${label}`);
