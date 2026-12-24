/* 阅藏站 · 禅修发布页
 * 渲染禅修（cyber_chanxiu）之安装包清单 —— 数据自 GitHub Releases 生成
 * 之 `chanxiu-release.json`（或同源之 `chanxiu-release.js`）。
 */
(function () {
  'use strict';

  var PLAT = {
    web: 'Web（PWA）',
    desktop: '桌面',
    android: 'Android',
    ios: 'iOS',
  };
  var VARIANT = {
    'darwin-arm64': 'macOS（Apple Silicon）',
    'darwin-x64': 'macOS（Intel）',
    'linux-x64': 'Linux（x64）',
    'windows-x64': 'Windows（x64）',
    debug: '调试签名',
    simulator: '模拟器包',
  };
  var ALL_PLATFORMS = ['web', 'desktop', 'android', 'ios'];

  function humanSize(n) {
    if (n >= 1 << 30) return (n / (1 << 30)).toFixed(1) + ' GB';
    if (n >= 1 << 20) return (n / (1 << 20)).toFixed(1) + ' MB';
    return n + ' B';
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function copyButton(value) {
    var b = el('button', 'btn-ghost', '复制');
    b.addEventListener('click', function () {
      function done() {
        b.textContent = '已复制';
        setTimeout(function () { b.textContent = '复制'; }, 1600);
      }
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = value;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); done(); } catch (e) { /* 忽略 */ }
        document.body.removeChild(ta);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value).then(done).catch(fallback);
      } else {
        fallback();
      }
    });
    return b;
  }

  function variantLabel(pkg) {
    if (!pkg.variant) return '';
    var v = VARIANT[pkg.variant];
    return v ? ' · ' + v : ' · ' + pkg.variant;
  }

  function renderPackages(packages) {
    var wrap = document.getElementById('pkg-table-wrap');
    if (!wrap) return;
    wrap.textContent = '';

    if (!packages.length) {
      wrap.appendChild(el('p', 'loading', '尚无已发布之安装包。'));
      return;
    }

    var table = el('table', 'pkg-table');
    var thead = document.createElement('thead');
    thead.innerHTML =
      '<tr><th>平台</th><th>文件名</th><th>版本</th><th>SHA-256</th><th style="text-align:right">大小</th><th style="text-align:right">操作</th></tr>';
    table.appendChild(thead);

    var tbody = document.createElement('tbody');
    packages.forEach(function (p) {
      var tr = document.createElement('tr');
      tr.appendChild(el('td', 'plat', (PLAT[p.platform] || p.platform) + variantLabel(p)));

      var tdFile = el('td', 'fname');
      var a = document.createElement('a');
      a.href = p.path;
      a.title = 'SHA-256 ' + p.sha256;
      a.textContent = p.name;
      tdFile.appendChild(a);
      tr.appendChild(tdFile);

      tr.appendChild(el('td', '', 'v' + p.version));

      var tdSha = el('td', 'sha');
      tdSha.textContent = p.sha256;
      tdSha.title = p.sha256;
      tr.appendChild(tdSha);

      tr.appendChild(el('td', 'size', humanSize(p.size)));

      var tdAct = el('td', 'act');
      tdAct.appendChild(copyButton(p.sha256));
      tdAct.appendChild(document.createTextNode(' '));
      var dl = document.createElement('a');
      dl.className = 'btn-ghost';
      dl.href = p.path;
      dl.textContent = '下载';
      tdAct.appendChild(dl);
      tr.appendChild(tdAct);

      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);

    var present = {};
    packages.forEach(function (p) { present[p.platform] = 1; });
    var missing = ALL_PLATFORMS.filter(function (k) { return !present[k]; });
    if (missing.length) {
      var note = document.getElementById('pkg-note');
      if (note) {
        note.textContent = '以下平台尚未发布：' +
          missing.map(function (k) { return PLAT[k]; }).join('、') + '。';
      }
    }
  }

  function getManifest() {
    if (window.CHANXIU_MANIFEST) return Promise.resolve(window.CHANXIU_MANIFEST);
    return fetch('chanxiu-release.json', { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('chanxiu-release.json 载入失败（' + r.status + '）');
        return r.json();
      });
  }

  function init() {
    getManifest()
      .then(function (m) {
        var ver = document.getElementById('pkg-version');
        if (ver && m.version) ver.textContent = 'v' + m.version;
        if (m.version) {
          var badge = document.getElementById('ver-badge');
          if (badge) badge.textContent = 'v' + m.version;
          var hero = document.getElementById('hero-ver');
          if (hero) hero.textContent = 'v' + m.version;
          var dl = document.getElementById('hero-dl');
          if (dl) dl.textContent = '下载 v' + m.version;
        }
        renderPackages(m.packages || []);
      })
      .catch(function (err) {
        var box = document.getElementById('pkg-table-wrap');
        if (box) box.textContent = '清单载入失败：' + err.message +
          '（请先运行 node sync-release.mjs 生成清单）';
      });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})();
