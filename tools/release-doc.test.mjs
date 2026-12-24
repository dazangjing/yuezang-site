/**
 * yuezang-site · 发行说明生成之测试
 *
 * 跑法：node --test tools/release-doc.test.mjs（亦含于 `npm test`）
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateMeta, renderMarkdown, renderHtml, generate, fmtSize, fmtDate } from './release-doc.mjs';

/** 一份完整之 release json（契约见 schemas/release-v1.schema.json） */
const META = {
  $schema: 'https://www.yuezangjing.com/schemas/release-v1.schema.json',
  schemaVersion: '1.0.0',
  generatedAt: '2026-12-24T07:00:00.000Z',
  product: {
    id: 'yuezang',
    name: '阅藏',
    tagline: '完全公开的中文简体佛学阅读软件',
    url: 'https://www.yuezangjing.com/',
    description: '第一段介绍。\n\n第二段介绍。',
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: ['macOS 11+', 'Android 8+'],
    softwareVersion: '1.0.5',
    versionCode: 6,
    author: { name: 'Shijinkui', email: 'yuezangjing@163.com' },
    license: 'MIT OR Apache-2.0',
    inLanguage: 'zh-CN',
    featureList: ['离线全文检索 —— 本地二进制倒排索引，全库检索 0–2 ms', '繁简三钮 —— 简体／繁體／对照'],
  },
  release: {
    name: '阅藏 v1.0.5',
    tag: 'v1.0.5',
    publishedAt: '2026-12-24T06:00:00.000Z',
    releaseNotes: ['新增甲项', '改进乙项'],
    copyright: 'Copyright © 2026 阅藏编委会',
  },
  packages: [
    {
      spdxId: 'SPDXRef-Package-sutra-macos-arm64-jk-v1.0.5',
      name: 'sutra-macos-arm64-jk-v1.0.5.dmg',
      versionInfo: '1.0.5',
      platform: 'macos',
      arch: 'arm64',
      extension: 'dmg',
      size: 769693519,
      checksums: [{ algorithm: 'SHA256', checksumValue: 'a'.repeat(64) }],
      downloadLocation: 'https://github.com/dazangjing/sutra-web/releases/download/v1.0.5/sutra-macos-arm64-jk-v1.0.5.dmg',
    },
  ],
  downloads: [
    {
      category: 'github',
      label: 'GitHub Releases',
      url: 'https://github.com/dazangjing/sutra-web/releases/tag/v1.0.5',
      note: '直链下载',
    },
    { category: 'baidu', label: '百度网盘', url: 'https://pan.baidu.com/s/x?pwd=dywe', note: '提取码 dywe' },
    { category: 'appmarket', label: 'ApkPure', url: 'https://apkpure.com/group/com.yuezangjing.read' },
  ],
  screenshots: [
    { name: '首页', caption: '阅藏之首页', contentUrl: 'public/preview-home.jpg', kind: 'home' },
    { name: '内容页', contentUrl: 'public/preview-reading.jpg', kind: 'content' },
  ],
  canon: {
    name: '大藏经',
    summary: '概要之文字。',
    totals: { works: 4745, files: 4745, volumes: 18161, characters: 232743071, divisions: 27, canons: 22 },
    statLabels: { works: '篇目', volumes: '卷', characters: '字', divisions: '部类', canons: '藏经种数', files: '分档文件' },
    divisions: [{ name: '阿含部', works: 9 }],
    canons: [{ code: 'T', name: '大正新修大藏经', works: 2431 }],
  },
  legal: {
    copyright: ['版权声明之一。'],
    developerStatement: ['开发者声明之一。'],
    license: { spdxId: 'MIT OR Apache-2.0', name: 'MIT 或 Apache-2.0（择一）' },
    corpusLicense: { spdxId: 'CC-BY-NC-SA-4.0', name: '知识共享 署名-非商业性使用-相同方式共享 4.0' },
    privacyPolicy: 'https://www.yuezangjing.com/privacy.html',
  },
  links: {
    officialWebsite: 'https://www.yuezangjing.com/',
    github: { label: '项目仓库', url: 'https://github.com/dazangjing/sutra-web' },
    wechatOfficialAccount: { name: '阅藏经', note: '更新通告与读者群' },
    changelog: 'https://github.com/dazangjing/sutra-web/blob/main/CHANGELOG.md',
    support: { email: 'yuezangjing@163.com' },
  },
};

test('契约校验：完整之 json 通过', () => {
  assert.deepEqual(validateMeta(META), []);
});

test('契约校验：缺必填项则报错', () => {
  const bad = structuredClone(META);
  delete bad.release.releaseNotes;
  delete bad.packages[0].checksums;
  bad.downloads[0].category = 'unknown';
  const errs = validateMeta(bad);
  assert.ok(errs.length >= 3, `应报三处，实报 ${errs.length}`);
  assert.ok(errs.some((e) => e.includes('release.releaseNotes')));
  assert.ok(errs.some((e) => e.includes('checksums')));
  assert.ok(errs.some((e) => e.includes('category')));
});

test('Markdown 渲染：各节俱在', () => {
  const md = renderMarkdown(META);
  assert.match(md, /^# 阅藏 v1\.0\.5/);
  assert.match(md, /## 一、项目简介/);
  assert.match(md, /## 三、下载/);
  assert.match(md, /## 四、本次更新/);
  assert.match(md, /## 五、大藏经概要/);
  assert.match(md, /## 六、版权声明/);
  assert.match(md, /## 七、开发者声明/);
  assert.match(md, /## 八、项目信息/);
  assert.match(md, /新增甲项/);
  assert.match(md, /百度网盘/);
  assert.match(md, /提取码 dywe/);
  assert.match(md, /4745/);
});

test('Markdown 渲染：截图路径依站点根解析', () => {
  const md = renderMarkdown(META, { shotPath: (u) => `../${u}` });
  assert.match(md, /!\[[^\]]*\]\(\.\.\/public\/preview-home\.jpg\)/);
});

test('HTML 渲染：与站内诸页同款布局与样式', () => {
  const html = renderHtml(META, { rel: (u) => `../${u}` });
  // 样式取站内之 style.css（非内联之另一套）
  assert.match(html, /<link rel="stylesheet" href="\.\.\/css\/style\.css">/);
  // 页首：品牌 ＋ 一级菜单
  assert.match(html, /<header class="site-header">/);
  assert.match(html, /<span class="brand-name">阅藏<\/span>/);
  assert.match(html, /<nav class="site-nav">/);
  // 首屏与节区（站内既有之类）
  assert.match(html, /<section class="hero">/);
  assert.match(html, /<h1 class="hero-title">阅藏<span class="hero-ver">v1\.0\.5<\/span><\/h1>/);
  assert.match(html, /<section id="intro" class="section">/);
  assert.match(html, /<p class="eyebrow">ABOUT THE PROJECT<\/p>/);
  assert.match(html, /<div class="feature-list">/);
  assert.match(html, /<div class="market-list">/);
  assert.match(html, /<table class="pkg-table">/);
  assert.match(html, /<div class="change-list">/);
  assert.match(html, /<div class="stats-grid cols-2">/);
  assert.match(html, /<table class="doc-table">/);
  assert.match(html, /<footer class="site-footer">/);
  // 主题恒为墨夜（与首页同；站内无主题切换钮）
  assert.match(html, /data-theme="ink"/);
  assert.ok(!html.includes('theme-btn'));
  // 统计项之显示名取自 release json（各产品自陈其名）
  assert.match(html, /<p class="stat-label">篇目<\/p>/);
});

test('HTML 渲染：一级菜单 = 首页 ＋ 本页正文各栏目', () => {
  const html = renderHtml(META, { rel: (u) => `../${u}`, latest: { chanxiu: '0.1.1' } });
  // 菜单之首为「首页」，其后为本页正文之栏目
  assert.match(html, /<nav class="site-nav">\s*<a href="\.\.\/index\.html">首页<\/a>/);
  for (const [href, label] of [
    ['#intro', '项目简介'],
    ['#shots', '应用截图'],
    ['#install', '为当前系统安装'],
    ['#packages', '全部安装包'],
    ['#download', '下载渠道'],
    ['#markets', '应用市场'],
    ['#changes', '本次更新'],
    ['#canon', '大藏经概要'],
    ['#legal', '版权声明'],
    ['#developer', '开发者声明'],
    ['#info', '项目信息'],
  ]) {
    assert.match(html, new RegExp(`<a href="${href}">${label}</a>`));
  }
  // 菜单中不列法定页与另一产品（皆移至页脚）
  assert.ok(!/<nav class="site-nav">[\s\S]*?(隐私政策|许可与授权|禅修 App)<\/a>[\s\S]*?<\/nav>/.test(html));
  // 页脚：两项目互链 ＋ 法定页
  assert.match(html, /<a href="\.\.\/releases\/chanxiu_v0\.1\.1\.html">禅修 · 版本页<\/a>/);
  assert.match(html, /<a href="\.\.\/privacy\.html">隐私政策<\/a>/);
  assert.match(html, /<a href="\.\.\/copyright\.html">许可与授权<\/a>/);
});

test('HTML 渲染：版本页 —— 系统识别卡片、清单内联与正式链接', () => {
  const html = renderHtml(META, { rel: (u) => `../${u}` });
  // 「为当前系统安装」—— 依浏览器识别本机系统，直呈相应安装包
  assert.match(html, /<div id="sys-card" class="sys-card"/);
  assert.match(html, /<script src="\.\.\/js\/version-page\.js"><\/script>/);
  // 清单内联（数据源即本页之 json）
  assert.match(html, /window\.VERSION_MANIFEST = \{/);
  assert.match(html, /window\.VERSION_JSON = "yuezang_v1\.0\.5\.json"/);
  // 下载地址取正式链接（GitHub Releases 直链），非本地路径
  assert.match(html, /https:\/\/github\.com\/dazangjing\/sutra-web\/releases\/download\/v1\.0\.5\/sutra-macos-arm64-jk-v1\.0\.5\.dmg/);
  assert.ok(!html.includes('href="packages/'));
});

test('HTML 渲染：安装须知与上架素材（json 有则渲染之）', () => {
  const rich = structuredClone(META);
  rich.product.icon = 'public/yuezang-icon.png';
  rich.installNotes = ['**Windows 7：** 不可用。'];
  rich.materials = [
    { label: '应用图标', desc: '1024 与 512。', links: [{ label: '1024', url: 'https://example.com/i.png' }] },
  ];
  rich.canon.figure = 'public/sutra-lineage.webp';
  const html = renderHtml(rich, { rel: (u) => `../${u}` });
  assert.match(html, /<section id="install-notes" class="section">/);
  assert.match(html, /<strong>Windows 7：<\/strong>/);
  assert.match(html, /<section id="materials" class="section">/);
  assert.match(html, /<p class="mat-title">应用图标<\/p>/);
  assert.match(html, /<a class="btn-ghost" href="https:\/\/example\.com\/i\.png"/);
  assert.match(html, /<figure class="lineage">/);
  assert.match(html, /src="public\/yuezang-icon\.png"/);
  // 一级菜单随之增列
  assert.match(html, /<a href="#install-notes">安装须知<\/a>/);
  assert.match(html, /<a href="#materials">上架素材<\/a>/);
});

test('站内绝对 URL 之映射：已废之产品页 → 最新版本页', () => {
  const html = renderHtml(META, {
    rel: (u) => `../${u}`,
    latest: { yuezang: '1.0.4', chanxiu: '0.1.1' },
  });
  // 禅修之发布页（已废之 yuezang/chanxiu.html）→ 其最新版本页
  assert.match(html, /releases\/chanxiu_v0\.1\.1\.html/);
  // 官网（站点根）→ 落地首页
  assert.match(html, /<a href="\.\.\/index\.html">https:\/\/www\.yuezangjing\.com\/<\/a>/);
});

test('HTML 之转义：尖括号不得泄漏', () => {
  const evil = structuredClone(META);
  evil.product.description = '<script>alert(1)</script>';
  const html = renderHtml(evil);
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.match(html, /&lt;script&gt;/);
});

test('generate：产出档名依产品与版本', () => {
  const out = generate(META, { outDir: '/tmp', format: 'both' });
  assert.equal(out.base, 'yuezang_v1.0.5');
  assert.ok(out.md.includes('# 阅藏 v1.0.5'));
  assert.ok(out.html.includes('<h1 class="hero-title">阅藏<span class="hero-ver">v1.0.5</span></h1>'));
});

test('generate：不合契约者抛错', () => {
  const bad = structuredClone(META);
  delete bad.links.github;
  assert.throws(() => generate(bad, { outDir: '/tmp' }), /不合契约/);
});

test('体积与日期之格式', () => {
  assert.equal(fmtSize(769693519), '769.7 MB');
  assert.equal(fmtSize(999), '999 B');
  assert.equal(fmtDate('2026-12-24T06:00:00.000Z'), '2026-12-24');
});
