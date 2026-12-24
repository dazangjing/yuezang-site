/**
 * yuezang-site · 站内链接之校验
 *
 * 站内页面重构（首页改为落地页、增项目页与发行说明）后，链接最易失效 ——
 * 故以本测试**逐页校之**：外链与锚点皆校验。
 *
 * 跑法：node --test tools/site-links.test.mjs（亦含于 `npm test`）
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { updateReleaseLinks } from './release-links.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..');

/** 站内诸页（外加 `releases/` 下之版本页） */
async function pages() {
  const base = ['index.html', 'privacy.html', 'copyright.html'];
  const dir = path.join(ROOT, 'releases');
  const docs = existsSync(dir)
    ? (await readdir(dir)).filter((f) => f.endsWith('.html')).map((f) => `releases/${f}`)
    : [];
  return [...base, ...docs];
}

/** 页面中之元素 id */
function idsOf(html) {
  return new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
}

/** 页面中之链接（href 与 src） */
function linksOf(html) {
  return [...html.matchAll(/\s(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
}

const EXTERNAL = /^(https?:|mailto:|data:|javascript:|#|\/)/;

test('站内链接无失效（逐页校之）', async () => {
  const files = await pages();
  const problems = [];
  for (const file of files) {
    const abs = path.join(ROOT, file);
    if (!existsSync(abs)) {
      problems.push(`${file} —— 页面不存在`);
      continue;
    }
    const html = await readFile(abs, 'utf8');
    const ownIds = idsOf(html);
    for (const link of linksOf(html)) {
      if (EXTERNAL.test(link)) continue;
      const [target, fragment] = link.split('#');
      const targetAbs = path.resolve(path.dirname(abs), target);
      if (!existsSync(targetAbs)) {
        problems.push(`${file} —— 链接指向不存在之档：${link}`);
        continue;
      }
      if (fragment) {
        const targetHtml = await readFile(targetAbs, 'utf8');
        if (!idsOf(targetHtml).has(fragment)) {
          problems.push(`${file} —— 链接之锚点不存在：${link}`);
        }
      }
    }
    // 页内锚点（`#xxx`）亦校
    for (const link of linksOf(html)) {
      if (!link.startsWith('#') || link === '#') continue;
      const frag = link.slice(1);
      if (!ownIds.has(frag)) problems.push(`${file} —— 页内锚点不存在：${link}`);
    }
  }
  assert.deepEqual(problems, [], `站内链接有失效者 ${problems.length} 处`);
});

test('一级菜单 = 首页 ＋ 本页正文各栏目（两项目页与落地页）', async () => {
  const files = ['index.html', ...(await pages()).filter((f) => f.startsWith('releases/'))];
  for (const file of files) {
    const html = await readFile(path.join(ROOT, file), 'utf8');
    const nav = html.match(/<nav class="site-nav">([\s\S]*?)<\/nav>/)?.[1] ?? '';
    const items = [...nav.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].map((m) => [m[1], m[2]]);
    assert.ok(items.length > 1, `${file} —— 一级菜单项过少`);
    // 首项恒为「首页」
    assert.equal(items[0][1], '首页', `${file} —— 一级菜单之首应为「首页」`);
    // 余项皆为本页之栏目（页内锚点）—— 另产品与法定页者不在菜单中
    for (const [href, label] of items.slice(1)) {
      assert.ok(href.startsWith('#'), `${file} —— 一级菜单之「${label}」应为页内锚点，实为 ${href}`);
    }
    // 页脚恒列两项目之互链与法定页
    const foot = html.match(/<footer class="site-footer">([\s\S]*?)<\/footer>/)?.[1] ?? '';
    assert.match(
      foot,
      /yuezang_v[\d.]+\.html|chanxiu_v[\d.]+\.html/,
      `${file} —— 页脚缺版本页之链接`
    );
    assert.match(foot, /privacy\.html/, `${file} —— 页脚缺隐私政策之链接`);
    assert.match(foot, /copyright\.html/, `${file} —— 页脚缺许可与授权之链接`);
  }
});

test('落地首页载两项目之 LOGO 与概要，且链接至两项目之版本页', async () => {
  const html = await readFile(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /<img class="app-icon" src="public\/yuezang-icon\.png"/);
  assert.match(html, /<img class="app-icon" src="public\/chanxiu-icon\.png"/);
  assert.match(html, /href="releases\/yuezang_v[\d.]+\.html"/);
  assert.match(html, /href="releases\/chanxiu_v[\d.]+\.html"/);
  // 开发者与联系、开源运作模式、欢迎加入
  assert.match(html, /id="developer"/);
  assert.match(html, /id="model"/);
  assert.match(html, /id="join"/);
  assert.match(html, /yuezangjing@163\.com/);
});

test('根目录无项目页（版本页皆在 releases/ 内，且与同版本之 md、json 并存）', async () => {
  for (const file of ['yuezang.html', 'chanxiu.html']) {
    assert.ok(!existsSync(path.join(ROOT, file)), `${file} —— 应已移入 releases/`);
  }
  const dir = path.join(ROOT, 'releases');
  const versions = (await readdir(dir)).filter((f) => f.endsWith('.html'));
  assert.ok(versions.length >= 2, 'releases/ 下当有两产品之版本页');
  for (const f of versions) {
    assert.match(f, /^(yuezang|chanxiu)_v\d+\.\d+\.\d+\.html$/, `版本页之档名不合：${f}`);
    const base = f.replace(/\.html$/, '');
    for (const ext of ['.md', '.json']) {
      assert.ok(existsSync(path.join(dir, base + ext)), `${base}${ext} —— 缺`);
    }
  }
});

test('发行说明链接随版本更新（逐产品，不误伤他者）', async () => {
  const html = await readFile(path.join(ROOT, 'index.html'), 'utf8');
  const updated = updateReleaseLinks(
    updateReleaseLinks(html, 'sutra', 'yuezang_v9.9.9'),
    'chanxiu',
    'chanxiu_v9.9.9'
  );
  assert.match(updated, /href="releases\/yuezang_v9\.9\.9\.html"[^>]*data-release-of="sutra"/);
  assert.match(updated, /href="releases\/chanxiu_v9\.9\.9\.html"[^>]*data-release-of="chanxiu"/);
  // 他产品之链接不受影响
  assert.match(updated, /href="releases\/chanxiu_v0\.1\.1\.html"[^>]*data-release-of="chanxiu"|href="releases\/chanxiu_v9\.9\.9\.html"/);
  // 属性之序不拘（`<a class="…" href="…">`）—— 曩者因之失配
  assert.ok(!updated.includes('href="releases/yuezang_v1.0.4.html" data-release-of="sutra"'));
});
