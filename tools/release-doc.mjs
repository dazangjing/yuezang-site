#!/usr/bin/env node
/**
 * yuezang-site · 发行说明生成（release json → Markdown／HTML）
 *
 * 各产品工程（阅藏 `dazangjing/sutra-web`、禅修 `dazangjing/cyber_chanxiu`）
 * 于发版时生成 `<产品>_v<版本>.json`（契约见 `schemas/release-v1.schema.json`），
 * 本工具据其生成发行说明之 Markdown 与 HTML 二式：
 *
 *   releases/yuezang_v1.0.5.md
 *   releases/yuezang_v1.0.5.html
 *
 * 用法：
 *   node tools/release-doc.mjs                      # 重建 `releases/` 下全部文档
 *   node tools/release-doc.mjs --meta <json>        # 依指定之 release json 生成
 *   node tools/release-doc.mjs --all                # 同上（显式）
 *   node tools/release-doc.mjs --meta <json> --format md
 *   node tools/release-doc.mjs --out-dir <目录>     # 输出到他处（默认 json 同目录）
 *   node tools/release-doc.mjs --site-root <目录>   # 站点根（截图之相对路径基准）
 *
 * ⚠ **零依赖** —— 本站为静态站点、无构建依赖，故不引 ajv 等库：
 * 契约之校验以本文件内之 `validateMeta()` 实现（必填项与类型）；
 * 完整之 JSON Schema 见 `schemas/release-v1.schema.json`（供外部工具核）。
 */

import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const siteRoot = path.resolve(here, '..');

/* ── 参数 ───────────────────────────────────────────────────────────── */

const argv = process.argv.slice(2);
function flagValue(name) {
  const i = argv.indexOf(name);
  if (i === -1) return undefined;
  const v = argv[i + 1];
  if (!v || v.startsWith('--')) fail(`${name} 须带值`);
  return v;
}
const metaArg = flagValue('--meta');
const outDirArg = flagValue('--out-dir');
const siteRootArg = flagValue('--site-root');
const formatArg = flagValue('--format') ?? 'both';
if (!['md', 'html', 'both'].includes(formatArg)) fail(`--format 不合：${formatArg}`);
const all = argv.includes('--all') || !metaArg;

function fail(msg) {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

/* ── 格式化 ─────────────────────────────────────────────────────────── */

/** 体积（十进制 MB，SI —— 1 MB = 1,000,000 字节；同 F-Droid 之 repo/index.xml 口径） */
export function fmtSize(bytes) {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes)) return '—';
  if (bytes < 1000) return `${bytes} B`;
  return `${(bytes / 1e6).toFixed(1)} MB`;
}

/** 日期（YYYY-MM-DD，UTC） */
export function fmtDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso ?? '');
  return d.toISOString().slice(0, 10);
}

/** Markdown 表格单元之转义（竖线与换行） */
function cell(text) {
  return String(text ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
}

export function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 段落化（空行分段） */
function paragraphs(text) {
  return String(text ?? '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/* ── 校验 ───────────────────────────────────────────────────────────── */

const PLATFORMS = ['macos', 'windows', 'android', 'ios', 'ohos', 'web', 'desktop', 'linux'];
const DOWNLOAD_CATEGORIES = ['github', 'baidu', 'appmarket', 'official', 'other'];

/**
 * 契约校验（轻量 —— 必填与类型；完整 schema 见 schemas/release-v1.schema.json）
 *
 * @returns {string[]} 错误清单（空数组即通过）
 */
export function validateMeta(meta) {
  const errs = [];
  const req = (cond, msg) => {
    if (!cond) errs.push(msg);
  };
  req(meta && typeof meta === 'object', '顶层须为对象');
  if (!meta || typeof meta !== 'object') return errs;

  req(typeof meta.schemaVersion === 'string', '缺 schemaVersion');
  const p = meta.product;
  req(p && typeof p === 'object', '缺 product');
  if (p) {
    req(typeof p.id === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(p.id), 'product.id 须为小写短横线之机器名');
    req(typeof p.name === 'string' && p.name, '缺 product.name');
    req(typeof p.description === 'string' && p.description, '缺 product.description');
    req(typeof p.softwareVersion === 'string', '缺 product.softwareVersion');
  }
  const r = meta.release;
  req(r && typeof r === 'object', '缺 release');
  if (r) {
    req(typeof r.name === 'string' && r.name, '缺 release.name');
    req(typeof r.tag === 'string' && r.tag, '缺 release.tag');
    req(typeof r.publishedAt === 'string', '缺 release.publishedAt');
    req(Array.isArray(r.releaseNotes), '缺 release.releaseNotes（可为数组）');
  }
  req(Array.isArray(meta.packages), '缺 packages（可为数组）');
  if (Array.isArray(meta.packages)) {
    meta.packages.forEach((pkg, i) => {
      const at = `packages[${i}]`;
      req(pkg && typeof pkg === 'object', `${at} 须为对象`);
      if (!pkg) return;
      req(typeof pkg.name === 'string' && pkg.name, `${at}.name 缺`);
      req(typeof pkg.versionInfo === 'string', `${at}.versionInfo 缺`);
      req(PLATFORMS.includes(pkg.platform), `${at}.platform 不合：${pkg.platform}`);
      req(typeof pkg.size === 'number' && pkg.size >= 0, `${at}.size 缺`);
      req(typeof pkg.downloadLocation === 'string' && pkg.downloadLocation, `${at}.downloadLocation 缺`);
      req(
        Array.isArray(pkg.checksums) &&
          pkg.checksums.some((c) => c && /^[A-Fa-f0-9]{64}$/.test(c.checksumValue || '')),
        `${at}.checksums 缺 SHA-256`
      );
    });
  }
  req(Array.isArray(meta.downloads), '缺 downloads（可为数组）');
  if (Array.isArray(meta.downloads)) {
    meta.downloads.forEach((d, i) => {
      const at = `downloads[${i}]`;
      req(d && typeof d === 'object', `${at} 须为对象`);
      if (!d) return;
      req(DOWNLOAD_CATEGORIES.includes(d.category), `${at}.category 不合：${d.category}`);
      req(typeof d.label === 'string' && d.label, `${at}.label 缺`);
      req(typeof d.url === 'string' && d.url, `${at}.url 缺`);
    });
  }
  req(Array.isArray(meta.screenshots), '缺 screenshots（可为数组）');
  if (Array.isArray(meta.screenshots)) {
    meta.screenshots.forEach((s, i) => {
      const at = `screenshots[${i}]`;
      req(s && typeof s === 'object', `${at} 须为对象`);
      if (!s) return;
      req(typeof s.name === 'string' && s.name, `${at}.name 缺`);
      req(typeof s.contentUrl === 'string' && s.contentUrl, `${at}.contentUrl 缺`);
    });
  }
  const c = meta.canon;
  req(c && typeof c === 'object', '缺 canon');
  if (c) {
    req(typeof c.name === 'string' && c.name, '缺 canon.name');
    req(typeof c.summary === 'string' && c.summary, '缺 canon.summary');
  }
  const l = meta.legal;
  req(l && typeof l === 'object', '缺 legal');
  if (l) {
    req(Array.isArray(l.copyright) && l.copyright.length > 0, '缺 legal.copyright');
    req(Array.isArray(l.developerStatement) && l.developerStatement.length > 0, '缺 legal.developerStatement');
  }
  const k = meta.links;
  req(k && typeof k === 'object', '缺 links');
  if (k) {
    req(typeof k.officialWebsite === 'string', '缺 links.officialWebsite');
    req(k.github && typeof k.github.url === 'string', '缺 links.github.url');
    req(k.wechatOfficialAccount && typeof k.wechatOfficialAccount.name === 'string', '缺 links.wechatOfficialAccount.name');
  }
  return errs;
}

/* ── 渲染：Markdown ─────────────────────────────────────────────────── */

/**
 * @param {object} meta release json
 * @param {{shotPath?: (contentUrl: string) => string}} ctx 截图路径之解析
 */
export function renderMarkdown(meta, ctx = {}) {
  const shotPath = ctx.shotPath ?? ((u) => u);
  const p = meta.product;
  const r = meta.release;
  const L = [];
  const dl = meta.downloads ?? [];
  const pkg = meta.packages ?? [];
  const shots = meta.screenshots ?? [];

  L.push(`# ${r.name}`);
  L.push('');
  if (p.tagline) L.push(`> ${p.tagline}`);
  if (p.tagline) L.push('>');
  L.push(`> 版本 ${p.softwareVersion}　·　发布于 ${fmtDate(r.publishedAt)}　·　官网 ${p.url ?? meta.links.officialWebsite}`);
  L.push('');

  // 一、项目简介
  L.push('## 一、项目简介');
  L.push('');
  for (const para of paragraphs(p.description)) {
    L.push(para);
    L.push('');
  }
  if (p.operatingSystem?.length) {
    L.push(`- **支持平台**：${p.operatingSystem.join('、')}`);
    L.push('');
  }
  if (p.featureList?.length) {
    L.push('- **功能概览**：');
    for (const f of p.featureList) L.push(`  - ${f}`);
    L.push('');
  }

  // 二、应用截图
  if (shots.length) {
    L.push('## 二、应用截图');
    L.push('');
    for (const s of shots) {
      L.push(`![${s.name}](${shotPath(s.contentUrl)})`);
      L.push('');
      if (s.caption) L.push(`*${s.caption}*`);
      if (s.caption) L.push('');
    }
  }

  // 三、下载
  L.push('## 三、下载');
  L.push('');
  if (dl.length) {
    L.push('### 下载渠道');
    L.push('');
    L.push('| 渠道 | 地址 | 说明 |');
    L.push('| --- | --- | --- |');
    for (const d of dl) {
      L.push(`| ${cell(d.label)} | [${cell(d.url)}](${d.url}) | ${cell(d.note ?? '')} |`);
    }
    L.push('');
  }
  if (pkg.length) {
    L.push('### 安装包');
    L.push('');
    L.push('| 平台 | 架构 | 文件 | 体积 | SHA-256 | 下载 |');
    L.push('| --- | --- | --- | --- | --- | --- |');
    for (const c of pkg) {
      const sha = c.checksums?.find((x) => /^[A-Fa-f0-9]{64}$/.test(x.checksumValue || ''))?.checksumValue ?? '';
      L.push(
        `| ${cell(platformLabel(c.platform))} | ${cell(c.arch ?? '')} | ${cell(c.name)} | ${cell(fmtSize(c.size))} | \`${sha}\` | [下载](${c.downloadLocation}) |`
      );
    }
    L.push('');
  }

  // 四、本次更新
  if (r.releaseNotes?.length) {
    L.push('## 四、本次更新');
    L.push('');
    for (const note of r.releaseNotes) L.push(`- ${note}`);
    L.push('');
  }

  // 五、大藏经概要
  const canon = meta.canon;
  L.push(`## 五、${canon.name}概要`);
  L.push('');
  for (const para of paragraphs(canon.summary)) {
    L.push(para);
    L.push('');
  }
  if (canon.totals) {
    const t = canon.totals;
    L.push('### 规模');
    L.push('');
    L.push('| 项 | 数 |');
    L.push('| --- | --- |');
    if (t.works != null) L.push(`| 篇目 | ${t.works} |`);
    if (t.files != null) L.push(`| 分档文件 | ${t.files} |`);
    if (t.volumes != null) L.push(`| 卷数 | ${t.volumes} |`);
    if (t.characters != null) L.push(`| 字数 | ${t.characters.toLocaleString('en-US')} |`);
    if (t.divisions != null) L.push(`| 部类 | ${t.divisions} |`);
    if (t.canons != null) L.push(`| 藏经种数 | ${t.canons} |`);
    L.push('');
  }
  if (canon.divisions?.length) {
    L.push('### 部类分布');
    L.push('');
    L.push('| 部类 | 篇目 |');
    L.push('| --- | --- |');
    for (const d of canon.divisions) L.push(`| ${cell(d.name)} | ${d.works} |`);
    L.push('');
  }
  if (canon.canons?.length) {
    L.push('### 藏经分布');
    L.push('');
    L.push('| 藏经码 | 藏经 | 篇目 |');
    L.push('| --- | --- | --- |');
    for (const c of canon.canons) L.push(`| ${cell(c.code)} | ${cell(c.name)} | ${c.works} |`);
    L.push('');
  }

  // 六、版权声明
  L.push('## 六、版权声明');
  L.push('');
  for (const para of meta.legal.copyright) {
    L.push(para);
    L.push('');
  }
  if (meta.legal.license) {
    L.push(`- **软件许可**：${meta.legal.license.name ?? meta.legal.license.spdxId}（${meta.legal.license.spdxId}）${meta.legal.license.url ? ` —— <${meta.legal.license.url}>` : ''}`);
    L.push('');
  }
  if (meta.legal.corpusLicense) {
    L.push(`- **语料许可**：${meta.legal.corpusLicense.name ?? meta.legal.corpusLicense.spdxId}（${meta.legal.corpusLicense.spdxId}）${meta.legal.corpusLicense.url ? ` —— <${meta.legal.corpusLicense.url}>` : ''}`);
    L.push('');
  }

  // 七、开发者声明
  L.push('## 七、开发者声明');
  L.push('');
  for (const para of meta.legal.developerStatement) {
    L.push(para);
    L.push('');
  }

  // 八、项目信息
  L.push('## 八、项目信息');
  L.push('');
  L.push('| 项 | 内容 |');
  L.push('| --- | --- |');
  const k = meta.links;
  L.push(`| 官网 | [${k.officialWebsite}](${k.officialWebsite}) |`);
  if (k.github?.url) L.push(`| GitHub | [${k.github.label ?? '项目仓库'}](${k.github.url}) |`);
  if (k.wechatOfficialAccount) {
    const w = k.wechatOfficialAccount;
    L.push(`| 微信公共号 | ${cell(w.name)}${w.id ? `（${w.id}）` : ''}${w.note ? ` —— ${cell(w.note)}` : ''} |`);
  }
  if (k.changelog) L.push(`| 变更记录 | [${k.changelog}](${k.changelog}) |`);
  if (meta.legal.privacyPolicy) L.push(`| 隐私声明 | [${meta.legal.privacyPolicy}](${meta.legal.privacyPolicy}) |`);
  if (k.support?.email) L.push(`| 联系 | ${k.support.email}${k.support.note ? ` —— ${cell(k.support.note)}` : ''} |`);
  for (const a of k.additional ?? []) {
    L.push(`| ${cell(a.label)} | [${cell(a.url)}](${a.url})${a.note ? ` —— ${cell(a.note)}` : ''} |`);
  }
  L.push('');

  L.push('---');
  L.push('');
  L.push(`<sub>本文档由 \`${p.id}_v${p.softwareVersion}.json\` 自动生成（发布站之接口契约：\`schemas/release-v1.schema.json\`）。</sub>`);
  L.push('');

  return L.join('\n');
}

/* ── 渲染：HTML ─────────────────────────────────────────────────────── */

/** 平台 → 显示名 */
const PLATFORM_LABELS = {
  macos: 'macOS',
  windows: 'Windows',
  android: 'Android',
  ios: 'iOS',
  ohos: 'HarmonyOS',
  web: 'Web',
  desktop: '桌面',
  linux: 'Linux',
};
function platformLabel(key) {
  return PLATFORM_LABELS[key] ?? key;
}

/**
 * 站点内页面之互链（产品 → 其页面）
 *
 * ⚠ **阅藏与禅修互链** —— 一级菜单恒列二者，读者自任一页可至另一页。
 */
const SITE_PAGES = {
  yuezang: { brand: '阅藏', project: 'yuezang.html', projectLabel: '阅藏 · 项目页' },
  chanxiu: { brand: '禅修', project: 'chanxiu.html', projectLabel: '禅修 · 项目页' },
};

/** 站内诸页（自落地首页出发） */
const SITE_HOME = 'index.html';

/** 站点图标（与站内诸页同一形制：圆相闭环 ＋ 阅字） */
const FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 412 412'%3E%3Crect width='412' height='412' rx='74' fill='%232c3137'/%3E%3Ccircle cx='206' cy='206' r='153' fill='none' stroke='%2368d8c0' stroke-width='10'/%3E%3Ccircle cx='206' cy='206' r='121' fill='none' stroke='%233fa995' stroke-width='3.5'/%3E%3Ctext x='206' y='206' font-size='100' text-anchor='middle' dominant-baseline='central' fill='%2368d8c0' font-family='PingFang SC,Microsoft YaHei,Noto Sans CJK SC,sans-serif'%3E阅%3C/text%3E%3C/svg%3E";

/**
 * 发行说明之 HTML —— **与站内诸页同款布局与样式**
 *
 * · 样式：**站内之 `css/style.css`**（故与首页、禅修页观感完全一致，
 *   墨夜／素白双主题、页首页脚、节区与表格诸类皆复用站内既有者）；
 * · 结构：`site-header`（品牌 ＋ 一级菜单）／`container`／`hero`／
 *   `section`（`section-head` ＋ `eyebrow` ＋ `h2` ＋ `lede`）／`site-footer`；
 * · 表格：`pkg-table`（安装包）、`doc-table`（分布与项目信息）；
 *   统计：`stats-grid` ＋ `stat`；截图：`preview-grid` ＋ `preview`；
 *   渠道：`market-list` ＋ `market`；更新：`change-list` ＋ `change`。
 *
 * ⚠ **一级菜单恒列阅藏与禅修** —— 二者互链（读者自任一页可至另一页）。
 */
export function renderHtml(meta, ctx = {}) {
  const shotPath = ctx.shotPath ?? ((u) => u);
  /** 站点根相对之路径 → 相对于本文档之路径 */
  const rel = ctx.rel ?? ((u) => u);
  const p = meta.product;
  const r = meta.release;
  const k = meta.links;
  const dl = meta.downloads ?? [];
  const pkg = meta.packages ?? [];
  const shots = meta.screenshots ?? [];
  const site = SITE_PAGES[p.id] ?? { brand: p.name, project: 'index.html', projectLabel: '项目页' };
  /** 一级菜单之栏目（首页 ＋ 本页正文各栏目） */
  const navSections = [
    ['#intro', '项目简介'],
    ...(shots.length ? [['#shots', '应用截图']] : []),
    ['#download', '下载'],
    ...(r.releaseNotes?.length ? [['#changes', '本次更新']] : []),
    ['#canon', `${meta.canon.name}概要`],
    ['#legal', '版权声明'],
    ['#developer', '开发者声明'],
    ['#info', '项目信息'],
  ];
  const H = [];
  const E = escapeHtml;

  /** 依类别择一渠道（GitHub 为主，百度网盘为辅） */
  const byCat = (c) => dl.find((d) => d.category === c);
  const mainDl = byCat('github') ?? dl[0];
  const altDl = byCat('baidu') ?? byCat('appmarket') ?? byCat('official');

  H.push('<!DOCTYPE html>');
  H.push(`<html lang="${E(p.inLanguage ?? 'zh-CN')}" data-theme="ink">`);
  H.push('<head>');
  H.push('<meta charset="UTF-8">');
  H.push('<meta name="viewport" content="width=device-width, initial-scale=1.0">');
  H.push(`<title>${E(p.name)} ${E(r.tag)} · 发行说明</title>`);
  H.push(
    `<meta name="description" content="${E(`${p.name} ${r.tag} 之发行说明：${p.tagline ?? ''} —— ${(p.description ?? '').split('\n')[0]}`)}">`
  );
  H.push(`<link rel="stylesheet" href="${E(rel('css/style.css'))}">`);
  H.push(`<link rel="icon" href="${FAVICON}">`);
  H.push('</head>');
  H.push('<body>');

  /* ── 页首：品牌 ＋ 一级菜单（阅藏与禅修互链）────────────── */
  H.push('<header class="site-header">');
  H.push('  <div class="container header-inner">');
  H.push('    <div class="brand">');
  H.push(`      <span class="brand-name">${E(site.brand)}</span>`);
  H.push('      <span class="brand-sep"></span>');
  H.push('      <span class="brand-sub">发行说明</span>');
  H.push(`      <span class="ver-badge">${E(r.tag)}</span>`);
  H.push('    </div>');
  H.push('    <nav class="site-nav">');
  H.push(`      <a href="${E(rel(SITE_HOME))}">首页</a>`);
  // 一级菜单 = 首页 ＋ 本页正文各栏目（与两项目页同例）
  for (const [href, label] of navSections) {
    H.push(`      <a href="${E(href)}">${E(label)}</a>`);
  }
  H.push('    </nav>');
  H.push('  </div>');
  H.push('</header>');

  H.push('<main class="container">');

  /* ── 首屏：版本与下载 ───────────────────────────────────── */
  H.push('  <section class="hero">');
  H.push(`    <p class="eyebrow">RELEASE NOTES · ${E(r.tag)}</p>`);
  H.push(`    <h1 class="hero-title">${E(p.name)}<span class="hero-ver">${E(r.tag)}</span></h1>`);
  H.push(
    `    <p class="hero-lede">${E(p.tagline ?? '')}${p.tagline ? ' —— ' : ''}发布于 ${E(fmtDate(r.publishedAt))}。${E((p.description ?? '').split('\n')[0])}</p>`
  );
  if (mainDl) {
    H.push('    <div class="hero-cta">');
    H.push(
      `      <a class="btn" href="${E(mainDl.url)}" target="_blank" rel="noopener">${E(mainDl.label)}</a>`
    );
    if (altDl) {
      H.push(
        `      <a class="btn-ghost" href="${E(altDl.url)}" target="_blank" rel="noopener">${E(altDl.label)}</a>`
      );
    }
    H.push('    </div>');
  }

  /* ── 一、项目简介 ───────────────────────────────────────── */
  H.push('  <section id="intro" class="section">');
  H.push('    <div class="section-head">');
  H.push('      <p class="eyebrow">ABOUT THE PROJECT</p>');
  H.push('      <h2>项目简介</h2>');
  const introParas = paragraphs(p.description);
  if (introParas[0]) {
    H.push(`      <p class="lede">${E(introParas[0])}</p>`);
  }
  H.push('    </div>');
  if (introParas.length > 1) {
    H.push('    <div class="canon-prose">');
    for (const para of introParas.slice(1)) H.push(`      <p>${E(para)}</p>`);
    H.push('    </div>');
  }
  if (p.operatingSystem?.length) {
    H.push(`    <p class="sys-alt"><strong>支持平台：</strong>${E(p.operatingSystem.join('、'))}</p>`);
  }
  if (p.featureList?.length) {
    H.push('    <div class="feature-list">');
    for (const f of p.featureList) {
      const [title, ...rest] = f.split('——').map((x) => x.trim());
      const desc = rest.join('——');
      H.push(`      <div class="feature"><h3>${E(title)}</h3>${desc ? `<p>${E(desc)}</p>` : ''}</div>`);
    }
    H.push('    </div>');
  }
  H.push('  </section>');

  /* ── 二、应用截图 ───────────────────────────────────────── */
  if (shots.length) {
    H.push('  <section id="shots" class="section">');
    H.push('    <div class="section-head">');
    H.push('      <p class="eyebrow">SCREENSHOTS</p>');
    H.push('      <h2>应用截图</h2>');
    H.push('    </div>');
    const wide = shots.length <= 2;
    H.push(`    <figure class="preview-grid${wide ? '' : ' shots-grid'}">`);
    for (const s of shots) {
      H.push('      <figure class="preview">');
      H.push(`        <img src="${E(shotPath(s.contentUrl))}" alt="${E(s.name)}" loading="lazy">`);
      if (s.caption) H.push(`        <figcaption>${E(s.caption)}</figcaption>`);
      H.push('      </figure>');
    }
    H.push('    </figure>');
    H.push('  </section>');
  }

  /* ── 三、下载 ───────────────────────────────────────────── */
  H.push('  <section id="download" class="section">');
  H.push('    <div class="section-head">');
  H.push('      <p class="eyebrow">DOWNLOAD</p>');
  H.push('      <h2>下载</h2>');
  H.push(
    `      <p class="lede">${E(`本版本之发行件，皆内置全量语料与检索索引，下载安装即用；直链取自 GitHub Releases，校验值（SHA-256）取自资产之 digest，与下载所得一致。`)}</p>`
  );
  H.push('    </div>');
  if (dl.length) {
    H.push('    <div class="market-list">');
    for (const d of dl) {
      H.push('      <div class="market">');
      H.push('        <div class="market-main">');
      H.push(`          <p class="market-title">${E(d.label)}</p>`);
      if (d.note) H.push(`          <p class="market-desc">${E(d.note)}</p>`);
      H.push(`          <p class="market-url">${E(d.url)}</p>`);
      H.push('        </div>');
      H.push('        <div class="market-act">');
      H.push(`          <a class="btn-ghost" href="${E(d.url)}" target="_blank" rel="noopener">打开</a>`);
      H.push('        </div>');
      H.push('      </div>');
    }
    H.push('    </div>');
  }
  if (pkg.length) {
    H.push('    <div class="pkg-table-wrap">');
    H.push('      <table class="pkg-table">');
    H.push('        <thead><tr><th>平台</th><th>架构</th><th>文件</th><th>体积</th><th>SHA-256</th><th></th></tr></thead>');
    H.push('        <tbody>');
    for (const c of pkg) {
      const sha = c.checksums?.find((x) => /^[A-Fa-f0-9]{64}$/.test(x.checksumValue || ''))?.checksumValue ?? '';
      H.push('          <tr>');
      H.push(`            <td class="plat">${E(platformLabel(c.platform))}</td>`);
      H.push(`            <td class="arch">${E(c.arch ?? '')}</td>`);
      H.push(`            <td class="fname"><a href="${E(c.downloadLocation)}">${E(c.name)}</a></td>`);
      H.push(`            <td class="size">${E(fmtSize(c.size))}</td>`);
      H.push(`            <td class="sha">${E(sha)}</td>`);
      H.push(`            <td class="act"><a class="btn-ghost" href="${E(c.downloadLocation)}">下载</a></td>`);
      H.push('          </tr>');
    }
    H.push('        </tbody>');
    H.push('      </table>');
    H.push('    </div>');
    H.push(
      '    <p class="pkg-note">校验值取自 GitHub Release 资产之 <code>digest</code> 字段（即发布时所上传者，与读者下载所得一致）。</p>'
    );
  }
  H.push('  </section>');

  /* ── 四、本次更新 ───────────────────────────────────────── */
  if (r.releaseNotes?.length) {
    H.push('  <section id="changes" class="section">');
    H.push('    <div class="section-head">');
    H.push('      <p class="eyebrow">WHAT\'S NEW</p>');
    H.push('      <h2>本次更新</h2>');
    H.push(
      `      <p class="lede">${E(`${p.name} ${r.tag} 之要者 —— 详目见变更记录。`)}</p>`
    );
    H.push('    </div>');
    H.push('    <div class="change-list">');
    for (const note of r.releaseNotes) {
      const [title, ...rest] = note.split('——').map((x) => x.trim());
      const desc = rest.join('——');
      H.push('      <div class="change">');
      H.push(`        <h3>${E(title)}</h3>`);
      if (desc) {
        H.push('        <ul>');
        H.push(`          <li>${E(desc)}</li>`);
        H.push('        </ul>');
      }
      H.push('      </div>');
    }
    H.push('    </div>');
    H.push('  </section>');
  }

  /* ── 五、藏经概要 ───────────────────────────────────────── */
  const canon = meta.canon;
  H.push('  <section id="canon" class="section">');
  H.push('    <div class="section-head">');
  H.push('      <p class="eyebrow">CANON</p>');
  H.push(`      <h2>${E(canon.name)}概要</h2>`);
  H.push('    </div>');
  H.push('    <div class="canon-prose">');
  for (const para of paragraphs(canon.summary)) H.push(`      <p>${E(para)}</p>`);
  H.push('    </div>');
  if (canon.totals) {
    const t = canon.totals;
    const labels = canon.statLabels ?? {};
    const cells = [
      ['works', '篇目'],
      ['volumes', '卷'],
      ['characters', '字'],
      ['divisions', '部类'],
      ['canons', '藏经种数'],
      ['files', '分档文件'],
    ].filter(([key]) => t[key] != null);
    H.push('    <div class="stats-grid cols-2">');
    for (const [key, fallback] of cells) {
      const num = key === 'characters' ? t[key].toLocaleString('en-US') : t[key];
      H.push(`      <div class="stat"><p class="stat-num">${E(num)}</p><p class="stat-label">${E(labels[key] ?? fallback)}</p></div>`);
    }
    H.push('    </div>');
  }
  if (canon.divisions?.length) {
    H.push('    <div class="divisions">');
    H.push('      <p class="divisions-title">部类一览</p>');
    H.push(
      `      <p class="divisions-list">${E(canon.divisions.map((d) => d.name).join(' · '))}</p>`
    );
    H.push('    </div>');
    H.push('    <table class="doc-table">');
    H.push('      <thead><tr><th>部类</th><th>篇目</th></tr></thead>');
    H.push('      <tbody>');
    for (const d of canon.divisions) {
      H.push(`        <tr><td>${E(d.name)}</td><td>${E(d.works)}</td></tr>`);
    }
    H.push('      </tbody>');
    H.push('    </table>');
  }
  if (canon.canons?.length) {
    H.push('    <table class="doc-table">');
    H.push('      <thead><tr><th>藏经码</th><th>藏经</th><th>篇目</th></tr></thead>');
    H.push('      <tbody>');
    for (const c of canon.canons) {
      H.push(`        <tr><td>${E(c.code)}</td><td>${E(c.name)}</td><td>${E(c.works)}</td></tr>`);
    }
    H.push('      </tbody>');
    H.push('    </table>');
  }
  H.push('  </section>');

  /* ── 六、版权声明 ───────────────────────────────────────── */
  H.push('  <section id="legal" class="section">');
  H.push('    <div class="section-head">');
  H.push('      <p class="eyebrow">COPYRIGHT &amp; LICENSE</p>');
  H.push('      <h2>版权声明</h2>');
  H.push('    </div>');
  H.push('    <div class="canon-prose">');
  for (const para of meta.legal.copyright) H.push(`      <p>${E(para)}</p>`);
  H.push('    </div>');
  const licRows = [];
  if (meta.legal.license) {
    const lic = meta.legal.license;
    licRows.push(['软件许可', `${lic.name ?? lic.spdxId}（${lic.spdxId}）`, lic.url]);
  }
  if (meta.legal.corpusLicense) {
    const lic = meta.legal.corpusLicense;
    licRows.push(['语料许可', `${lic.name ?? lic.spdxId}（${lic.spdxId}）`, lic.url]);
  }
  if (meta.legal.privacyPolicy) {
    licRows.push(['隐私声明', '《关于阅藏与隐私的声明》', meta.legal.privacyPolicy]);
  }
  if (licRows.length) {
    H.push('    <table class="doc-table">');
    H.push('      <tbody>');
    for (const [label, text, url] of licRows) {
      H.push(`        <tr><th>${E(label)}</th><td>${E(text)}${url ? ` —— <a href="${E(url)}">${E(url)}</a>` : ''}</td></tr>`);
    }
    H.push('      </tbody>');
    H.push('    </table>');
  }
  H.push('  </section>');

  /* ── 七、开发者声明 ─────────────────────────────────────── */
  H.push('  <section id="developer" class="section">');
  H.push('    <div class="section-head">');
  H.push('      <p class="eyebrow">DEVELOPER\'S STATEMENT</p>');
  H.push('      <h2>开发者声明</h2>');
  H.push('    </div>');
  H.push('    <div class="canon-prose">');
  for (const para of meta.legal.developerStatement) H.push(`      <p>${E(para)}</p>`);
  H.push('    </div>');
  H.push('  </section>');

  /* ── 八、项目信息 ───────────────────────────────────────── */
  H.push('  <section id="info" class="section">');
  H.push('    <div class="section-head">');
  H.push('      <p class="eyebrow">MORE</p>');
  H.push('      <h2>项目信息</h2>');
  H.push('    </div>');
  H.push('    <table class="doc-table">');
  H.push('      <tbody>');
  H.push(`        <tr><th>官网</th><td><a href="${E(k.officialWebsite)}">${E(k.officialWebsite)}</a></td></tr>`);
  if (k.github?.url) {
    H.push(`        <tr><th>GitHub</th><td><a href="${E(k.github.url)}">${E(k.github.label ?? '项目仓库')}</a></td></tr>`);
  }
  if (k.wechatOfficialAccount) {
    const w = k.wechatOfficialAccount;
    H.push(
      `        <tr><th>微信公共号</th><td>${E(w.name)}${w.id ? `（${E(w.id)}）` : ''}${w.note ? ` —— ${E(w.note)}` : ''}</td></tr>`
    );
  }
  if (k.changelog) {
    H.push(`        <tr><th>变更记录</th><td><a href="${E(k.changelog)}">${E(k.changelog)}</a></td></tr>`);
  }
  if (k.support?.email) {
    H.push(
      `        <tr><th>联系</th><td><a href="mailto:${E(k.support.email)}">${E(k.support.email)}</a>${k.support.note ? ` —— ${E(k.support.note)}` : ''}</td></tr>`
    );
  }
  for (const a of k.additional ?? []) {
    H.push(
      `        <tr><th>${E(a.label)}</th><td><a href="${E(a.url)}">${E(a.url)}</a>${a.note ? ` —— ${E(a.note)}` : ''}</td></tr>`
    );
  }
  H.push('      </tbody>');
  H.push('    </table>');
  H.push(
    `    <p class="pkg-note">本页由 <code>${E(p.id)}_v${E(p.softwareVersion)}.json</code> 自动生成（发布站之接口契约：<code>schemas/release-v1.schema.json</code>）。</p>`
  );
  H.push('  </section>');

  H.push('</main>');

  /* ── 页脚 ───────────────────────────────────────────────── */
  H.push('<footer class="site-footer">');
  H.push('  <div class="container">');
  H.push(
    `    <p>${E(`${p.name} ${r.tag} · ${p.tagline ?? ''} · 完全离线 · 不联网 不上传 不追踪`)}</p>`
  );
  H.push('    <p class="footer-links">');
  H.push(`      <a href="${E(rel(SITE_HOME))}">首页</a> ·`);
  H.push(`      <a href="${E(rel(site.project))}">${E(site.projectLabel)}</a> ·`);
  H.push(`      <a href="${E(rel(p.id === 'yuezang' ? 'chanxiu.html' : 'yuezang.html'))}">${E(p.id === 'yuezang' ? '禅修 · 项目页' : '阅藏 · 项目页')}</a> ·`);
  H.push(`      <a href="${E(rel('privacy.html'))}">隐私政策</a> ·`);
  H.push(`      <a href="${E(rel('copyright.html'))}">许可与授权</a>`);
  H.push('    </p>');
  if (k.support?.email) {
    H.push(
      `    <p class="footer-publisher">发布方：${E(p.author?.name ?? 'Shijinkui')} · <a href="mailto:${E(k.support.email)}">${E(k.support.email)}</a></p>`
    );
  }
  H.push(`    <p class="footer-sub">${E(p.name)} · ${E(p.tagline ?? '')}</p>`);
  H.push('  </div>');
  H.push('</footer>');
  H.push('</body></html>');
  H.push('');

  return H.join('\n');
}

/* ── 主流程 ─────────────────────────────────────────────────────────── */

/** 截图路径 → 相对于文档所在目录之路径（contentUrl 为站点根相对路径） */
function makeShotResolver(outFile, root) {
  return (contentUrl) => {
    if (/^(https?:)?\/\//.test(contentUrl) || contentUrl.startsWith('data:')) return contentUrl;
    const abs = path.resolve(root, contentUrl);
    const rel = path.relative(path.dirname(outFile), abs);
    return rel.split(path.sep).join('/');
  };
}

/**
 * 站点根相对之路径（页面、样式）→ 相对于文档所在目录之路径
 *
 * 文档居 `releases/`，故站内诸页皆为 `../<页名>`。
 */
function makeRelResolver(outFile, root) {
  return (target) => {
    if (/^(https?:)?\/\//.test(target)) return target;
    const abs = path.resolve(root, target);
    const rel = path.relative(path.dirname(outFile), abs);
    return rel.split(path.sep).join('/');
  };
}

/**
 * 生成一产品一版本之文档（Markdown 与／或 HTML）
 *
 * @returns {{md: string|null, html: string|null, base: string}}
 */
export function generate(meta, { outDir, root = siteRoot, format = 'both' } = {}) {
  const errs = validateMeta(meta);
  if (errs.length) {
    throw new Error(`release json 不合契约（${errs.length} 项）：\n  · ${errs.join('\n  · ')}`);
  }
  const base = `${meta.product.id}_v${meta.product.softwareVersion}`;
  const mdFile = path.join(outDir, `${base}.md`);
  const htmlFile = path.join(outDir, `${base}.html`);
  const out = { md: null, html: null, base };
  if (format === 'md' || format === 'both') {
    out.md = renderMarkdown(meta, { shotPath: makeShotResolver(mdFile, root) });
  }
  if (format === 'html' || format === 'both') {
    out.html = renderHtml(meta, {
      shotPath: makeShotResolver(htmlFile, root),
      rel: makeRelResolver(htmlFile, root),
    });
  }
  return out;
}

async function main() {
  const root = path.resolve(siteRootArg || siteRoot);
  const targets = [];

  if (all) {
    const dir = path.join(root, 'releases');
    if (!existsSync(dir)) fail(`无 releases 目录：${dir}`);
    const files = (await readdir(dir)).filter((f) => f.endsWith('.json')).sort();
    if (!files.length) fail(`releases/ 下无 release json：${dir}`);
    for (const f of files) targets.push(path.join(dir, f));
  } else {
    targets.push(path.resolve(metaArg));
  }

  for (const file of targets) {
    if (!existsSync(file)) fail(`无此档：${file}`);
    const meta = JSON.parse(await readFile(file, 'utf8'));
    const outDir = path.resolve(outDirArg || path.dirname(file));
    await mkdir(outDir, { recursive: true });
    const out = generate(meta, { outDir, root, format: formatArg });
    if (out.md) {
      await writeFile(path.join(outDir, `${out.base}.md`), out.md, 'utf8');
      console.log(`✓ ${path.join(outDir, `${out.base}.md`)}`);
    }
    if (out.html) {
      await writeFile(path.join(outDir, `${out.base}.html`), out.html, 'utf8');
      console.log(`✓ ${path.join(outDir, `${out.base}.html`)}`);
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
