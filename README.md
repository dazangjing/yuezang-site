# yuezang-site · 发布站

**阅藏经之发布站** —— 收录各产品之发行件（安装包、发行说明、下载渠道），
并生成本站之落地首页。静态站点，**无框架、无构建依赖**（Node 仅用于生成），
部署于 <https://www.yuezangjing.com>（托管於腾讯云 COS，非 GitHub Pages）。

本站原为 `dazangjing/sutra-web` 仓库之子目录 `sutra-release/`，
现已**独立为新工程 `dazangjing/yuezang-site`**（2026-12-23）。
yuezangjing 发版时，其发布管线（`release.mjs` 第 7 步）自动调用本仓库
之 `sync-release.mjs`，收录元数据、重生成版本页并推送。

## 收录之产品

| 产品 | 工程（仓库） | 说明 |
| --- | --- | --- |
| **阅藏** | [dazangjing/sutra-web](https://github.com/dazangjing/sutra-web) | 完全公开的中文简体佛学阅读软件：桌面端（macOS / Windows）与移动端（Android / iOS / 鸿蒙）**两端一体**，内置 CBETA 大藏经全量语料，**完全离线可用** —— 不联网、不上传、不追踪、不收费 |
| **禅修** | [dazangjing/cyber_chanxiu](https://github.com/dazangjing/cyber_chanxiu) | 把《禅七仪规》拆成原子法仪单元，装配成可执行的作息闹钟，并让执行者始终有话可说 |

⚠ **产品之事实（版本、安装包、语料统计、功能、变更记录等）皆不在此 README**
—— 一切以**线上版本页**为准（`releases/<产品>_v<版本>.html`），
由发布元数据自动生成，不在此处抄录，以免与线上相左。

## 站点之骨架

```
index.html                落地首页 —— 两项目之 LOGO 与概要、开发者与联系、
                          开源运作模式、欢迎参与
releases/
  <产品>_v<版本>.json     发布元数据（依 schema，由产品工程交付）
  <产品>_v<版本>.html     产品之版本页（由 json 生成）
  <产品>_v<版本>.md       发行说明（由 json 生成）
privacy.html              隐私政策
copyright.html            许可与授权
```

- **版本页按版本号命名，一版一页** —— 新版本即新增一页，旧页保留（归档）；
  首页之链接恒指向各产品之**最新版本页**（随发版自动更新）。
- ⚠ **一级菜单 = 首页 ＋ 本页正文各栏目** —— 法定页（隐私政策／许可与授权）
  与另一产品之链接**移至页脚**；两项目之互链亦在页脚。
  （此约由 `tools/site-links.test.mjs` 逐页校验。）
- ⚠ **版本页居 `releases/` 内** —— 故站内诸资源（样式、脚本、图片）皆为
  `../` 之相对路径；产品元数据中之站内绝对地址，由渲染器映射为相对路径
  （已废之产品页 → 其最新版本页）。
- **阅藏之版本页**依浏览器信息自动识别本机系统，直呈相应安装包；
  该清单取自**本页自身之 release json**（非全站之最新清单），
  故旧版本页所列者，即该版本之正式发行件。

## 接口：与各产品工程之 schema 规约

**本站与各产品工程之接口，唯 release json 一档** —— 站点不反查产品工程
之内部资料，一切事实由该 json 陈述。

| 产品 | 工程 | 元数据生成器 |
| --- | --- | --- |
| 阅藏 | `dazangjing/sutra-web` | `sutra_lib_tool/scripts/release-meta.mjs` |
| 禅修 | `dazangjing/cyber_chanxiu` | `scripts/release-meta.mjs` |

- **契约**：`schemas/release-v1.schema.json`（JSON Schema 2020-12）——
  字段命名取业界标准：产品段依 schema.org 之 `SoftwareApplication`，
  发行段依 Apple App Store Connect 与 Google Play，安装包段依 SPDX 2.3
  （并采 CycloneDX 之 hash 写法），许可依 SPDX license expression。
- ⚠ **契约版本号**：现行 **1.1.0**；**增删字段须升次版本号**（`1.x.0`），
  升主版本号（`2.0.0`）即破坏性变更。
- **档名**：`<产品>_v<版本>.json`（档名以 json 自身之事实为准，不取源档名），
  置于 `releases/`。
- **由 json 生成者有二** —— Markdown 发行说明（`.md`）与 HTML 版本页
  （`.html`），二者皆**自动生成，勿手改**；版本页之一切内容（安装包、
  下载渠道、应用市场、截图、本次更新、藏经概要、安装须知、上架素材、
  版权与开发者声明、项目信息）皆取自 json。
- **版式**：版本页**与站内诸页同款** —— 样式取站内之 `css/style.css`
  （非另起一套），结构亦复用站内既有之类（`site-header`／`hero`／`section`／
  `feature-list`／`market-list`／`pkg-table`／`change-list`／`stats-grid`／
  `doc-table`／`mat-list`／`site-footer`）。
- **生成**：`node tools/release-doc.mjs --meta <档>`（或 `--all` 重建全部）；
  由 `sync-release.mjs --meta <档>` 自动调用。
- **下载地址**：一律取**已发布之正式链接**（GitHub Releases 直链，校验值
  取自资产之 `digest`）—— 不另生成本地安装包链接。

## 构建手册

```bash
node build.mjs [安装包目录]   # 本地预览：扫描安装包（默认 ./dist，可指 ../yuezangjing/dist），
                              # 生成 release.json／release.js；
                              # 所出清单 SHA-256 为本地产物，仅供预览
node sync-release.mjs         # 发布同步：自 GitHub Releases 生成正式清单、
                              # 收录元数据、重生成版本页与发行说明、更新首页链接，
                              # 并 commit＋push（yuezangjing 发版时自动调用）；
                              # 两个产品（阅藏／禅修）皆同步，禅修为其一例外则跳过
node sync-release.mjs --meta <release.json> [--assets <素材目录>]
                              # 收录产品工程所交付之 release json（--meta）与预览图（--assets），
                              # 据此生成版本页（HTML）与发行说明（Markdown），并更新首页之链接
node tools/release-doc.mjs --all   # 依 releases/ 下之 release json 重建全部版本页与发行说明
npm test                      # 清单解析、版本页生成与站内链接之测试
bash deploy-cos.sh --clean    # 部署至腾讯云 COS（线上域名自此读取；
                              # GitHub Pages 之部署不显现于该域名）
```

⚠ **`sync-release.mjs` 须工作树洁净** —— 否则拒跑（以免混入无关改动）；
且其自远端拉取为**尽力而为**（网络拥塞时不阻断同步）。

⚠ **本地 `build.mjs` 写出的 `release.json`／`release.js` 不可入库** ——
其 SHA-256 为本地构建之值（签名与打包时间戳每次皆异），
非正式发行元数据（读者照之校验**必验不过**）；
本地预览后须 `git checkout -- release.json release.js` 还原。

⚠ **部署宜带 `--clean`** —— 站点文件有改名／删除时（如资源移入 `public/`、
项目页改为版本页），不清空则线上残留旧文件。

## 目录

```
index.html            落地首页（两项目之 LOGO 与概要、开发者与联系、开源运作、欢迎参与）
privacy.html          隐私政策
copyright.html        许可与授权
css/style.css         样式（墨夜／素白双主题）
js/version-page.js    版本页之系统识别（本机安装包直呈）与复制
public/               各页共用之资源（两项目之图标、预览图、藏经脉络图）
release.json/.js      阅藏之发布清单（生成物，勿手改）
chanxiu-release.json/.js  禅修之发布清单（生成物，勿手改）
schemas/              发布元数据之契约（release-v1.schema.json）
tools/release-doc.mjs 版本页与发行说明生成（release json → HTML／Markdown）
tools/release-links.mjs  版本页与发行说明链接之更新（单一真源）
releases/             发布元数据、版本页与发行说明（生成物，勿手改）
build.mjs             本地预览构建
build-pages-manifest.mjs  自 GitHub Releases 生成清单（双产品）
sync-release.mjs      发布同步（双产品）
deploy-cos.sh         部署至腾讯云 COS
```

⚠ **F-Droid 收录材料与语料快照脚本不在此仓** —— 前者居
`dazangjing/sutra-web` 之 `f-droid/`，后者居其 `sutra_lib_tool/scripts/`。

## 开发者

| 项 | 内容 |
| --- | --- |
| 开发者 | 传魁居士（个人·非企业；阅藏编委会） |
| 法定地址 | 浙江省杭州市 |
| 电子邮箱 | <yuezangjing@163.com> |
| 微信公共号 | 阅藏经 —— 更新通告、读者群与纠错反馈 |
| 本站仓库 | [dazangjing/yuezang-site](https://github.com/dazangjing/yuezang-site) |
| 问题反馈 | 各产品仓库之 GitHub Issues（纠错、建议与问题皆宜于此） |

**许可**：本站之代码 MIT 或 Apache-2.0（择一即可）。
所收录产品之许可与版权声明，各有其版本页及 `copyright.html` 所载。
