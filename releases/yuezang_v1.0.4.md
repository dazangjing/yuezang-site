# 阅藏 v1.0.4

> 遍阅大藏 · 云水禅心
>
> 版本 1.0.4　·　发布于 2026-12-20　·　官网 https://www.yuezangjing.com/

## 一、项目简介

免费的中文简体佛学阅读软件 —— 桌面端（macOS / Windows）与移动端（Android / iOS / 鸿蒙）两端一体，内置 CBETA 大藏经全量语料，全程离线可用：不联网、不上传、不追踪、永久免费。

阅藏收录历史上大藏经的全量语料，按二十七部类分置，另有十五个专辑横跨全藏。正文为简体中文，减少阅读障碍；同时提供繁体底本与简繁对照阅读 —— 繁体底本逐字未改，可按原典核对。

主要功能：离线全文检索（本地二进制倒排索引，全库检索 0–2 ms）、繁简三钮（简体／繁體／对照）、书架与阅读进度、批注与摘录、正文划线与纠错（大众点校，可提交 GitHub Issue）、导出（Markdown／纯文本／PDF）、传灯（祖师档案：生卒、师承、开悟、行迹）、宗门（宗派专辑）、入门（佛学入门指南）。

- **支持平台**：macOS 11+、Windows 10 1803+、Android 8+、iOS 15+、HarmonyOS 4+

- **功能概览**：
  - 离线全文检索 —— 本地二进制倒排索引收录 214 万词条，全库检索 0–2 ms
  - 繁简三钮 —— 简体／繁體／对照；对照为简繁双栏并排
  - 书架与阅读进度 —— 皆存本机，不上传
  - 批注、摘录与划线纠错 —— 可导出，可提交 GitHub Issue
  - 导出 —— Markdown／纯文本／PDF（篇末附版权声明）
  - 传灯 —— 祖师档案：生卒、师承、开悟、行迹，附史料出处
  - 宗门 —— 十五个专辑横跨全藏；入门 —— 佛学入门指南
  - 双主题 —— 墨夜／素白；界面九语（简繁之外八种外语）

## 二、应用截图

![首页](../public/preview-home.jpg)

*阅藏之首页：全藏、宗门、入门、传灯，一览无余*

![内容页](../public/preview-reading.jpg)

*阅藏之阅读页：正文铺满，卷品目录、古制章节、繁简三钮俱全*

## 三、下载

### 下载渠道

| 渠道 | 地址 | 说明 |
| --- | --- | --- |
| GitHub Releases | [https://github.com/dazangjing/sutra-web/releases/tag/v1.0.4](https://github.com/dazangjing/sutra-web/releases/tag/v1.0.4) | 各平台安装包直链（校验值取自资产之 digest，与下载所得一致） |
| 百度网盘 | [https://pan.baidu.com/s/1ojfNYdX7Zm1vaUSOplV_cQ?pwd=dywe](https://pan.baidu.com/s/1ojfNYdX7Zm1vaUSOplV_cQ?pwd=dywe) | 全量安装包（文件名 yuezang_dist，提取码 dywe） |
| ApkPure | [https://apkpure.com/group/com.yuezangjing.read](https://apkpure.com/group/com.yuezangjing.read) | 第三方 APK 站之「阅藏」应用组（与本站同包同签名） |
| 华为应用市场（海外版） | [https://appgallery.huawei.com/](https://appgallery.huawei.com/) | 搜「阅藏」即得；不含中国大陆区（大陆区上架须企业主体＋APP 备案＋宗教主管部门审核同意文件，个人不可申请） |

### 安装包

| 平台 | 架构 | 文件 | 体积 | SHA-256 | 下载 |
| --- | --- | --- | --- | --- | --- |
| Android | universal | sutra-android-universal-jk-v1.0.4.apk | 770.5 MB | `96c0d6391c937c27a42af30d3f72010c773b6e66221d706c13e7ea26a99e51f1` | [下载](https://github.com/dazangjing/sutra-web/releases/download/v1.0.4/sutra-android-universal-jk-v1.0.4.apk) |
| iOS | arm64 | sutra-ios-arm64-jk-v1.0.4.ipa | 770.7 MB | `f7a2669022110b8d94cd27328fbf066aaf4046226ac10665ce08b335aab96820` | [下载](https://github.com/dazangjing/sutra-web/releases/download/v1.0.4/sutra-ios-arm64-jk-v1.0.4.ipa) |
| macOS | arm64 | sutra-macos-arm64-jk-v1.0.4.dmg | 769.7 MB | `1208a124a103d265481c5fb46ef009a629b889f6defeab19a9a6189d8eae7477` | [下载](https://github.com/dazangjing/sutra-web/releases/download/v1.0.4/sutra-macos-arm64-jk-v1.0.4.dmg) |
| HarmonyOS | universal | sutra-ohos-universal-jk-v1.0.4.app.zip | 832.2 MB | `ae24ae1b7293b2378b36948975f0d3be2ceec8984cc57dba560aeebaf54f59e0` | [下载](https://github.com/dazangjing/sutra-web/releases/download/v1.0.4/sutra-ohos-universal-jk-v1.0.4.app.zip) |
| Windows | x64 | sutra-windows-x64-jk-v1.0.4.exe | 535.8 MB | `42a9eb069eee41af9b53f67a79ba261368e35087dd032c23787ce91b3af8bfe6` | [下载](https://github.com/dazangjing/sutra-web/releases/download/v1.0.4/sutra-windows-x64-jk-v1.0.4.exe) |

## 四、本次更新

- 一级目录之「禅宗」并入宗门，一级目录由八项减为七项

- 「传灯」之行迹年代之校正 —— 十三处相斥者悉已据传正之

- 「传灯」增祖师之像 —— 六祖之像出大理国《梵像卷》

- 关于页增「赛博阅藏-读者群」之群聊二维码 —— 置于公众号之下

- 「传灯」之行迹图标出生地、圆寂地 —— 一生所经之地悉标之

- 「返回传灯」返列表页 —— 曩者误入「未得其祖」之空白页

- 「传灯」之祖师著作可径入大藏经 —— 四十一种著作有本藏者，点其名即读其书

- 一生行迹之图改以高德地图渲染 —— 真地图，含方向之箭、地点与年月

- 一级目录增至八项：「传灯」列于一级；「专辑」改称「宗门」；顶栏六钮收入「我的」

- 新增「传灯」（一级目录之一项）—— 中国本土祖师，按宗门分类

- 「我的」增第一目「最近阅读」；首页「检索目录」易为「续读」

- 新增「我的」：一级目录之一项，其下分最近阅读／大家热读／书架／批注／纠错／分享

- 语料数字更正：篇数 4,747 → **4,745**，配图 4,137 → **4,135** 幅

- 分享功能：顶栏分享整个应用，正文页分享本篇首屏

- 正文之下拉式章节目录：依古制章节法（序文／品／分／章／节／卷／跋）

- 移动版：五处修复（一级菜单居左、检索可出结果、下拉框不被遮、正文检索高亮、返回键退页）

- 修复：Windows 版安装后「所有正文皆空」

- Windows 安装器：中文界面，旧版 Windows 上以中文说明而非报错框

- 包名全平台统一为 `com.yuezangjing.read`

- 隐私声明与服务模式（基本功能服务／全量功能服务）

- 鸿蒙 AGC 提审之功能异常诸项（2026-12）

- 新增优化一：「检查更新」改为离线（不请求网络）

- 新增优化二：多语言折叠菜单

- 系统返回手势之接通（鸿蒙 AGC 提审之机器检测项）

## 五、大藏经概要

语料依 CBETA 中華電子佛典協會 XML P5 整理本录入，繁体底本逐字未改，简体阅读版由繁体版转换而来。除大正藏主干外，并收《卍续藏》《嘉兴藏》系统诸本、藏外佛教文献、北朝石刻拓片、房山石经、国家图书馆善本佛典，以及南传与近代撰述，构成一部可互补参校的阅读本。

经文正文之授权为 CBETA 之 CC BY-NC-SA 4.0（全库适用，无一例外）；「阅藏经」（本软件）自身之代码与编排成果另按 MIT 或 Apache-2.0 双许可释出 —— 二者不可混同。

### 规模

| 项 | 数 |
| --- | --- |
| 篇目（简体版） | 4745 |
| 分档文件 | 4745 |
| 卷 | 18161 |
| 字 | 232,743,071 |
| 部类 | 27 |
| 藏经种数 | 22 |

### 部类分布

| 部类 | 篇目 |
| --- | --- |
| 阿含部 | 9 |
| 本缘部 | 80 |
| 般若部 | 147 |
| 法华部 | 51 |
| 华严部 | 93 |
| 宝积部 | 7 |
| 涅盘部 | 31 |
| 大集部 | 7 |
| 经集部 | 917 |
| 密教部 | 529 |
| 律部 | 95 |
| 释经论部 | 22 |
| 毗昙部 | 22 |
| 中观部 | 14 |
| 瑜伽部 | 74 |
| 论集部 | 177 |
| 经疏部 | 994 |
| 律疏部 | 42 |
| 论疏部 | 52 |
| 诸宗部 | 680 |
| 史传部 | 212 |
| 事汇部 | 64 |
| 外教部 | 9 |
| 目录部 | 119 |
| 古逸部 | 24 |
| 疑似部 | 8 |
| 近代撰述 | 266 |

### 藏经分布

| 藏经码 | 藏经 | 篇目 |
| --- | --- | --- |
| T | 大正新修大藏经（大正藏） | 2431 |
| X | 卍新纂大日本续藏经（卍续藏） | 1230 |
| J | 嘉兴大藏经（新文丰版） | 285 |
| B | 大藏经补编 | 200 |
| ZW | 藏外佛教文献 | 176 |
| I | 北朝佛教石刻拓片百品 | 101 |
| G | 佛教大藏经 | 65 |
| D | 国家图书馆善本佛典 | 64 |
| GA | 中国佛寺史志汇刊 | 51 |
| N | 汉译南传大藏经（元亨寺版） | 38 |
| F | 房山石经 | 27 |
| L | 乾隆大藏经（新文丰版） | 21 |
| P | 永乐北藏 | 13 |
| C | 中华大藏经（中华书局版） | 11 |
| K | 高丽大藏经（新文丰版） | 9 |
| A | 赵城金藏 | 9 |
| CC | 《般若融心论》（文明书局，1940） | 6 |
| S | 宋藏遗珍（新文丰版） | 2 |
| U | 洪武南藏 | 2 |
| GB | 中国佛寺志丛刊 | 2 |
| M | 卍正藏经（新文丰版） | 1 |
| ZS | 正史佛教资料类编 | 1 |

## 六、安装须知

- **Windows 7 / 8 / 8.1：** 阅藏桌面版须 Windows 10（1803）及以上。旧版 Windows 上既装不上 WebView2 运行时（安装时会报「无法找到入口 PackageIdFromFullName 于动态链接库 KERNEL32.dll 上」），程序亦无法启动。请升级系统，或改用 Android / iOS / 鸿蒙版（功能相同，完全离线）。

- **鸿蒙：** 下载所得为 `.app.zip` —— 须先解压，再安装其中的 `.app`。

- **iOS：** 当前之 IPA 未签名，不能直接安装 —— 须自行签名后方可装机。

- **校验：** 各安装包之 SHA-256 见「全部安装包」一节 —— 下载后请核之，其值取自 GitHub Release 资产之 `digest`（即发布时所上传者，与读者下载所得一致）。

## 七、版权声明

本节说明「阅藏经」（本软件）自身之著作权归属与许可条件；经文正文之授权另见「内容来源」，二者不可混同。

著作权人 —— 阅藏编委会（Yuezangjing Editorial Board）。

许可 —— 双许可：MIT License 或 Apache License 2.0，择一即可（Copyright (c) 2026 阅藏编委会）。二者皆为宽松之自由软件许可，可自由使用、修改、再发布，含闭源商用，唯须保留版权声明与许可声明全文。

本软件著作权所覆盖者为：桌面端与移动端之全部源代码、公共层（组件、业务逻辑、配置、类型、设计令牌、导读）、语料处理工具链；阅藏经之 Markdown 格式（抬头字段与顺序、目录与正文之界、卷品层级、偈颂引用块、段序 data-para、图片与字形图引用写法、繁简对照左右栏之约定，及由此格式产出之段落化 JSON 与倒排索引 YZJI 之产出格式）；以及由编委会创作或编排之成果 —— 含十六篇手写导读、十五个专辑与两级分类之编排、繁简转换规则与检索规范、界面与图标（「圆相闭环」）。

本软件著作权不覆盖经文正文、正文配图与生僻字字形图 —— 此三者属 CBETA 電子佛典基金會及其各底本著作权人，其授权条件为 CC BY-NC-SA 4.0。

⚠ 格式与代码采 MIT／Apache-2.0，不等于经文正文亦然 —— 经文正文仍受 CBETA 之条款约束（非营利、署名、相同方式共享）。演绎与共享：由繁体版转换而成之简体阅读版，属「相同方式共享」之演绎，依与原文相同之许可释出。

名称与商标 —— 「阅藏」「阅藏经」为本项目之名称，尚未注册为商标；任何第三方若认为其权利受损，可来函告知，核实后即行移除相关标识。

更正与留痕 —— 凡经文文字、标点、编排之更正，皆记于变更日志与语料谱系图，可回溯至具体批次，以供查考。

- **软件许可**：MIT 或 Apache-2.0（择一即可）（MIT OR Apache-2.0） —— <https://github.com/dazangjing/sutra-web/blob/main/LICENSE>

- **语料许可**：知识共享 署名-非商业性使用-相同方式共享 4.0（CBETA 整理本，全库适用）（CC-BY-NC-SA-4.0） —— <https://creativecommons.org/licenses/by-nc-sa/4.0/>

## 八、开发者声明

阅藏由 传魁居士 业余时间开发，完全开源公益，非商业、无广告、无内购、无订阅。

本软件仅供学习研究参考，不构成宗教活动指导，亦不提供算命占卜、法会募捐等服务。

与 CBETA 之关系 —— 本项目为 CBETA 资料库之下游使用者与阅读工具，非 CBETA 成员、授权方或代理人；一切以 CBETA 名义作出之表述，均非本项目之意思表示。

全程离线 —— 应用运行期不发出任何对外网络请求（鸿蒙端未声明 INTERNET 权限）；您的书架、阅读进度、批注与纠错皆仅存于您所用之设备本地，不经由我们的服务器中转。

鸣谢 —— 承中華電子佛典協會（CBETA）公开之 xml-p5 整理本，得以逐档录入与元数据核对；鸣谢中国佛学院。

## 九、项目信息

| 项 | 内容 |
| --- | --- |
| 官网 | [https://www.yuezangjing.com/](https://www.yuezangjing.com/) |
| GitHub | [项目仓库（dazangjing/sutra-web）](https://github.com/dazangjing/sutra-web) |
| 微信公共号 | 阅藏经 —— 更新通告、读者群与纠错反馈 |
| 变更记录 | [https://github.com/dazangjing/sutra-web/blob/main/CHANGELOG.md](https://github.com/dazangjing/sutra-web/blob/main/CHANGELOG.md) |
| 隐私声明 | [https://www.yuezangjing.com/privacy.html](https://www.yuezangjing.com/privacy.html) |
| 联系 | yuezangjing@163.com —— 问题、建议与授权事宜，请邮件告知 |
| 许可与授权 | [https://www.yuezangjing.com/copyright.html](https://www.yuezangjing.com/copyright.html) —— 版权声明与许可全文 |
| 隐私声明 | [https://www.yuezangjing.com/privacy.html](https://www.yuezangjing.com/privacy.html) —— 《关于阅藏与隐私的声明》 |
| 语料之谱系 | [https://www.yuezangjing.com/public/sutra-lineage.webp](https://www.yuezangjing.com/public/sutra-lineage.webp) —— 藏经来源脉络图 |

---

<sub>本文档由 `yuezang_v1.0.4.json` 自动生成（发布站之接口契约：`schemas/release-v1.schema.json`）。</sub>
