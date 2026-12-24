# 阅藏 · 版本发布

本站收录两个产品之发行件：

| 产品 | 版本页 | 仓库 | 说明 |
| --- | --- | --- | --- |
| **阅藏** | `releases/yuezang_v1.0.4.html` | [dazangjing/sutra-web](https://github.com/dazangjing/sutra-web) | 完全公开的中文简体佛学阅读软件：桌面端（macOS / Windows）与移动端（Android / iOS / 鸿蒙）**两端一体**，内置 CBETA 大藏经全量语料，**完全离线可用** —— 不联网、不上传、不追踪、不收费 |
| **禅修** | `releases/chanxiu_v0.1.1.html` | [dazangjing/cyber_chanxiu](https://github.com/dazangjing/cyber_chanxiu) | 把《禅七仪规》拆成原子法仪单元，装配成可执行的作息闹钟，并让执行者始终有话可说 |

**站点之骨架**：

```
index.html            落地首页 —— 两项目之 LOGO 与概要、开发者与联系、
                      开源运作模式、欢迎参与
releases/
  yuezang_v1.0.4.html 阅藏之**版本页**（安装包、下载渠道、应用市场、本次更新、
                      大藏经概要、安装须知、版权与开发者声明、项目信息）
  chanxiu_v0.1.1.html 禅修之**版本页**（同上，另有上架素材）
```

⚠ **一级菜单 = 首页 ＋ 本页正文各栏目** —— 法定页（隐私政策／许可与授权）
与另一产品之链接**移至页脚**；两项目之互链亦在页脚。
（此约由 `tools/site-links.test.mjs` 逐页校验。）

⚠ **版本页按版本号命名，一版一页** —— 新版本即新增一页，旧页保留（归档）。
首页之链接恒指向各产品之**最新版本页**（随发版自动更新）。

本目录为版本发布站源码（静态站点、无框架、无构建依赖），部署于
<https://www.yuezangjing.com>；阅藏页依浏览器信息自动识别本机系统，直呈相应安装包。
首页菜单栏可互达两页。

本站原为 `dazangjing/sutra-web` 仓库之子目录 `sutra-release/`，
现已**独立为新工程 `dazangjing/yuezang-site`**（2026-12-23）。
yuezangjing 发版时，其发布管线（`release.mjs` 第 7 步）自动调用本仓库
之 `sync-release.mjs` 更新清单与版本号并推送。

## 接口：发布元数据（release json）

**本站与各产品工程之接口，唯 release json 一档** —— 站点不反查产品工程
之内部资料，一切事实由该 json 陈述。

⚠ **由该 json 生成者有二** —— Markdown 发行说明（`.md`）与 HTML 版本页
（`.html`），二者皆**自动生成，勿手改**；版本页之一切内容（安装包、下载渠道、
应用市场、截图、本次更新、藏经概要、安装须知、上架素材、版权与声明）皆取自 json。

| 产品 | 工程 | 生成器 | 文档 |
| --- | --- | --- | --- |
| 阅藏 | `dazangjing/sutra-web` | `sutra_lib_tool/scripts/release-meta.mjs` | `releases/yuezang_v<版本>.md`／`.html` |
| 禅修 | `dazangjing/cyber_chanxiu` | `scripts/release-meta.mjs` | `releases/chanxiu_v<版本>.md`／`.html` |

- **契约**：`schemas/release-v1.schema.json`（JSON Schema 2020-12，版本 **1.1.0**）——
  字段命名取业界标准：产品段依 schema.org 之 `SoftwareApplication`，
  发行段依 Apple App Store Connect 与 Google Play，安装包段依 SPDX 2.3
  （并采 CycloneDX 之 hash 写法），许可依 SPDX license expression。
  ⚠ **增删字段须升契约之次版本号**（`1.x.0`）。
- **生成**：`node tools/release-doc.mjs --meta <档>`（或 `--all` 重建全部）；
  由 `sync-release.mjs --meta <档>` 自动调用。
- **版式**：版本页**与站内诸页同款** —— 样式取站内之 `css/style.css`
  （非另起一套），结构亦复用站内既有之类（`site-header`／`hero`／`section`／
  `feature-list`／`market-list`／`pkg-table`／`change-list`／`stats-grid`／
  `doc-table`／`mat-list`／`site-footer`）；**一级菜单 = 首页 ＋ 本页正文各栏目**。
- **所陈**：项目基本介绍、应用截图、安装包（下载地址与 SHA-256）、
  下载渠道（GitHub／百度网盘／应用市场）、本次更新之功能清单、
  藏经（产品特有）概要、版权声明、开发者声明、官网／微信公共号／GitHub
  等项目信息；另有产品图标、藏经脉络图、安装须知、上架素材（皆为可选字段）。

## 构建与同步

```bash
node build.mjs [安装包目录]   # 本地预览：扫描安装包（默认 ./dist，可指 ../yuezangjing/dist），
                              # 生成 release.json／release.js；
                              # 所出清单 SHA-256 为本地产物，仅供预览
node sync-release.mjs         # 发布同步：自 GitHub Releases 生成正式清单、更新
                              # 版本页与发行说明、首页链接并 commit＋push
                              #（yuezangjing 发版时自动调用）；
                              # 两个产品（阅藏／禅修）皆同步，禅修为其一例外则跳过
node sync-release.mjs --meta <release.json> [--assets <素材目录>]
                              # 收录产品工程所交付之 release json（--meta）与预览图（--assets），
                              # 据此生成版本页（HTML）与发行说明（Markdown），并更新首页之链接
node tools/release-doc.mjs --all   # 依 releases/ 下之 release json 重建全部版本页与发行说明
npm test                      # 清单解析与发行说明生成之测试
```

⚠ **`sync-release.mjs` 须工作树洁净** —— 否则拒跑（以免混入无关改动）；
且其自远端拉取为**尽力而为**（网络拥塞时不阻断同步）。

⚠ **下载地址一律以已发布之正式链接为准** —— 即 GitHub Releases 直链
（取自入库之正式清单；本地预览亦同，**不再有本地 `packages/` 安装包链接**）。

⚠ **本地 `build.mjs` 写出的 `release.json`／`release.js` 不可入库** ——
其 SHA-256 为本地构建之值（签名与打包时间戳每次皆异），
非正式发行元数据（读者照之校验**必验不过**）；
本地预览后须 `git checkout -- release.json release.js` 还原。

## 目录

```
index.html            落地首页（两项目之 LOGO 与概要、开发者与联系、开源运作、欢迎参与）
css/style.css         样式（墨夜／素白双主题）
js/version-page.js    版本页之系统识别（本机安装包直呈）与复制
public/               各页共用之资源（两项目之图标、预览图、藏经脉络图）
release.json/.js      阅藏之发布清单（生成物，勿手改）
chanxiu-release.json/.js  禅修之发布清单（生成物，勿手改）
schemas/              发布元数据之契约（release-v1.schema.json）
tools/release-doc.mjs 版本页与发行说明生成（release json → HTML／Markdown）
releases/             发布元数据、版本页与发行说明（生成物，勿手改）
  <产品>_v<版本>.json  发布元数据（依 schema，由产品工程交付）
  <产品>_v<版本>.html 版本页（由 json 生成）
  <产品>_v<版本>.md   发行说明（由 json 生成）
build.mjs             本地预览构建
build-pages-manifest.mjs  自 GitHub Releases 生成清单（双产品）
sync-release.mjs      发布同步（双产品）
```

⚠ **F-Droid 收录材料与语料快照脚本不在此仓** —— 前者居
`dazangjing/sutra-web` 之 `f-droid/`，后者居其 `sutra_lib_tool/scripts/`。

## 一、下载地址（当前版本 v1.0.4）

**首选：百度网盘** —— 全量安装包（文件名 `yuezang_dist`，提取码 `dywe`）：

<https://pan.baidu.com/s/1ojfNYdX7Zm1vaUSOplV_cQ?pwd=dywe>

亦可直接下载 v1.0.4 安装包：

| 平台 | GitHub 下载地址 |
| --- | --- |
| macOS | [sutra-macos-arm64-jk-v1.0.4.dmg](https://github.com/dazangjing/sutra-web/releases/download/v1.0.4/sutra-macos-arm64-jk-v1.0.4.dmg) |
| Windows | [sutra-windows-x64-jk-v1.0.4.exe](https://github.com/dazangjing/sutra-web/releases/download/v1.0.4/sutra-windows-x64-jk-v1.0.4.exe) |
| Android | [sutra-android-universal-jk-v1.0.4.apk](https://github.com/dazangjing/sutra-web/releases/download/v1.0.4/sutra-android-universal-jk-v1.0.4.apk) |
| iOS | [sutra-ios-arm64-jk-v1.0.4.ipa](https://github.com/dazangjing/sutra-web/releases/download/v1.0.4/sutra-ios-arm64-jk-v1.0.4.ipa) |
| 鸿蒙 | [sutra-ohos-universal-jk-v1.0.4.app.zip](https://github.com/dazangjing/sutra-web/releases/download/v1.0.4/sutra-ohos-universal-jk-v1.0.4.app.zip) |

发布站清单由 `sync-release.mjs` 自 GitHub Release 动态生成，线上以站点为准。

⚠ **体积单位为十进制 MB（SI，1 MB = 1,000,000 字节）** —— 与 F-Droid
官方仓库之 `repo/index.xml` 同口径（其 1494.8 MB 亦然），故可直接比。

### 应用市场

安卓包亦见于下列应用市场（同一安装包、同一签名，版本号同为 v1.0.4）——
站点首页「应用市场」一节亦列之：

| 市场 | 入口 | 说明 |
| --- | --- | --- |
| ApkPure | <https://apkpure.com/group/com.yuezangjing.read> | 第三方 APK 站之「阅藏」应用组（含各版本之安装包与更新记录） |
| 华为应用市场 · **海外版** | <https://appgallery.huawei.com/>（搜「阅藏」） | **不含中国大陆区** —— 大陆区之商店上架须企业主体＋APP 备案＋宗教主管部门审核同意文件，个人不可申请，故本应用不设此途 |

⚠ **商店侧之审核与上架有先后** —— 故市场内之版本或稍迟于本站所列版本。

### v1.0.3 已发布资产记录

⚠ **下列包名、体积与 SHA-256 皆取自已发布之 Release**（`v1.0.3`，
发布于 2026-12-11）—— 即读者**实际下载到**之物；
本地产物（`dist/`）每次重建皆有微差（签名与打包时间戳），
故不可用本地之哈希充数。

| 平台 | 安装包 | 架构 | 体积 |
| --- | --- | --- | --- |
| macOS | `sutra-macos-arm64-jk-v1.0.3.dmg` | arm64（Apple Silicon） | 764.2 MB |
| Windows | `sutra-windows-x64-jk-v1.0.3.exe` | x64（Intel） | 530.2 MB |
| Android | `sutra-android-universal-jk-v1.0.3.apk` | universal（不限架构） | 764.5 MB |
| iOS | `sutra-ios-arm64-jk-v1.0.3.ipa` | arm64 | 765.6 MB |
| 鸿蒙 | `sutra-ohos-universal-jk-v1.0.3.app.zip` | universal（不限架构） | 826.4 MB |

鸿蒙包下载所得为 **`.app.zip`** —— 须先解压，再安装其中的 `.app`。
iOS IPA 当前未签名，不能直接安装。

SHA-256 校验（**取自 GitHub Release 资产之 `digest` 字段**，
即发布时所上传者，与读者下载所得一致）：

- `sutra-macos-arm64-jk-v1.0.3.dmg`
  `165bd00b1397f757e8bfed7b835b2b8a36368be9e525daa93e8357cb98224898`
- `sutra-windows-x64-jk-v1.0.3.exe`
  `21dee311271d598c06b4393d7057301a7f70484e6bf27d9119d0078c7d4d9f6e`
- `sutra-android-universal-jk-v1.0.3.apk`
  `27cfe74df036531524d98a0de914a3baa9e5550074200933bdd5c7176eadb66b`
- `sutra-ios-arm64-jk-v1.0.3.ipa`
  `67bd096453cdffafbe3ba30bb8b4ab46403a93b2c682bafabea726c813c3cdc5`
- `sutra-ohos-universal-jk-v1.0.3.app.zip`
  `8b9e86b93fd732422882299480f2929ab652eec05ca08199ccbba5b558ba9a4e`

## 二、内容与统计

阅藏内置 **CBETA 中華電子佛典協會** 整理本之全部大藏经语料：
繁体底本逐字未改，简体阅读版由工具链依「唯一对应才转换」之规则转之，简繁两式俱备，
繁简切换与对照皆在应用内完成。经律论注疏与近现代撰述，按部类分置，
篇首含题署、藏经编号、册次、卷数，正文配图与生僻字字形图随包内置，不裂图、不显豆腐块。

应用完全离线：全文检索用本地二进制倒排索引（约 214 万词条，97 MB），
全库检索毫秒级；书架、阅读进度与续读、批注摘录、正文划线、全文导出皆不依赖网络。

| 指标 | 数值 |
| --- | --- |
| 篇 | 4,745（简体；繁体 4,733 篇） |
| 字 | 232,743,071 |
| 卷 | 18,161 |
| 部类 | 26＋1（二十六部＋近代撰述） |
| 正文配图 | 4,135 幅（460 篇含图） |
| 生僻字字形图 | 10,793 字 |
| 检索索引 | 约 214 万词条，97 MB |

**部类一览**：阿含部 · 本缘部 · 般若部 · 法华部 · 华严部 · 宝积部 · 涅盘部 · 大集部 ·
经集部 · 密教部 · 律部 · 释经论部 · 毗昙部 · 中观部 · 瑜伽部 · 论集部 ·
经疏部 · 律疏部 · 论疏部 · 诸宗部 · 史传部 · 事汇部 · 外教部 · 目录部 ·
古逸部 · 疑似部 · *近代撰述*

## 三、大藏经脉络图

![藏经来源脉络图](public/sutra-lineage.webp)

> 藏经来源脉络 —— 实线为文本承袭与底本来源，虚线为增补与汇入，
> 框内小字为本库实算之档数与卷数。

## 四、功能与预览

- **繁简三钮** —— 工具条「简体／繁體／对照」直选，默认简体；对照为简繁双栏并排。
- **离线全文检索** —— 单字级倒排索引（`index.bin`），长词主导、字段加权，毫秒级。
- **一级目录** —— 七项：全藏 · 我的 · 入门 · 传灯（历代祖师档案）· 宗门（14 组读本）。
- **阅读工具** —— 最近阅读、进度续读、书架、批注摘录、划线、纠错、分享，皆存本地。
- **双主题** —— 墨夜 ↔ 素白，正文对比 15.6:1（WCAG AAA）。
- **全文导出** —— 渲染打印版存为 PDF，卷首标注藏经来源（藏名·编号·册次·部类）；移动端经系统分享。

![首页预览](public/preview-home.jpg)

*首页 —— 全藏与宗门平级陈列，一级目录七项*

![阅读页预览](public/preview-reading.jpg)

*阅读页 —— 繁简三钮、批注划线、卷首标注藏经来源*

## 五、版本变化（v1.0.2 → v1.0.4）

站点首页「版本变化」一节即此之摘要（详目见仓库之
[`CHANGELOG.md`](https://github.com/dazangjing/sutra-web/blob/main/CHANGELOG.md)）。要者：

- **一级目录重整** —— 新增「传灯」（历代祖师之档案，兼绘一生行迹之真地图）与
  「我的」（最近阅读／大家热读／书架／批注／纠错／分享）；一级目录由八项减为七项
  （一级之「禅宗」并入宗门之「禅宗」，596 → 862 部，语料「诸宗部」680 篇无一篇遗漏）；
  「专辑」改称「宗门」。
- **阅读与导出** —— 正文铺满纸面；导出 PDF 修其「空」，并于卷首增「来源」行；
  正文页 meta 之标签与值归位（藏经／编号／册次／部类）；下拉式章节目录依古制章节法。
- **分享与隐私** —— 分享功能（整个应用／本篇首屏）；应用内「隐私声明」页与
  「服务模式」之择（基本／全量功能服务）；关于页增读者群二维码。
- **兼容与修复** —— 修复 Windows 版安装后「所有正文皆空」；Windows 安装器改中文界面；
  安卓包名统一为 `com.yuezangjing.read`；移动版五处修复；「检查更新」改为离线；
  多语言折叠菜单；系统返回手势接通。
- **性能与语料** —— 首包减半（821,667 → 411,180 B）；语料构建提速六倍（510 → 130 秒）；
  语料数字更正（4,747 → 4,745 篇；配图 4,137 → 4,135 幅）。

## 六、许可

- 代码 MIT / ApacheV2 · 佛经 MIT / ApacheV2
- 语料来源：[CBETA 中華電子佛典協會 xml-p5](https://github.com/cbeta-org/xml-p5)；
  生僻字字形图 CBETA `gaiji-CB`
