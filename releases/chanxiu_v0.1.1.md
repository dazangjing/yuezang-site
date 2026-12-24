# 禅修 v0.1.1

> 把《禅七仪规》拆成原子法仪单元，装配成可执行的作息闹钟，并让执行者始终有话可说。
>
> 版本 0.1.1　·　发布于 2026-12-24　·　官网 https://www.yuezangjing.com/chanxiu.html

## 一、项目简介

禅修是「赛博禅修」—— 把《禅七仪规》拆成原子法仪单元，装配成可执行的作息闹钟，并让执行者始终有话可说。

它不播放冥想引导音，也不做打卡签到。它把一份可依行走的仪轨，逐条拆成最小可执行的单位；再依你所选之堂规，装配成一日的作息 —— 到点则鸣、修整则静、行住坐卧皆有分寸。仪轨之内，事事有着落；仪轨之外，有人接话。

装在手机上的是它，在浏览器里打开的也是它，在桌面与鸿蒙 OS 上还是它：五端同一份 web 产物为壳，界面、数据与规则一致；各自安装，各自使用，数据各存本机，互不相通，亦不往来。

- **支持平台**：Android 8+、iOS 15+、macOS 11+、Windows 10+、HarmonyOS 4+

- **功能概览**：
  - 仪轨单元 —— 《禅七仪规》拆为 120 个原子法仪单元（堂规、动作、语录三事）
  - 作息装配 —— 依所选堂规装配一日之作息：到点则鸣、修整则静
  - 计时器 —— 仪轨之内事事有着落，行住坐卧皆有分寸
  - 人物语录 —— 仪轨之外有人接话
  - 五端同一份 —— Web（PWA）／桌面／Android／iOS／HarmonyOS，界面数据规则一致
  - 数据本地 —— 全部数据存于设备本地（localStorage 与 IndexedDB），无账号、无云端
  - 离线可用 —— 应用本体不向任何外部服务发起请求

## 二、应用截图

![今日](../public/chanxiu-shot-01.jpg)

*今日之仪轨与作息*

![仪轨](../public/chanxiu-shot-02.jpg)

*仪轨之内：事事有着落*

![作息](../public/chanxiu-shot-03.jpg)

*依堂规装配之一日作息*

![计划](../public/chanxiu-shot-04.jpg)

*仪轨之规划*

![仪轨详解](../public/chanxiu-shot-05.jpg)

*每一单元之堂规、动作与语录*

![记录](../public/chanxiu-shot-06.jpg)

*执行之记录*

![设置](../public/chanxiu-shot-07.jpg)

*设置*

## 三、下载

### 下载渠道

| 渠道 | 地址 | 说明 |
| --- | --- | --- |
| GitHub Releases | [https://github.com/dazangjing/cyber_chanxiu/releases/tag/v0.1.1](https://github.com/dazangjing/cyber_chanxiu/releases/tag/v0.1.1) | 各端发行件（附 .sha256 校验档） |
| 发布页 | [https://www.yuezangjing.com/chanxiu.html](https://www.yuezangjing.com/chanxiu.html) | 禅修之发布页（各端安装包与介绍） |

### 安装包

| 平台 | 架构 | 文件 | 体积 | SHA-256 | 下载 |
| --- | --- | --- | --- | --- | --- |
| Android · 调试签名 | debug | chanxiu-android-0.1.1-debug.apk | 2.9 MB | `285b4ae579993957ad49810e77ba52ec87b9e7e43f265c73bbbcbf08b354629b` | [下载](https://github.com/dazangjing/cyber_chanxiu/releases/download/v0.1.1/chanxiu-android-0.1.1-debug.apk) |
| 桌面 · macOS（Apple Silicon） | darwin-arm64 | chanxiu-desktop-0.1.1-darwin-arm64.zip | 360.4 MB | `13ecb4f134f68830b1f8e49196a357e35f1d4c6d84ecb058b8636c658b56b9b5` | [下载](https://github.com/dazangjing/cyber_chanxiu/releases/download/v0.1.1/chanxiu-desktop-0.1.1-darwin-arm64.zip) |
| iOS · 模拟器包 | simulator | chanxiu-ios-0.1.1-simulator.zip | 1.4 MB | `cac70d60ea3d7e8c27d4e7bbd8fed3e108927063ca2b20e08aa7a82aad9ac997` | [下载](https://github.com/dazangjing/cyber_chanxiu/releases/download/v0.1.1/chanxiu-ios-0.1.1-simulator.zip) |
| Web | universal | chanxiu-web-0.1.1.zip | 1.2 MB | `50644c91332281c1968d5b81135db58386898e0dc09f420714b052bdd8860e9a` | [下载](https://github.com/dazangjing/cyber_chanxiu/releases/download/v0.1.1/chanxiu-web-0.1.1.zip) |

## 四、本次更新

- docs: 开发者署名改「传魁居士」（展示处）—— 发布元数据真源

- fix: 法定地址改至「浙江省杭州市」（去街道一级）—— 中英文上架文案与上传指引一并

- docs: 记站点之新骨架（落地首页 ＋ 两项目页）与一级菜单之约

- feat: 统计项之显示名由本工程自陈（statLabels）—— 发行说明页之术语不预置于发布站

- feat: 增发布元数据生成器 —— 禅修与发布站之接口

- feat: 备齐上架素材（logo、应用截图、描述）并重理 .gitignore

- feat: 增发布脚本 —— 将发行件上传为 GitHub Release

- init

## 五、《禅七仪规》仪轨单元概要

禅修之内核 —— 把《禅七仪规》逐条拆为最小可执行之单位：每一单元含其所属堂规章节、可执行之动作，以及可选之语录。

单元既成，则可依堂规装配为一日之作息；执行之时，按节次行去，事事有着落。

### 规模

| 项 | 数 |
| --- | --- |
| 仪轨单元 | 120 |
| 单元之档 | 120 |
| 章节 | 3 |
| 语录条 | 4 |
| 章节 | 3 |
| 典籍 | 1 |

### 部类分布

| 部类 | 篇目 |
| --- | --- |
| 五 禅七廿四支香 | 117 |
| 三 起七前事项 | 2 |
| 八 虚云老和尚法语 | 1 |

### 藏经分布

| 藏经码 | 藏经 | 篇目 |
| --- | --- | --- |
| SJYG | 禅七仪规 | 120 |

## 六、安装须知

- **Web（PWA）：** 解压后以任意静态服务器托管该目录即成站点；可于浏览器中「安装」为独立应用。

- **安卓：** 本包为**调试签名**，供侧载试用；安装时须允「安装未知来源应用」。正式签名之版尚未发布。

- **iOS：** 本包为**模拟器**包（未签名）—— 可于模拟器安装；上真机须自行签名。

- **桌面：** 解压后取其中之应用（macOS／Apple Silicon）。

- **鸿蒙：** ArkWeb 工程源已备（后台提醒代理实现精确闹钟），尚待装有鸿蒙 SDK 之机器编译出包，故本版暂未发布。

- **校验：** 各包附 `.sha256` 档，可核之：`shasum -a 256 -c chanxiu-web-0.1.1.zip.sha256`

## 七、上架素材

### 应用图标（logo）

1024×1024 与 512×512 之扁平图标；另附鸿蒙（AppGallery）**分层图标** —— 前景（透明底）与背景（满幅纯色）各 1024×1024，须分别上传，不可传扁平合成图。

- [1024](https://github.com/dazangjing/cyber_chanxiu/releases/download/v0.1.1/chanxiu-icon-1024.png)
- [512](https://github.com/dazangjing/cyber_chanxiu/releases/download/v0.1.1/chanxiu-icon-512.png)
- [前景](https://github.com/dazangjing/cyber_chanxiu/releases/download/v0.1.1/chanxiu-icon-foreground-1024.png)
- [背景](https://github.com/dazangjing/cyber_chanxiu/releases/download/v0.1.1/chanxiu-icon-background-1024.png)

### 应用截图

七张 1080×1920 手机竖屏原图（首页／禅修中／日程／计划／仪轨／历史／设置）；清单载各件之 SHA-256。

- [清单](https://github.com/dazangjing/cyber_chanxiu/releases/download/v0.1.1/chanxiu-store-materials-0.1.1.json)

### 描述文案（zh-CN／en）

Google Play 与华为 AppGallery 两平台之上架文案，含完整描述、关键词、内容分级、数据安全与审核备注。

- [Android](https://github.com/dazangjing/cyber_chanxiu/releases/download/v0.1.1/chanxiu-listing-android.zh-CN.md)
- [鸿蒙](https://github.com/dazangjing/cyber_chanxiu/releases/download/v0.1.1/chanxiu-listing-harmony.zh-CN.md)

### 上传指引

两平台之上传步骤与资质闸门（内容分级、数据安全、隐私政策、主体资格与签名要求）。

- [Android](https://github.com/dazangjing/cyber_chanxiu/releases/download/v0.1.1/chanxiu-upload-guide-android.md)
- [鸿蒙](https://github.com/dazangjing/cyber_chanxiu/releases/download/v0.1.1/chanxiu-upload-guide-harmony.md)

## 八、版权声明

本项目之软件代码采 MIT License 释出（条款全文见仓库之 LICENSE）。

《禅七仪规》原文之引用属可引用范围；虚云、一诚法语之段落需取得授权，或仅索引而不出全文。

本项目与「阅藏」为同一主体（传魁居士），但为独立之工程、独立之许可声明。

- **软件许可**：MIT License（MIT） —— <https://github.com/dazangjing/cyber_chanxiu/blob/main/LICENSE>

## 九、开发者声明

禅修由 传魁居士 业余时间开发，完全开源公益，非商业、无广告、无内购、无订阅。

数据本地 —— 全部数据存于使用者之设备本地（localStorage 与 IndexedDB），无账号、无云端；应用本体不向任何外部服务发起请求。

「语音转文字」使用浏览器之设备端识别，部分浏览器需要联网、Firefox 不支持，此时录音照常保存。

仅供学习研究参考，不构成宗教活动指导，亦不提供算命占卜、法会募捐等服务。

## 十、项目信息

| 项 | 内容 |
| --- | --- |
| 官网 | [https://www.yuezangjing.com/chanxiu.html](https://www.yuezangjing.com/chanxiu.html) |
| GitHub | [项目仓库（dazangjing/cyber_chanxiu）](https://github.com/dazangjing/cyber_chanxiu) |
| 微信公共号 | 阅藏经 —— 更新通告、读者群与纠错反馈（与阅藏同一公共号） |
| 变更记录 | [https://github.com/dazangjing/cyber_chanxiu/blob/main/README.md](https://github.com/dazangjing/cyber_chanxiu/blob/main/README.md) |
| 隐私声明 | [https://www.yuezangjing.com/privacy.html](https://www.yuezangjing.com/privacy.html) |
| 联系 | yuezangjing@163.com —— 问题、建议与授权事宜，请邮件告知 |
| 设计文档 | [https://github.com/dazangjing/cyber_chanxiu/blob/main/chanxiu-app-design.md](https://github.com/dazangjing/cyber_chanxiu/blob/main/chanxiu-app-design.md) —— 禅修 App 之设计文档 |
| 许可与授权 | [https://www.yuezangjing.com/copyright.html](https://www.yuezangjing.com/copyright.html) —— 版权声明与许可全文 |

---

<sub>本文档由 `chanxiu_v0.1.1.json` 自动生成（发布站之接口契约：`schemas/release-v1.schema.json`）。</sub>
