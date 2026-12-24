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
  const k = meta.links;
  const dl = meta.downloads ?? [];
  const pkg = meta.packages ?? [];
  const shots = meta.screenshots ?? [];

  const shaOf = (c) =>
    c.checksums?.find((x) => /^[A-Fa-f0-9]{64}$/.test(x.checksumValue || ''))?.checksumValue ?? '';

  /* 章节 —— 编号自动（有无某节，不影响其后之序号） */
  const secs = [];
  const sec = (title, lines) => {
    if (lines.length) secs.push({ title, lines });
  };

  const L = [];
  L.push(`# ${r.name}`);
  L.push('');
  if (p.tagline) L.push(`> ${p.tagline}`);
  if (p.tagline) L.push('>');
  L.push(
    `> 版本 ${p.softwareVersion}　·　发布于 ${fmtDate(r.publishedAt)}　·　官网 ${p.url ?? k.officialWebsite}`
  );
  L.push('');

  // 一、项目简介
  {
    const B = [];
    for (const para of paragraphs(p.description)) {
      B.push(para);
      B.push('');
    }
    if (p.operatingSystem?.length) {
      B.push(`- **支持平台**：${p.operatingSystem.join('、')}`);
      B.push('');
    }
    if (p.featureList?.length) {
      B.push('- **功能概览**：');
      for (const f of p.featureList) B.push(`  - ${f}`);
      B.push('');
    }
    sec('项目简介', B);
  }

  // 二、应用截图
  if (shots.length) {
    const B = [];
    for (const s of shots) {
      B.push(`![${s.name}](${shotPath(s.contentUrl)})`);
      B.push('');
      if (s.caption) {
        B.push(`*${s.caption}*`);
        B.push('');
      }
    }
    sec('应用截图', B);
  }

  // 三、下载
  {
    const B = [];
    if (dl.length) {
      B.push('### 下载渠道');
      B.push('');
      B.push('| 渠道 | 地址 | 说明 |');
      B.push('| --- | --- | --- |');
      for (const d of dl) {
        B.push(`| ${cell(d.label)} | [${cell(d.url)}](${d.url}) | ${cell(d.note ?? '')} |`);
      }
      B.push('');
    }
    if (pkg.length) {
      B.push('### 安装包');
      B.push('');
      B.push('| 平台 | 架构 | 文件 | 体积 | SHA-256 | 下载 |');
      B.push('| --- | --- | --- | --- | --- | --- |');
      for (const c of pkg) {
        B.push(
          `| ${cell(platformLabel(c.platform))}${c.variant ? ` · ${cell(variantLabel(c.variant))}` : ''} | ${cell(c.arch ?? '')} | ${cell(c.name)} | ${cell(fmtSize(c.size))} | \`${shaOf(c)}\` | [下载](${c.downloadLocation}) |`
        );
      }
      B.push('');
    }
    sec('下载', B);
  }

  // 四、本次更新
  if (r.releaseNotes?.length) {
    const B = [];
    for (const note of r.releaseNotes) {
      B.push(`- ${note}`);
      B.push('');
    }
    sec('本次更新', B);
  }

  // 五、藏经概要
  {
    const B = [];
    for (const para of paragraphs(meta.canon.summary)) {
      B.push(para);
      B.push('');
    }
    if (meta.canon.totals) {
      const t = meta.canon.totals;
      const labels = meta.canon.statLabels ?? {};
      B.push('### 规模');
      B.push('');
      B.push('| 项 | 数 |');
      B.push('| --- | --- |');
      const cells = [
        ['works', '篇目'],
        ['files', '分档文件'],
        ['volumes', '卷'],
        ['characters', '字数'],
        ['divisions', '部类'],
        ['canons', '藏经种数'],
      ];
      for (const [key, fallback] of cells) {
        if (t[key] == null) continue;
        const num = key === 'characters' ? t[key].toLocaleString('en-US') : t[key];
        B.push(`| ${labels[key] ?? fallback} | ${num} |`);
      }
      B.push('');
    }
    if (meta.canon.divisions?.length) {
      B.push('### 部类分布');
      B.push('');
      B.push('| 部类 | 篇目 |');
      B.push('| --- | --- |');
      for (const d of meta.canon.divisions) B.push(`| ${cell(d.name)} | ${d.works} |`);
      B.push('');
    }
    if (meta.canon.canons?.length) {
      B.push('### 藏经分布');
      B.push('');
      B.push('| 藏经码 | 藏经 | 篇目 |');
      B.push('| --- | --- | --- |');
      for (const c of meta.canon.canons) B.push(`| ${cell(c.code)} | ${cell(c.name)} | ${c.works} |`);
      B.push('');
    }
    sec(`${meta.canon.name}概要`, B);
  }

  // 六、安装须知
  if (meta.installNotes?.length) {
    const B = [];
    for (const note of meta.installNotes) {
      B.push(`- ${note}`);
      B.push('');
    }
    sec('安装须知', B);
  }

  // 七、上架素材
  if (meta.materials?.length) {
    const B = [];
    for (const m of meta.materials) {
      B.push(`### ${m.label}`);
      B.push('');
      if (m.desc) {
        B.push(m.desc);
        B.push('');
      }
      if (m.links?.length) {
        for (const l of m.links) B.push(`- [${l.label}](${l.url})`);
        B.push('');
      }
    }
    sec('上架素材', B);
  }

  // 八、版权声明
  {
    const B = [];
    for (const para of meta.legal.copyright) {
      B.push(para);
      B.push('');
    }
    if (meta.legal.license) {
      const lic = meta.legal.license;
      B.push(
        `- **软件许可**：${lic.name ?? lic.spdxId}（${lic.spdxId}）${lic.url ? ` —— <${lic.url}>` : ''}`
      );
      B.push('');
    }
    if (meta.legal.corpusLicense) {
      const lic = meta.legal.corpusLicense;
      B.push(
        `- **语料许可**：${lic.name ?? lic.spdxId}（${lic.spdxId}）${lic.url ? ` —— <${lic.url}>` : ''}`
      );
      B.push('');
    }
    sec('版权声明', B);
  }

  // 九、开发者声明
  {
    const B = [];
    for (const para of meta.legal.developerStatement) {
      B.push(para);
      B.push('');
    }
    sec('开发者声明', B);
  }

  // 十、项目信息
  {
    const B = [];
    B.push('| 项 | 内容 |');
    B.push('| --- | --- |');
    B.push(`| 官网 | [${k.officialWebsite}](${k.officialWebsite}) |`);
    if (k.github?.url) B.push(`| GitHub | [${k.github.label ?? '项目仓库'}](${k.github.url}) |`);
    if (k.wechatOfficialAccount) {
      const w = k.wechatOfficialAccount;
      B.push(
        `| 微信公共号 | ${cell(w.name)}${w.id ? `（${w.id}）` : ''}${w.note ? ` —— ${cell(w.note)}` : ''} |`
      );
    }
    if (k.changelog) B.push(`| 变更记录 | [${k.changelog}](${k.changelog}) |`);
    if (meta.legal.privacyPolicy)
      B.push(`| 隐私声明 | [${meta.legal.privacyPolicy}](${meta.legal.privacyPolicy}) |`);
    if (k.support?.email)
      B.push(`| 联系 | ${k.support.email}${k.support.note ? ` —— ${cell(k.support.note)}` : ''} |`);
    for (const a of k.additional ?? []) {
      B.push(`| ${cell(a.label)} | [${cell(a.url)}](${a.url})${a.note ? ` —— ${cell(a.note)}` : ''} |`);
    }
    B.push('');
    sec('项目信息', B);
  }

  /* 编号与输出 */
  const CN = '一二三四五六七八九十';
  let n = 0;
  for (const s of secs) {
    n += 1;
    L.push(`## ${CN[n - 1]}、${s.title}`);
    L.push('');
    L.push(...s.lines);
  }

  L.push('---');
  L.push('');
  L.push(
    `<sub>本文档由 \`${p.id}_v${p.softwareVersion}.json\` 自动生成（发布站之接口契约：\`schemas/release-v1.schema.json\`）。</sub>`
  );
  L.push('');

  return L.join('\n');
}

/* ── 渲染：HTML（版本页）─────────────────────────────────────────────── */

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

/** 变体 → 显示名（同平台同架构之多种打包时以别之） */
const VARIANT_LABELS = {
  debug: '调试签名',
  simulator: '模拟器包',
  'darwin-arm64': 'macOS（Apple Silicon）',
  'darwin-x64': 'macOS（Intel）',
  'linux-x64': 'Linux（x64）',
  'windows-x64': 'Windows（x64）',
};
function variantLabel(key) {
  return key ? (VARIANT_LABELS[key] ?? key) : '';
}

/**
 * 产品 → 品牌与页名之标签
 *
 * ⚠ **两产品互链** —— 页脚恒列二者（读者自任一页可至另一页）。
 */
const SITE_PAGES = {
  yuezang: { brand: '阅藏', projectLabel: '阅藏 · 版本页' },
  chanxiu: { brand: '禅修', projectLabel: '禅修 · 版本页' },
};

/** 站内诸页（自落地首页出发） */
const SITE_HOME = 'index.html';

/** 站点之正式域名（站内绝对 URL 之识别） */
const SITE_ORIGIN = 'https://www.yuezangjing.com';

/** 站点图标（与站内诸页同一形制：圆相闭环 ＋ 阅字） */
const FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 412 412'%3E%3Crect width='412' height='412' rx='74' fill='%232c3137'/%3E%3Ccircle cx='206' cy='206' r='153' fill='none' stroke='%2368d8c0' stroke-width='10'/%3E%3Ccircle cx='206' cy='206' r='121' fill='none' stroke='%233fa995' stroke-width='3.5'/%3E%3Ctext x='206' y='206' font-size='100' text-anchor='middle' dominant-baseline='central' fill='%2368d8c0' font-family='PingFang SC,Microsoft YaHei,Noto Sans CJK SC,sans-serif'%3E阅%3C/text%3E%3C/svg%3E";

/**
 * 站内绝对 URL → 站内相对路径
 *
 * · `https://www.yuezangjing.com/` → 落地首页；
 * · 已废之产品页（`yuezang.html`／`chanxiu.html`）→ 其**最新版本页**；
 * · 其余站内页（隐私政策、许可与授权）→ 原路径。
 */
function siteUrl(url, latest = {}) {
  if (typeof url !== 'string') return url;
  if (!url.startsWith(SITE_ORIGIN)) return url;
  const path = url.slice(SITE_ORIGIN.length).replace(/^\/+/, '');
  if (!path || path === 'index.html') return 'index.html';
  const m = path.match(/^(yuezang|chanxiu)\.html$/);
  if (m && latest[m[1]]) return `releases/${m[1]}_v${latest[m[1]]}.html`;
  return path;
}

/** 简易行内标记（**粗体**、`代码`）—— 转 HTML */
function inlineMd(text) {
  return escapeHtml(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

/**
 * 版本页之 HTML —— **由 release json 渲染生成**
 *
 * 即产品之**版本页**（原项目页）：安装包（依浏览器识别本机系统直呈）、下载渠道、
 * 应用市场、应用截图、项目简介、本次更新、藏经概要、安装须知、上架素材、
 * 版权与开发者声明、项目信息 —— 一切皆取自 json。
 *
 * · 样式：**站内之 `css/style.css`**（墨夜／素白双主题、页首页脚皆复用站内者）；
 * · 结构：`site-header`（品牌 ＋ 一级菜单）／`container`／`hero`／`section`／
 *   `feature-list`／`market-list`／`pkg-table`／`change-list`／`stats-grid`／
 *   `doc-table`／`mat-list`／`site-footer`；
 * · 一级菜单恒为「首页 ＋ 本页正文各栏目」—— 各栏目随 json 之有无而增减。
 *
 * ⚠ **页面于 `releases/` 内** —— 故站内诸资源皆为 `../` 之相对路径。
 */
export function renderHtml(meta, ctx = {}) {
  const shotPath = ctx.shotPath ?? ((u) => u);
  const rel = ctx.rel ?? ((u) => u);
  /** 各产品之最新版本号 —— { yuezang: '1.0.4', chanxiu: '0.1.1' } */
  const latest = ctx.latest ?? {};
  const p = meta.product;
  const r = meta.release;
  const k = meta.links;
  const dl = meta.downloads ?? [];
  const pkg = meta.packages ?? [];
  const shots = meta.screenshots ?? [];
  const canon = meta.canon;
  const site = SITE_PAGES[p.id] ?? { brand: p.name, projectLabel: `${p.name} · 版本页` };
  const otherId = p.id === 'yuezang' ? 'chanxiu' : 'yuezang';
  const otherBrand = SITE_PAGES[otherId]?.brand ?? '另一项目';
  const otherPage = latest[otherId] ? `releases/${otherId}_v${latest[otherId]}.html` : 'index.html';
  const mdName = ctx.mdName ?? `${p.id}_v${p.softwareVersion}.md`;
  const E = escapeHtml;

  /** 站内链接 → 相对路径（站内绝对 URL 亦然） */
  const link = (url) => rel(siteUrl(url, latest));

  /** 站内链接之显示文本（映射后之路径；官网则仍显其正式地址） */
  const disp = (url) => {
    const mapped = siteUrl(url, latest);
    return mapped === 'index.html' ? url : link(url);
  };

  const shaOf = (c) =>
    c.checksums?.find((x) => /^[A-Fa-f0-9]{64}$/.test(x.checksumValue || ''))?.checksumValue ?? '';

  /** 应用市场别为一节；其余为下载渠道 */
  const marketDl = dl.filter((d) => d.category === 'appmarket');
  const mainDl = dl.find((d) => d.category === 'github') ?? dl.find((d) => d.category === 'baidu') ?? dl[0];
  const altDl = dl.find((d) => d.category === 'baidu') ?? dl.find((d) => d.category === 'official');
  const otherDl = dl.filter((d) => d.category !== 'appmarket');

  /** 有原生桌面版者，方设「为当前系统安装」 */
  const hasNative = pkg.some((c) => c.platform === 'macos' || c.platform === 'windows');

  /* 章节（id 与标签）—— 一级菜单依此 */
  const secs = [];
  const section = (id, label, eyebrow, title, lede, body) => {
    const L = [];
    L.push(`  <section id="${id}" class="section">`);
    L.push('    <div class="section-head">');
    L.push(`      <p class="eyebrow">${E(eyebrow)}</p>`);
    L.push(`      <h2>${E(title)}</h2>`);
    if (lede) L.push(`      <p class="lede">${lede}</p>`);
    L.push('    </div>');
    for (const line of body) L.push(line);
    L.push('  </section>');
    secs.push({ id, label });
    return L;
  };

  const H = [];

  /* ── 一、项目简介 ───────────────────────────────────── */
  {
    const introParas = paragraphs(p.description);
    const body = [];
    if (introParas.length > 1) {
      body.push('    <div class="canon-prose">');
      for (const para of introParas.slice(1)) body.push(`      <p>${E(para)}</p>`);
      body.push('    </div>');
    }
    if (p.operatingSystem?.length) {
      body.push(
        `    <p class="sys-alt"><strong>支持平台：</strong>${E(p.operatingSystem.join('、'))}</p>`
      );
    }
    if (p.featureList?.length) {
      body.push('    <div class="feature-list">');
      for (const f of p.featureList) {
        const [title, ...rest] = f.split('——').map((x) => x.trim());
        const desc = rest.join('——');
        body.push(`      <div class="feature"><h3>${E(title)}</h3>${desc ? `<p>${E(desc)}</p>` : ''}</div>`);
      }
      body.push('    </div>');
    }
    H.push(
      ...section(
        'intro',
        '项目简介',
        'ABOUT THE PROJECT',
        '项目简介',
        introParas[0] ? E(introParas[0]) : '',
        body
      )
    );
  }

  /* ── 二、应用截图 ───────────────────────────────────── */
  if (shots.length) {
    const body = [];
    const wide = shots.length <= 2;
    body.push(`    <figure class="preview-grid${wide ? '' : ' shots-grid'}">`);
    for (const s of shots) {
      body.push('      <figure class="preview">');
      body.push(
        `        <img src="${E(shotPath(s.contentUrl))}" alt="${E(s.name)}" loading="lazy">`
      );
      if (s.caption) body.push(`        <figcaption>${E(s.caption)}</figcaption>`);
      body.push('      </figure>');
    }
    body.push('    </figure>');
    H.push(...section('shots', '应用截图', 'SCREENSHOTS', '应用截图', '', body));
  }

  /* ── 三、为当前系统安装 ─────────────────────────────── */
  if (hasNative) {
    const body = [];
    body.push('    <div id="sys-card" class="sys-card" aria-live="polite">');
    body.push('      <p class="loading">正在识别系统…</p>');
    body.push('    </div>');
    const baidu = dl.find((d) => d.category === 'baidu');
    if (baidu) {
      body.push(
        `    <p class="sys-alt">直链之外，亦可自「${E(baidu.label)}」取得全量安装包 —— 见下方「下载渠道」一节。</p>`
      );
    }
    if (meta.installNotes?.length) {
      body.push('    <p class="sys-alt">安装之须知（系统要求、校验之法）见下方「安装须知」一节。</p>');
    }
    H.push(
      ...section(
        'install',
        '为当前系统安装',
        'INSTALL FOR YOUR SYSTEM',
        '为当前系统安装',
        '本页依浏览器之系统信息自动识别，择取相应之安装包。完全离线使用 —— 不联网、不上传、不追踪。',
        body
      )
    );
  }

  /* ── 四、全部安装包 ─────────────────────────────────── */
  if (pkg.length) {
    const body = [];
    body.push('    <div class="pkg-table-wrap">');
    body.push('      <table class="pkg-table">');
    body.push(
      '        <thead><tr><th>平台</th><th>架构</th><th>文件</th><th>体积</th><th>SHA-256</th><th></th></tr></thead>'
    );
    body.push('        <tbody>');
    for (const c of pkg) {
      const sha = shaOf(c);
      body.push('          <tr>');
      body.push(
        `            <td class="plat">${E(platformLabel(c.platform))}${c.variant ? ` · ${E(variantLabel(c.variant))}` : ''}</td>`
      );
      body.push(`            <td class="arch">${E(c.arch ?? '')}</td>`);
      body.push(
        `            <td class="fname"><a href="${E(c.downloadLocation)}" title="SHA-256 ${E(sha)}">${E(c.name)}</a></td>`
      );
      body.push(`            <td class="size">${E(fmtSize(c.size))}</td>`);
      body.push(`            <td class="sha" title="${E(sha)}">${E(sha)}</td>`);
      body.push('            <td class="act">');
      body.push(
        `              <button class="btn-ghost" type="button" data-copy="${E(sha)}">复制校验值</button>`
      );
      body.push(
        `              <a class="btn-ghost" href="${E(c.downloadLocation)}" target="_blank" rel="noopener">下载</a>`
      );
      body.push('            </td>');
      body.push('          </tr>');
    }
    body.push('        </tbody>');
    body.push('      </table>');
    body.push('    </div>');
    body.push(
      '    <p class="pkg-note">校验值（SHA-256）取自 GitHub Release 资产之 <code>digest</code> 字段 —— 即发布时所上传者，与读者下载所得一致。</p>'
    );
    H.push(
      ...section(
        'packages',
        '全部安装包',
        'ALL RELEASE PACKAGES',
        '全部安装包',
        `本版本全部发行件（${E(r.tag)}），下载后请核其校验值。`,
        body
      )
    );
  }

  /* ── 五、下载渠道 ───────────────────────────────────── */
  if (otherDl.length) {
    const body = [];
    body.push('    <div class="market-list">');
    for (const d of otherDl) {
      body.push('      <div class="market">');
      body.push('        <div class="market-main">');
      body.push(`          <p class="market-title">${E(d.label)}</p>`);
      if (d.note) body.push(`          <p class="market-desc">${E(d.note)}</p>`);
      body.push(`          <p class="market-url">${E(disp(d.url))}</p>`);
      body.push('        </div>');
      body.push('        <div class="market-act">');
      body.push(
        `          <a class="btn-ghost" href="${E(link(d.url))}" target="_blank" rel="noopener">打开</a>`
      );
      if (d.code) {
        body.push(
          `          <button class="btn-ghost" type="button" data-copy="${E(d.code)}">复制提取码</button>`
        );
      }
      body.push('        </div>');
      body.push('      </div>');
    }
    body.push('    </div>');
    H.push(
      ...section(
        'download',
        '下载渠道',
        'DOWNLOAD CHANNELS',
        '下载渠道',
        '直链之外，亦有网盘与官方入口。',
        body
      )
    );
  }

  /* ── 六、应用市场 ───────────────────────────────────── */
  if (marketDl.length) {
    const body = [];
    body.push('    <div class="market-list">');
    for (const d of marketDl) {
      body.push('      <div class="market">');
      body.push('        <div class="market-main">');
      body.push(`          <p class="market-title">${E(d.label)}</p>`);
      if (d.note) body.push(`          <p class="market-desc">${E(d.note)}</p>`);
      body.push(`          <p class="market-url">${E(disp(d.url))}</p>`);
      body.push('        </div>');
      body.push('        <div class="market-act">');
      body.push(
        `          <a class="btn-ghost" href="${E(link(d.url))}" target="_blank" rel="noopener">打开</a>`
      );
      body.push('        </div>');
      body.push('      </div>');
    }
    body.push('    </div>');
    H.push(
      ...section(
        'markets',
        '应用市场',
        'APP STORES',
        '应用市场',
        '同一安装包、同一签名，版本或稍迟于本版。',
        body
      )
    );
  }

  /* ── 七、本次更新 ───────────────────────────────────── */
  if (r.releaseNotes?.length) {
    const body = [];
    body.push('    <div class="change-list">');
    for (const note of r.releaseNotes) {
      body.push('      <div class="change">');
      body.push(`        <h3>${E(note)}</h3>`);
      body.push('      </div>');
    }
    body.push('    </div>');
    H.push(
      ...section(
        'changes',
        '本次更新',
        "WHAT'S NEW",
        '本次更新',
        `${E(p.name)} ${E(r.tag)} 之要者 —— 详目见<a href="${E(mdName)}">发行说明（Markdown）</a>；变更记录见 <a href="${E(k.changelog ?? '#')}">CHANGELOG</a>。`,
        body
      )
    );
  }

  /* ── 八、藏经概要 ───────────────────────────────────── */
  {
    const body = [];
    body.push('    <div class="canon-prose">');
    for (const para of paragraphs(canon.summary)) body.push(`      <p>${E(para)}</p>`);
    body.push('    </div>');
    if (canon.totals) {
      const t = canon.totals;
      const labels = canon.statLabels ?? {};
      const cells = [
        ['works', '篇目'],
        ['files', '分档文件'],
        ['volumes', '卷'],
        ['characters', '字数'],
        ['divisions', '部类'],
        ['canons', '藏经种数'],
      ].filter(([key]) => t[key] != null);
      body.push('    <div class="stats-grid cols-2">');
      for (const [key, fallback] of cells) {
        const num = key === 'characters' ? t[key].toLocaleString('en-US') : t[key];
        body.push(
          `      <div class="stat"><p class="stat-num">${E(num)}</p><p class="stat-label">${E(labels[key] ?? fallback)}</p></div>`
        );
      }
      body.push('    </div>');
    }
    if (canon.divisions?.length) {
      body.push('    <div class="divisions">');
      body.push('      <p class="divisions-title">部类一览</p>');
      body.push(
        `      <p class="divisions-list">${E(canon.divisions.map((d) => d.name).join(' · '))}</p>`
      );
      body.push('    </div>');
      body.push('    <table class="doc-table">');
      body.push('      <thead><tr><th>部类</th><th>篇目</th></tr></thead>');
      body.push('      <tbody>');
      for (const d of canon.divisions) {
        body.push(`        <tr><td>${E(d.name)}</td><td>${E(d.works)}</td></tr>`);
      }
      body.push('      </tbody>');
      body.push('    </table>');
    }
    if (canon.canons?.length) {
      body.push('    <table class="doc-table">');
      body.push('      <thead><tr><th>藏经码</th><th>藏经</th><th>篇目</th></tr></thead>');
      body.push('      <tbody>');
      for (const c of canon.canons) {
        body.push(`        <tr><td>${E(c.code)}</td><td>${E(c.name)}</td><td>${E(c.works)}</td></tr>`);
      }
      body.push('      </tbody>');
      body.push('    </table>');
    }
    if (canon.figure) {
      body.push('    <figure class="lineage">');
      body.push(
        `      <img src="${E(shotPath(canon.figure))}" alt="${E(canon.name)}脉络图" loading="lazy">`
      );
      body.push('    </figure>');
    }
    H.push(
      ...section(
        'canon',
        `${canon.name}概要`,
        'CANON',
        `${canon.name}概要`,
        '',
        body
      )
    );
  }

  /* ── 九、安装须知 ───────────────────────────────────── */
  if (meta.installNotes?.length) {
    const body = [];
    body.push('    <div class="canon-prose">');
    for (const note of meta.installNotes) body.push(`      <p>${inlineMd(note)}</p>`);
    body.push('    </div>');
    H.push(
      ...section(
        'install-notes',
        '安装须知',
        'BEFORE YOU INSTALL',
        '安装须知',
        '',
        body
      )
    );
  }

  /* ── 十、上架素材 ───────────────────────────────────── */
  if (meta.materials?.length) {
    const body = [];
    body.push('    <div class="mat-list">');
    for (const m of meta.materials) {
      body.push('      <div class="mat-row">');
      body.push('        <div class="mat-main">');
      body.push(`          <p class="mat-title">${E(m.label)}</p>`);
      if (m.desc) body.push(`          <p class="mat-desc">${inlineMd(m.desc)}</p>`);
      body.push('        </div>');
      body.push('        <div class="mat-act">');
      for (const l of m.links ?? []) {
        body.push(
          `          <a class="btn-ghost" href="${E(l.url)}" target="_blank" rel="noopener">${E(l.label)}</a>`
        );
      }
      body.push('        </div>');
      body.push('      </div>');
    }
    body.push('    </div>');
    H.push(
      ...section(
        'materials',
        '上架素材',
        'STORE MATERIALS',
        '上架素材',
        '应用商店之 logo、截图、文案与上传指引，皆随本版 Release 一并发布，可径取。',
        body
      )
    );
  }

  /* ── 十一、版权声明 ─────────────────────────────────── */
  {
    const body = [];
    body.push('    <div class="canon-prose">');
    for (const para of meta.legal.copyright) body.push(`      <p>${E(para)}</p>`);
    body.push('    </div>');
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
      body.push('    <table class="doc-table">');
      body.push('      <tbody>');
      for (const [label, text, url] of licRows) {
        body.push(
          `        <tr><th>${E(label)}</th><td>${E(text)}${url ? ` —— <a href="${E(url)}">${E(url)}</a>` : ''}</td></tr>`
        );
      }
      body.push('      </tbody>');
      body.push('    </table>');
    }
    H.push(
      ...section(
        'legal',
        '版权声明',
        'COPYRIGHT & LICENSE',
        '版权声明',
        '',
        body
      )
    );
  }

  /* ── 十二、开发者声明 ───────────────────────────────── */
  {
    const body = [];
    body.push('    <div class="canon-prose">');
    for (const para of meta.legal.developerStatement) body.push(`      <p>${E(para)}</p>`);
    body.push('    </div>');
    H.push(
      ...section(
        'developer',
        '开发者声明',
        "DEVELOPER'S STATEMENT",
        '开发者声明',
        '',
        body
      )
    );
  }

  /* ── 十三、项目信息 ─────────────────────────────────── */
  {
    const body = [];
    body.push('    <table class="doc-table">');
    body.push('      <tbody>');
    body.push(
      `        <tr><th>官网</th><td><a href="${E(link(k.officialWebsite))}">${E(disp(k.officialWebsite))}</a></td></tr>`
    );
    if (k.github?.url) {
      body.push(
        `        <tr><th>GitHub</th><td><a href="${E(k.github.url)}" target="_blank" rel="noopener">${E(k.github.label ?? '项目仓库')}</a></td></tr>`
      );
    }
    if (k.wechatOfficialAccount) {
      const w = k.wechatOfficialAccount;
      body.push(
        `        <tr><th>微信公共号</th><td>${E(w.name)}${w.id ? `（${E(w.id)}）` : ''}${w.note ? ` —— ${E(w.note)}` : ''}</td></tr>`
      );
    }
    if (k.changelog) {
      body.push(
        `        <tr><th>变更记录</th><td><a href="${E(k.changelog)}" target="_blank" rel="noopener">${E(k.changelog)}</a></td></tr>`
      );
    }
    if (k.support?.email) {
      body.push(
        `        <tr><th>联系</th><td><a href="mailto:${E(k.support.email)}">${E(k.support.email)}</a>${k.support.note ? ` —— ${E(k.support.note)}` : ''}</td></tr>`
      );
    }
    for (const a of k.additional ?? []) {
      body.push(
        `        <tr><th>${E(a.label)}</th><td><a href="${E(link(a.url))}">${E(disp(a.url))}</a>${a.note ? ` —— ${E(a.note)}` : ''}</td></tr>`
      );
    }
    body.push('      </tbody>');
    body.push('    </table>');
    body.push(
      `    <p class="pkg-note">本页由 <code>${E(p.id)}_v${E(p.softwareVersion)}.json</code> 自动生成（发布站之接口契约：<code>schemas/release-v1.schema.json</code>）。</p>`
    );
    H.push(
      ...section(
        'info',
        '项目信息',
        'MORE',
        '项目信息',
        '',
        body
      )
    );
  }

  /* ── 页首、页尾（须于章节既备之后，方能列其菜单）────────── */
  const O = [];
  O.push('<!DOCTYPE html>');
  O.push(`<html lang="${E(p.inLanguage ?? 'zh-CN')}" data-theme="ink">`);
  O.push('<head>');
  O.push('<meta charset="UTF-8">');
  O.push('<meta name="viewport" content="width=device-width, initial-scale=1.0">');
  O.push(`<title>${E(p.name)} ${E(r.tag)} · 版本页</title>`);
  O.push(
    `<meta name="description" content="${E(`${p.name} ${r.tag} —— ${p.tagline ?? ''}`)}">`
  );
  O.push(`<link rel="stylesheet" href="${E(rel('css/style.css'))}">`);
  O.push(`<link rel="icon" href="${FAVICON}">`);
  O.push('</head>');
  O.push('<body>');

  O.push('<header class="site-header">');
  O.push('  <div class="container header-inner">');
  O.push('    <div class="brand">');
  O.push(`      <span class="brand-name">${E(site.brand)}</span>`);
  O.push('      <span class="brand-sep"></span>');
  O.push('      <span class="brand-sub">版本页</span>');
  O.push(`      <span class="ver-badge">${E(r.tag)}</span>`);
  O.push('    </div>');
  O.push('    <nav class="site-nav">');
  O.push(`      <a href="${E(rel(SITE_HOME))}">首页</a>`);
  for (const s of secs) O.push(`      <a href="#${s.id}">${E(s.label)}</a>`);
  O.push('    </nav>');
  O.push('  </div>');
  O.push('</header>');

  O.push('<main class="container">');

  O.push('  <section class="hero">');
  O.push(`    <p class="eyebrow">RELEASE · ${E(r.tag)}</p>`);
  if (p.icon) {
    O.push(
      `    <img class="app-icon" src="${E(shotPath(p.icon))}" alt="${E(p.name)} 应用图标" width="96" height="96">`
    );
  }
  O.push(`    <h1 class="hero-title">${E(p.name)}<span class="hero-ver">${E(r.tag)}</span></h1>`);
  O.push(`    <p class="hero-lede">${E(p.tagline ?? '')}</p>`);
  if (mainDl) {
    O.push('    <div class="hero-cta">');
    O.push(
      `      <a class="btn" href="${E(link(mainDl.url))}" target="_blank" rel="noopener">${E(mainDl.label)}</a>`
    );
    if (altDl) {
      O.push(
        `      <a class="btn-ghost" href="${E(link(altDl.url))}" target="_blank" rel="noopener">${E(altDl.label)}</a>`
      );
    }
    O.push('    </div>');
  }
  O.push('  </section>');

  for (const line of H) O.push(line);

  O.push('</main>');

  O.push('<footer class="site-footer">');
  O.push('  <div class="container">');
  O.push(
    `    <p>${E(`${p.name} ${r.tag} · ${p.tagline ?? ''} · 完全离线 · 不联网 不上传 不追踪`)}</p>`
  );
  O.push('    <p class="footer-links">');
  O.push(`      <a href="${E(rel(SITE_HOME))}">首页</a> ·`);
  O.push(`      <a href="${E(rel(otherPage))}">${E(otherBrand)} · 版本页</a> ·`);
  O.push(`      <a href="${E(rel('privacy.html'))}">隐私政策</a> ·`);
  O.push(`      <a href="${E(rel('copyright.html'))}">许可与授权</a>`);
  if (k.github?.url) {
    O.push(` ·\n      <a href="${E(k.github.url)}" target="_blank" rel="noopener">源码仓库</a>`);
  }
  O.push('    </p>');
  if (k.support?.email) {
    O.push(
      `    <p class="footer-publisher">发布方：${E(p.author?.name ?? '传魁居士')} · <a href="mailto:${E(k.support.email)}">${E(k.support.email)}</a></p>`
    );
  }
  O.push(`    <p class="footer-sub">${E(p.name)} · ${E(p.tagline ?? '')}</p>`);
  O.push('  </div>');
  O.push('</footer>');

  O.push('<noscript>');
  O.push(
    '  <div class="noscript">本页之系统识别需启用 JavaScript —— 安装包之清单、体积与校验值皆已列于「全部安装包」一节，无需亦可下载。</div>'
  );
  O.push('</noscript>');

  /* 清单内联（安装包之数据源 —— 即本页之 json，非全站之最新清单） */
  const manifest = {
    version: p.softwareVersion,
    packages: pkg.map((c) => ({
      platform: c.platform,
      arch: c.arch ?? '',
      variant: c.variant ?? '',
      version: c.versionInfo ?? p.softwareVersion,
      ext: c.extension ?? '',
      name: c.name,
      size: c.size,
      sha256: shaOf(c),
      path: c.downloadLocation,
    })),
  };
  O.push(`<script>window.VERSION_MANIFEST = ${JSON.stringify(manifest)};</script>`);
  O.push(`<script>window.VERSION_JSON = "${E(ctx.jsonName ?? `${p.id}_v${p.softwareVersion}.json`)}";</script>`);
  O.push(`<script src="${E(rel('js/version-page.js'))}"></script>`);
  O.push('</body></html>');
  O.push('');

  return O.join('\n');
}

/* ── 主流程 ─────────────────────────────────────────────────────────── */

/**
 * 各产品之最新版本号 —— { yuezang: '1.0.4', chanxiu: '0.1.1' }
 *
 * 自 `releases/` 下诸 release json 取之（版本号按数值比较，取其大者）；
 * 页面之互链与「已废产品页 → 最新版本页」之映射皆依此。
 */
export async function latestVersions(root = siteRoot) {
  const dir = path.join(root, 'releases');
  const latest = {};
  if (!existsSync(dir)) return latest;
  for (const f of (await readdir(dir)).filter((x) => x.endsWith('.json')).sort()) {
    try {
      const meta = JSON.parse(await readFile(path.join(dir, f), 'utf8'));
      const id = meta.product?.id;
      const v = meta.product?.softwareVersion;
      if (!id || !v) continue;
      const cur = latest[id];
      if (!cur || v.localeCompare(cur, undefined, { numeric: true }) > 0) latest[id] = v;
    } catch {
      /* 坏档者略过（校验在生成时另行报错） */
    }
  }
  return latest;
}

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
    let abs = path.resolve(root, target);
    /* 资源移入 `public/` 后，旧之根相对路径仍可用（兼容未更新之产品元数据） */
    if (!existsSync(abs)) {
      const underPublic = path.resolve(root, 'public', target);
      if (existsSync(underPublic)) abs = underPublic;
    }
    const rel = path.relative(path.dirname(outFile), abs);
    return rel.split(path.sep).join('/');
  };
}

/**
 * 生成一产品一版本之文档（Markdown 与／或 HTML）
 *
 * @returns {{md: string|null, html: string|null, base: string}}
 */
export function generate(
  meta,
  { outDir, root = siteRoot, format = 'both', latest = {} } = {}
) {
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
      latest,
      mdName: `${base}.md`,
    });
  }
  return out;
}

async function main() {
  const root = path.resolve(siteRootArg || siteRoot);
  const latest = await latestVersions(root);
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
    const out = generate(meta, { outDir, root, format: formatArg, latest });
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
