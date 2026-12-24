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
    totals: { works: 4745, files: 24719, divisions: 27, canons: 20 },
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

test('HTML 渲染：双主题与各节俱在', () => {
  const html = renderHtml(META);
  assert.match(html, /^<!doctype html>/);
  assert.match(html, /data-theme="ink"/);
  assert.match(html, /<h2>三、下载<\/h2>/);
  assert.match(html, /pan\.baidu\.com/);
  assert.match(html, /<img src="public\/preview-home\.jpg"/);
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
  assert.ok(out.html.includes('<h1>阅藏 v1.0.5</h1>'));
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
