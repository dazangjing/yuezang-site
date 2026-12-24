/* 版本页（阅藏／禅修）· 页面之交互
 *
 * 一、依浏览器之系统信息（userAgent / platform / userAgentData）
 *    识别当前 OS 与架构，择取相应之安装包，直呈于「为当前系统安装」一节；
 * 二、复制校验值与提取码（凡带 `data-copy` 之按钮皆可）。
 *
 * ⚠ **清单之数据源为页面自身之 release json** —— 即同版本之正式元数据
 * （由版本页渲染时内联为 `window.VERSION_MANIFEST`；无内联者则取同目录之 json）。
 * 故旧版本页所列者，即该版本之正式发行件。
 */
(function () {
  'use strict';

  var PLAT = {
    macos: 'macOS',
    windows: 'Windows',
    android: 'Android',
    ios: 'iOS',
    ohos: '鸿蒙',
    web: 'Web（PWA）',
    desktop: '桌面',
  };
  var ARCH = {
    x64: 'x64（Intel）',
    arm64: 'arm64',
    universal: 'universal（不限架构）',
  };
  /* 变体包之标识（如调试签名、模拟器包、Windows「7 兼容包」） */
  var VARIANT = {
    win7: '7 兼容版',
    debug: '调试签名',
    simulator: '模拟器包',
  };
  var ALL_PLATFORMS = ['macos', 'windows', 'android', 'ios', 'ohos'];

  /* ── 系统识别 ─────────────────────────────────────────── */

  function macArch() {
    /* 现代 UA 不暴露 Apple Silicon 与否，用 User-Agent Client Hints 高熵值 */
    return (function () {
      var ud = navigator.userAgentData;
      if (ud && ud.getHighEntropyValues) {
        return ud
          .getHighEntropyValues(['architecture'])
          .then(function (r) {
            if (r && r.architecture === 'arm') return 'arm64';
            if (r && r.architecture === 'x86') return 'x64';
            return null;
          })
          .catch(function () { return null; });
      }
      return Promise.resolve(null);
    })();
  }

  function detectSystem() {
    var ua = navigator.userAgent || '';
    var plat = navigator.platform || '';
    var touch = navigator.maxTouchPoints || 0;

    /* 鸿蒙 UA 常带 "Android" 字样，须先判鸿蒙 */
    if (/harmonyos|openharmony/i.test(ua)) return Promise.resolve({ os: 'ohos', arch: 'universal' });
    if (/android/i.test(ua)) return Promise.resolve({ os: 'android', arch: 'universal' });
    if (/iphone|ipad|ipod/i.test(ua) || (plat === 'MacIntel' && touch > 1)) {
      return Promise.resolve({ os: 'ios', arch: 'arm64' });
    }
    if (/windows/i.test(ua)) {
      var warch = /arm64|aarch64/i.test(ua) ? 'arm64' : 'x64';
      /* Windows 7 / 8 / 8.1 之 UA 皆报「Windows NT 6.x」——
       * 若日后发布「7 兼容包」（内置固定版 WebView2 运行时），据此择取之 */
      var legacy = /Windows NT 6\.[01]/.test(ua);
      return Promise.resolve({ os: 'windows', arch: warch, legacy: legacy });
    }
    if (/macintosh|mac os x/i.test(ua) || /^mac/.test(plat)) {
      return macArch().then(function (arch) {
        return { os: 'macos', arch: arch }; /* arch 可能为 null（无法判定） */
      });
    }
    return Promise.resolve({ os: null, arch: null });
  }

  function sysLabel(sys) {
    if (!sys.os) return '未能识别之系统';
    var name = PLAT[sys.os] || sys.os;
    if (sys.os === 'macos') {
      if (sys.arch === 'arm64') return name + ' · Apple Silicon';
      if (sys.arch === 'x64') return name + ' · Intel';
      return name;
    }
    if (sys.arch && sys.arch !== 'universal') return name + ' · ' + ARCH[sys.arch];
    return name;
  }

  /* ── 清单匹配 ─────────────────────────────────────────── */

  function pickPackages(packages, sys) {
    var same = packages.filter(function (p) { return p.platform === sys.os; });
    if (!same.length) return { state: 'none', same: same };
    /* 旧版 Windows：择「7 兼容包」（内置固定版 WebView2 运行时） */
    if (sys.legacy) {
      var compat = same.filter(function (p) {
        return p.variant === 'win7' && (!sys.arch || p.arch === sys.arch);
      })[0];
      if (compat) return { state: 'match', pick: compat, same: same };
    }
    if (!sys.arch) {
      /* 架构未能判定：该平台仅有一款则予之（页面附提示），多款则列供择取 */
      if (same.length === 1) return { state: 'match', pick: same[0], same: same, archUnknown: true };
      return { state: 'arch-unknown', same: same };
    }
    /* 同架构者取标准包（无变体标识者）优先，变体包次之 */
    var exact = same.filter(function (p) { return p.arch === sys.arch && !p.variant; })[0];
    if (!exact) exact = same.filter(function (p) { return p.arch === sys.arch; })[0];
    if (exact) return { state: 'match', pick: exact, same: same };
    var universal = same.filter(function (p) { return p.arch === 'universal'; })[0];
    if (universal) return { state: 'match', pick: universal, same: same };
    return { state: 'arch-missing', same: same, want: sys.arch };
  }

  /* ── 渲染辅助 ─────────────────────────────────────────── */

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

  function variantLabel(pkg) {
    if (!pkg.variant) return '';
    var v = VARIANT[pkg.variant];
    return v ? ' · ' + v : ' · ' + pkg.variant;
  }

  function downloadLink(pkg, big) {
    var a = document.createElement('a');
    a.className = big ? 'btn' : 'btn-ghost';
    a.href = pkg.path;
    a.textContent = '下载 .' + pkg.ext;
    return a;
  }

  function pkgRowHtml(pkg) {
    var main = el('div', 'pkg-main');
    main.appendChild(el('p', 'pkg-file', pkg.name));
    var arch = pkg.arch && pkg.arch !== 'universal' ? ARCH[pkg.arch] || pkg.arch : '';
    main.appendChild(
      el(
        'p',
        'pkg-meta',
        (PLAT[pkg.platform] || pkg.platform) + variantLabel(pkg) +
          (arch ? ' · ' + arch : '') +
          ' · v' + pkg.version + ' · ' + humanSize(pkg.size)
      )
    );
    main.appendChild(el('p', 'pkg-sha', 'SHA-256  ' + pkg.sha256));

    var row = el('div', 'pkg-row');
    row.appendChild(main);
    row.appendChild(copyButton(pkg.sha256));
    row.appendChild(downloadLink(pkg, true));
    return row;
  }

  function copyButton(value) {
    var b = el('button', 'btn-ghost', '复制');
    b.type = 'button';
    b.setAttribute('data-copy', value);
    return b;
  }

  /* ── 「为当前系统安装」一节 ───────────────────────────── */

  function renderInstall(sys, packages) {
    var box = document.getElementById('sys-card');
    if (!box) return;
    box.textContent = '';

    var top = el('div', 'sys-top');
    top.appendChild(el('p', 'sys-detected', ''));
    top.firstChild.innerHTML = '检测到：<span class="os-name"></span>';
    top.firstChild.querySelector('.os-name').textContent = sysLabel(sys);
    if (sys.os === 'macos' && !sys.arch) {
      top.appendChild(el('span', 'sys-hint', '（浏览器未暴露架构信息，以下按 Apple Silicon 推荐）'));
    }
    box.appendChild(top);

    var res = pickPackages(packages, sys);

    if (res.state === 'match') {
      box.appendChild(pkgRowHtml(res.pick));
      if (sys.os === 'macos' && !sys.arch && res.same.length === 1) {
        box.appendChild(el('p', 'sys-warn',
          '本机架构未能判定；此安装包为 ' + ARCH[res.pick.arch] + ' 版，' +
          (res.pick.arch === 'arm64' ? '适用于 Apple Silicon 之 Mac。' : '适用于 Intel 之 Mac。')));
      }
    } else if (res.state === 'arch-missing') {
      box.appendChild(el('p', 'sys-warn',
        '本系统之架构为 ' + (ARCH[res.want] || res.want) + '，本版本暂未发布该架构之安装包。' +
        '当前 ' + PLAT[sys.os] + ' 可用版本：' + res.same.map(function (p) { return ARCH[p.arch]; }).join('、') + '。'));
      res.same.forEach(function (p) { box.appendChild(pkgRowHtml(p)); });
      box.appendChild(el('p', 'sys-alt', '或前往下方「全部安装包」择取。'));
    } else if (res.state === 'arch-unknown') {
      box.appendChild(el('p', 'sys-warn',
        '浏览器未暴露本机架构，请依实际硬件于下列版本中择取：'));
      res.same.forEach(function (p) { box.appendChild(pkgRowHtml(p)); });
    } else if (res.state === 'none') {
      box.appendChild(el('p', 'sys-warn',
        '检测到 ' + sysLabel(sys) + '，该平台安装包尚未发布。当前已发布：' +
        (packages.length
          ? packages.map(function (p) { return PLAT[p.platform]; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join('、')
          : '（无）') + '。'));
    } else {
      box.appendChild(el('p', 'sys-warn', '无法识别当前系统，请直接于下方「全部安装包」择取。'));
    }

    var alt = el('p', 'sys-alt');
    alt.appendChild(document.createTextNode('其他平台：'));
    var seen = {};
    packages.forEach(function (p) {
      if (seen[p.platform]) return;
      seen[p.platform] = 1;
    });
    Object.keys(seen).forEach(function (plat, i) {
      if (i) alt.appendChild(document.createTextNode(' · '));
      var a = document.createElement('a');
      a.href = '#packages';
      a.textContent = PLAT[plat] || plat;
      alt.appendChild(a);
    });
    box.appendChild(alt);
  }

  /* ── 清单之取得 ───────────────────────────────────────── */

  /** release json 之安装包段 → 页面所用之形状 */
  function adapt(meta) {
    var packages = (meta.packages || []).map(function (c) {
      var sha = '';
      (c.checksums || []).forEach(function (x) {
        if (/^[A-Fa-f0-9]{64}$/.test(x.checksumValue || '')) sha = x.checksumValue;
      });
      return {
        platform: c.platform,
        arch: c.arch || '',
        variant: c.variant || '',
        version: c.versionInfo || meta.product.softwareVersion,
        ext: c.extension || '',
        name: c.name,
        size: c.size,
        sha256: sha,
        path: c.downloadLocation,
      };
    });
    return { version: meta.product.softwareVersion, packages: packages };
  }

  function getManifest() {
    if (window.VERSION_MANIFEST) return Promise.resolve(window.VERSION_MANIFEST);
    var file = window.VERSION_JSON;
    if (!file) return Promise.reject(new Error('无清单（页面未内联 manifest）'));
    return fetch(file, { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error(file + ' 载入失败（' + r.status + '）');
        return r.json();
      })
      .then(adapt);
  }

  function init() {
    var box = document.getElementById('sys-card');
    if (!box) return; /* 无「为当前系统安装」一节（如仅有 Web／桌面包者） */
    getManifest()
      .then(function (m) {
        return detectSystem().then(function (sys) {
          renderInstall(sys, m.packages || []);
        });
      })
      .catch(function (err) {
        box.textContent = '清单载入失败：' + err.message;
      });
  }

  /* ── 复制（凡带 `data-copy` 之按钮皆可）───────────────── */

  function initCopy() {
    document.addEventListener('click', function (e) {
      var t = e.target;
      var btn = t && t.closest ? t.closest('[data-copy]') : null;
      if (!btn) return;
      var text = btn.getAttribute('data-copy') || '';
      var done = function () {
        var old = btn.textContent;
        btn.textContent = '已复制';
        setTimeout(function () { btn.textContent = old; }, 1600);
      };
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); done(); } catch (err) { /* 忽略 */ }
        document.body.removeChild(ta);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(fallback);
      } else {
        fallback();
      }
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        init();
        initCopy();
      });
    } else {
      init();
      initCopy();
    }
  }

  /* 测试入口：暴露纯函数于 globalThis（node 冒烟测试取用；浏览器无碍） */
  if (typeof globalThis !== 'undefined') {
    globalThis.__VERSION_PAGE__ = { detectSystem: detectSystem, pickPackages: pickPackages, adapt: adapt, PLAT: PLAT, ARCH: ARCH };
  }
})();
