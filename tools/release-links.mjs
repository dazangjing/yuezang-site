/**
 * yuezang-site · 发行说明链接之更新
 *
 * **单一真源** —— `sync-release.mjs` 与 `tools/site-links.test.mjs` 皆取之，
 * 勿于别处另写一份（两处实现易相左；曩者即因正则不容属性异序而失配）。
 *
 * 页面中之版本页与发行说明链接，以标记别之：
 *
 * · `data-release-of="<产品>"` —— 指向该产品之**版本页**（`releases/<产品>_v<版本>.html`）；
 * · `data-release-md-of="<产品>"` —— 指向发行说明之 **Markdown**；
 * · `data-release-path-of="<产品>"`／`data-release-md-path-of="<产品>"` ——
 *   显示用之路径文字。
 *
 * ⚠ **逐产品各行其是** —— 落地首页并载两产品之链接，故按标记之产品 id
 * 而非全页替换（否则一产品发版会改及另一产品之链接）。
 */

/**
 * 更新页面中之发行说明链接（按产品）
 *
 * @param {string} html 页面之 HTML
 * @param {string} productId 产品 id（`sutra` ／ `chanxiu`）
 * @param {string} base 发行说明之档名基（`yuezang_v1.0.4`）
 * @returns {string} 更新后之 HTML
 */
export function updateReleaseLinks(html, productId, base) {
  const htmlRel = `releases/${base}.html`;
  const mdRel = `releases/${base}.md`;
  // ⚠ 属性之序不拘（`<a class="…" href="…">`）—— 故以 `<a[^>]*href="` 配之
  const link = (attr) => new RegExp(`(<a[^>]*href=")[^"]*("[^>]*${attr}="${productId}")`, 'g');
  return html
    .replace(link('data-release-of'), `$1${htmlRel}$2`)
    .replace(link('data-release-md-of'), `$1${mdRel}$2`)
    .replace(new RegExp(`(data-release-path-of="${productId}">)[^<]*(</p>)`, 'g'), `$1${htmlRel}$2`)
    .replace(new RegExp(`(data-release-md-path-of="${productId}">)[^<]*(</p>)`, 'g'), `$1${mdRel}$2`);
}

/**
 * 更新落地首页之版本徽标（`data-version-of="<产品>"`）
 *
 * @param {string} html 页面之 HTML
 * @param {string} productId 产品 id
 * @param {string} version 版本号（不带 `v`）
 */
export function updateVersionBadge(html, productId, version) {
  return html.replace(
    new RegExp(`(data-version-of="${productId}">)[^<]*(</span>)`, 'g'),
    `$1v${version}$2`
  );
}
