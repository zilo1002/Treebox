# 🌳 Banyanbaum

[![Platform](https://img.shields.io/badge/Platform-Android-blue)](android/)
[![Version](https://img.shields.io/badge/Version-1.3.5-green)](CHANGELOG.md)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Status](https://img.shields.io/badge/Status-Beta-orange)](#readme-version-history)

> 一个像书架一样的个人工具箱：文字、图片、日常、代码与格式转换工具都在一个 Android 应用里，界面支持中英双语和自定义主题，每日资讯每天早上自动更新。

## 📑 目录

- [English Version](#english-version)
- [功能亮点](#readme-features)
- [下载与安装](#readme-download)
- [系统要求](#readme-requirements)
- [使用方式](#readme-how-to-use)
- [付费与广告](#readme-pricing)
- [隐私与权限](#readme-privacy)
- [手势 / 快捷键](#readme-gestures)
- [技术栈](#readme-tech-stack)
- [本地开发](#readme-local-dev)
- [项目结构](#readme-project-structure)
- [版本历史](#readme-version-history)
- [使用提示](#readme-tips)
- [常见问题](#readme-faq)
- [安全问题报告](#readme-security)
- [参与贡献](#readme-contributing)
- [反馈](#readme-feedback)

---

<a id="readme-features"></a>

## ✨ 功能亮点

### 📝 文字工具

- **引用助手**：参考文献管理、交叉引用、题注、脚注/尾注，支持 GB/T 7714 / APA / MLA / Chicago 格式，一键导出 Word 文档（.docx）
- **文件批量改名**：按序号、替换、插入等规则批量重命名，支持文件、文件夹与压缩包
- **中文排版检查**：检查并修复中文排版常见问题（空格、标点、引号等）

### 🖼️ 图片工具

- **二维码**：生成 / 识别二维码，支持自定义颜色与 Logo
- **取色器**：提取图片颜色
- **图片压缩**：在本地压缩图片

### 🧰 日常工具

- **计算器**：标准与科学模式、汇率换算、进制转换、颜色编码转换（HEX / RGB / HSL），带历史记录
- **倒计时**、**随机数**（随机密码、抽签）、**手持弹幕**

### 💻 代码工具

- **代码格式化**：自动检测语言，超长行按字节拆分，防止渲染崩溃
- **JS 网址转换**、**代码批量替换**：按行号或内容批量修改代码

### 🔄 格式转换（FormatHub）

- 文档与办公文件（Word/Excel/TXT/MD）、图像互转（JPG/PNG/WebP/GIF/SVG）、电子书（EPUB/MOBI/AZW3/PDF）、数据与压缩包（含 3D 模型 Draco 压缩）、PDF 工具箱（拆分/合并/水印/加解密）、GitHub/Gitee 文件下载

### 🗞️ 每日资讯

- 时尚 / AI / 健康三大区、67 个子分类，爬虫每天北京时间 06:00 自动抓取；卡片可翻面看原文、可放大图片、可收藏到本机（含自建分类）与「本周整理」

---

<a id="readme-download"></a>

## 📥 下载与安装

- **Android 版**：从本仓库 [GitHub Releases](https://github.com/zilo1002/Banyanbaum/releases/latest) 下载 APK 安装；首次安装未知来源应用时，请在系统设置中允许浏览器/文件管理器安装。已经打开网页版的话，也可以直接在应用内「设置 → 客户端」里点「下载 Android 客户端 (APK)」过去
- **网页版**：直接访问 [https://zilo1002.github.io/Banyanbaum/](https://zilo1002.github.io/Banyanbaum/)，可添加到主屏幕以 PWA 方式使用

---

<a id="readme-requirements"></a>

## 📱 系统要求

| 平台 | 最低版本 |
| --- | --- |
| Android | Android 6.0（API 23）及以上 |
| 网页版 | 支持现代浏览器的设备（PWA 形式安装到主屏幕） |

---

<a id="readme-how-to-use"></a>

## 🧭 使用方式

1. 安装并打开 Banyanbaum，首页是工具书架，点击分类进入工具列表，再点具体工具开始使用
2. 需要处理文件的工具按页面提示选择文件；大多数处理直接在设备本地完成，个别工具首次使用时需要联网加载运行库（见「隐私与权限」）
3. 每日资讯：点卡片翻面看原文摘要与来源链接，点图片放大；点收藏把整卡存到本机，可自建收藏分类。APK 内置的是打包时刻的资讯快照，资讯更新后请安装新版 APK 或打开网页版看最新数据
4. 设置：可切换中英文、深浅色与背景、导航栏色、卡片色与毛玻璃效果，各项颜色点重置即恢复默认；设置、分类与收藏都只存本机，不做账号同步
5. 计算器汇率：打开工具时联网拉取当日汇率，拉到后存本机，离线时直接用上次拉到的汇率；从未拉到过时使用内置静态汇率

---

<a id="readme-pricing"></a>

## 💰 付费与广告

- 价格：免费
- 内购项目：无
- 广告：无

---

<a id="readme-privacy"></a>

## 🔒 隐私与权限

### 声明的权限

- `android.permission.INTERNET`：用于按需从 CDN 加载运行库、拉取汇率、下载工具调用 GitHub/Gitee 接口，以及网页版加载每日资讯数据

### 数据处理方式

- 大部分工具在设备本地处理文件：文件内容不主动上传到任何服务器；但部分转换工具首次使用时会从 CDN 加载程序库，这类网络请求本身会产生常规请求元数据（如 IP 地址、User-Agent），「文件不上传」不等于「没有网络请求」
- GitHub/Gitee 下载工具会把你输入的仓库链接发往对应平台接口以列出和下载文件；JS 网址转换会按你输入的网址发请求取内容
- 每日资讯的抓取在 GitHub Actions 上定时运行，应用端只读取已生成的数据文件

### 数据收集

- 无统计分析 SDK、无广告 SDK、无崩溃上报 SDK；未接入任何第三方统计或追踪服务

### 本地存储

- 设置与自定义分类：WebView 的 `localStorage`（键名 `toolbox_v1`、`toolbox_locale`）
- 每日资讯收藏：本机存储（键名 `treebox-daily-favorites-v1`），整卡保存，刷新不删
- 计算器历史与汇率缓存：本机存储（键名 `treebox-calc-history`、`treebox-live-rates`）
- 上述数据只存设备本地，不做云同步、不上传账号；为兼容已有网页版数据，内部存储键名保持不变

### 数据删除

- Android 版：在系统「设置 → 应用 → Banyanbaum → 存储」中清除数据，或直接卸载应用，本地收藏与设置会一并删除
- 网页版：在浏览器设置中清除该站点的网站数据

### 隐私政策

- 无独立隐私政策网页；本节即为当前数据处理说明

### 第三方服务与数据流向

| 服务 | 用途 | 发送的数据 |
| --- | --- | --- |
| GitHub Pages | 网页版静态托管（基础设施） | 普通网页资源请求与请求元数据（IP、User-Agent） |
| jsDelivr / cdnjs CDN | 按需加载转换器、PDF、文档处理等运行库；汇率数据 | 普通脚本/资源请求与请求元数据；不发送你处理的文件内容 |
| 汇率接口（jsDelivr 托管数据） | 计算器实时汇率 | 普通资源请求与请求元数据 |
| GitHub / Gitee 接口 | 仓库文件与文件夹下载工具 | 你输入的仓库链接、请求头元数据 |
| GitHub Actions | 每日资讯定时抓取与网页部署（构建时） | 抓取所需的公开来源请求；不在应用运行时收集你的数据 |

---

<a id="readme-gestures"></a>

## 👆 手势 / 快捷键

| 操作 | 效果 |
| --- | --- |
| 在页面顶部下拉 | 触发下拉刷新（仅页面已滚动到顶部时） |
| 点击每日资讯卡片 | 卡片翻面看原文，再点一次翻回 |

---

<a id="readme-tech-stack"></a>

## 🛠️ 技术栈

| 类别 | 实际使用 |
| --- | --- |
| 前端框架 | Vue 3.4、Vite 5.2、Vue Router 4.3、Pinia 2.1、vue-i18n 9.14 |
| Android 封装 | Capacitor 7.6（Android WebView）、Android Gradle Plugin 8.7.2、Gradle 8.11.1 |
| Android SDK | compileSdk / targetSdk 35，最低 API 23 |
| 网页版 | vite-plugin-pwa 0.19（仅网页构建；APK 构建关闭 PWA 与 Service Worker） |
| 文档与媒体库 | docx 8.5、mammoth 1.7、qrcode-generator 2.0、gifenc 1.0、@gltf-transform 4.5.1、draco3dgltf 1.5.7 |
| 构建与运行环境 | Node.js 22（CI 使用版本）、JDK 21（Capacitor 7 构建要求，CI 使用 Temurin 21） |
| 定时任务 | GitHub Actions 每日抓取每日资讯（北京时间 06:00） |

---

<a id="readme-local-dev"></a>

## 💻 本地开发

前置要求：Node.js 22、构建 Android 版还需要 JDK 21 与 Android SDK（platforms;android-35、build-tools;35.0.0）。

| 命令 | 说明 |
| --- | --- |
| `npm ci` | 按锁文件安装依赖 |
| `npm run dev` | 启动网页版开发服务器 |
| `npm run build` | 构建网页版（PWA，`dist/`） |
| `npm run build:apk` | 构建 APK 用网页资源（相对路径、无 PWA，`dist-apk/`） |
| `npm run cap:sync` | 构建 APK 资源并同步到 Android 工程 |
| `cd android && ./gradlew assembleRelease` | 构建 release APK；签名通过根目录未入库的 `banyanbaum-keystore.properties` 读取，缺文件时产出未签名包 |
| `python3 -m unittest discover -s scripts -p "test_*.py"` | 运行每日资讯爬虫测试 |

---

<a id="readme-project-structure"></a>

## 🗂 项目结构

```
Banyanbaum/
├── .github/workflows/      # 每日抓取、网页部署、APK 构建
├── android/                # Capacitor Android 工程（应用名 Banyanbaum）
├── capacitor.config.json   # Capacitor 配置（appId com.zilo1002.banyanbaum）
├── docs/                   # 每日资讯规则与维护文档
├── public/                 # 静态资源与每日资讯数据（data/daily.json 等）
├── scripts/                # 每日资讯爬虫 crawl_daily.py 及测试
├── src/
│   ├── assets/             # 全局样式与 CSS 变量
│   ├── components/         # 顶栏、底栏、设置、分类卡片等组件
│   ├── composables/        # useTheme 主题与颜色变量逻辑
│   ├── data/               # 分类与工具定义
│   ├── formathub/          # 格式转换工具与 workers
│   ├── i18n/               # 中英文语言包
│   ├── router/             # 路由（Hash 模式）
│   ├── stores/             # Pinia 全局状态与本地持久化
│   └── tools/              # 各具体工具页面（含每日资讯）
├── index.html
├── vite.config.js          # 网页/APK 双模式构建配置
├── CHANGELOG.md
└── README.md
```

---

<a id="readme-version-history"></a>

## 📜 版本历史

### [1.3.5] - 2026-12-25

- 新增：APK 1.0.2 本地化补全——转换库与样式、中文字体全部打包进应用离线可用（不再连 CDN）；文件夹选择走 Kotlin 原生桥递归遍历目录树，空文件夹保留；导出统一原生保存到系统「下载/Banyanbaum」；关键数据首次启动迁入原生存储，覆盖升级不丢（网页版 1.3.5）

### [1.3.4] - 2026-12-25

- 新增：APK 换 Kotlin 壳并接管返回键——按返回回上一页、回首页再按才退出；屏幕适配补齐顶部安全区、大屏限宽居中与设置弹窗居中（APK 1.0.1）

### [1.3.3] - 2026-12-25

- 新增：APK 设置里加「关于 Banyanbaum」，可检查更新并下载新版，附仓库、发布页与更新日志入口

### [1.3.2] - 2026-12-25

- 修复：README 中文目录锚点在部分客户端跳不动，改为纯英文固定锚点，目录与状态徽章都指过去



完整记录见 [CHANGELOG.md](CHANGELOG.md)。

---

<a id="readme-tips"></a>

## 💡 使用提示

- **手机上传文件夹**：部分手机的文件选择器不支持选文件夹，出现提示时请先把文件夹打成 zip 再传
- **打包大文件**：超过 10MB 的包才显示「正在打包 N%」进度；大文件打包要等一会儿，别重复点
- **某些工具首次使用需联网**：FormatHub 部分转换器与 PDF 加解密首次使用时会从 CDN 加载运行库，加载完成前请保持联网；之后同一工具通常可直接使用
- **网页版更新后没变化**：已安装的 PWA 可能要关闭再打开一次才能看到最新版本（Service Worker 缓存）
- **APK 里的每日资讯**：内置数据是打包时刻的快照，想看当天最新资讯请安装新版 APK 或打开网页版
- **代码格式化大文件**：单行几万字节的文件直接渲染会卡死，工具会自动提示拆分，建议每行 500~1000 字节

---

<a id="readme-faq"></a>

## ❓ 常见问题

**APK 版和网页版有什么区别？**
功能代码是同一套前端；网页版带 PWA（可加到主屏幕、离线缓存网页资源），APK 版把网页资源打包进安装包内并额外带打包时刻的每日资讯数据快照。APK 的每日资讯不会自动更新到当天数据，网页版每次打开都会拉最新数据文件。

**我的收藏和设置会自动同步吗？**
不会。设置、收藏、分类都只存在本机，不登录、无云同步；换设备或清除应用数据后需重新设置。

**断网还能用吗？**
界面和内置打包的资讯数据可离线打开；需要按需加载运行库的工具（部分格式转换、PDF 加解密）和汇率拉取需要联网，汇率离线时使用上次拉到的值。

---

<a id="readme-security"></a>

## 🛡 安全问题报告

请通过 [GitHub 私密漏洞报告](https://github.com/zilo1002/Banyanbaum/security/advisories/new) 提交安全问题，不要发公开 Issue。

---

<a id="readme-contributing"></a>

## 🤝 参与贡献

欢迎通过 Fork 与 Pull Request 参与改进；提交前请先跑网页构建与爬虫测试（见「本地开发」）。新功能或较大改动建议先开 Issue 讨论。

---

<a id="readme-feedback"></a>

## 📨 反馈

- GitHub Issues：[github.com/zilo1002/Banyanbaum/issues](https://github.com/zilo1002/Banyanbaum/issues)

---

© 2026 zilo1002. 本项目基于 MIT 协议开源，详见 [LICENSE](LICENSE)。

## English Version

# 🌳 Banyanbaum

> A personal toolbox that looks like a bookshelf: text, image, everyday, code and format-conversion tools in one Android app, with a bilingual interface, custom themes, and daily news refreshed every morning.

### Table of Contents

- [Features](#features)
- [Download & Installation](#download--installation)
- [System Requirements](#system-requirements)
- [How to Use](#how-to-use)
- [Pricing & Ads](#pricing--ads)
- [Privacy & Permissions](#privacy--permissions)
- [Gestures / Shortcuts](#gestures--shortcuts)
- [Tech Stack](#tech-stack)
- [Local Development](#local-development)
- [Project Structure](#project-structure)
- [Version History](#version-history)
- [Tips](#tips)
- [FAQ](#faq)
- [Security Reporting](#security-reporting)
- [Contributing](#contributing)
- [Feedback](#feedback)

### Features

- **Text tools**: citation manager (GB/T 7714 / APA / MLA / Chicago, .docx export), batch file renaming, Chinese typesetting checks
- **Image tools**: QR code generation/recognition, color picker, local image compression
- **Everyday tools**: calculator (scientific mode, live exchange rates, base and color-code conversion), countdown, random number/password/lottery, handheld danmaku
- **Code tools**: code formatting with automatic long-line splitting, JS URL conversion, batch code replacement by line number or content
- **FormatHub**: document/office conversion (Word/Excel/TXT/MD), image conversion (JPG/PNG/WebP/GIF/SVG), ebooks (EPUB/MOBI/AZW3/PDF), data & archives (including Draco 3D compression), PDF toolbox (split/merge/watermark/encrypt), GitHub/Gitee downloads
- **Daily News**: fashion / AI / health, 67 subcategories, crawled daily at 06:00 Beijing time; tap a card to flip to the original, zoom images, save favorites locally (with custom categories), plus a weekly digest

### Download & Installation

- **Android**: download the APK from [GitHub Releases](https://github.com/zilo1002/Banyanbaum/releases/latest) and install it; when installing from an unknown source, allow installation in system settings first. If you are already in the web version, you can also tap Settings → Client → "Download the Android client (APK)" to get there
- **Web**: open [https://zilo1002.github.io/Banyanbaum/](https://zilo1002.github.io/Banyanbaum/) and optionally add it to your home screen as a PWA

### System Requirements

| Platform | Minimum |
| --- | --- |
| Android | Android 6.0 (API 23) or later |
| Web | A device with a modern browser (installable as a PWA) |

### How to Use

1. Install and open Banyanbaum; the home screen is a tool bookshelf — pick a category, then a tool
2. For file tools, choose files as prompted; most processing happens locally on the device, while some tools load runtime libraries over the network on first use (see Privacy & Permissions)
3. Daily News: tap a card to flip to the original excerpt and source link, tap an image to zoom, tap favorite to save the whole card locally with optional custom categories. The APK bundles a snapshot taken at build time — install a newer APK or open the web version for the latest data
4. Settings: switch languages, light/dark and background, navigation-bar color, card color and glass effects; reset restores defaults. Settings, categories and favorites stay on this device only
5. Calculator exchange rates are fetched when the tool opens, cached locally, and reused offline; built-in static rates are only used before the first successful fetch

### Pricing & Ads

- Price: Free
- In-app purchases: None
- Ads: None

### Privacy & Permissions

**Declared permission**

- `android.permission.INTERNET`: loads runtime libraries from CDNs on demand, fetches exchange rates, powers GitHub/Gitee download tools, and loads daily news data in the web build

**How data is processed**

- Most tools process files locally on the device; file contents are not proactively uploaded anywhere. Some converters load program libraries from CDNs on first use — such requests still produce ordinary request metadata (such as IP address and User-Agent), so "files are not uploaded" does not mean "no network requests"
- The GitHub/Gitee download tools send the repository link you enter to the corresponding platform APIs; the JS URL tool fetches the URL you enter
- Daily news crawling runs on a schedule in GitHub Actions; the app only reads the generated data files

**Data collection**

- No analytics SDK, no advertising SDK, no crash-reporting SDK; no third-party tracking services

**Local storage**

- Settings and custom categories: WebView `localStorage` (`toolbox_v1`, `toolbox_locale`)
- Daily news favorites: on-device storage (`treebox-daily-favorites-v1`), whole cards, surviving refreshes
- Calculator history and exchange-rate cache: on-device storage (`treebox-calc-history`, `treebox-live-rates`)
- All of the above stays on the device with no cloud sync; internal storage keys are kept unchanged for compatibility with existing web data

**Data deletion**

- Android: clear app data under Settings → Apps → Banyanbaum → Storage, or uninstall the app
- Web: clear this site's data in your browser settings

**Privacy policy**

- There is no standalone privacy policy page; this section is the current data-processing description

**Third-Party Services & Data Flow**

| Service | Purpose | Data Sent |
| --- | --- | --- |
| GitHub Pages | Web hosting (infrastructure) | Ordinary page resource requests and request metadata (IP, User-Agent) |
| jsDelivr / cdnjs CDNs | On-demand runtime libraries for converters, PDF and document tools; exchange-rate data | Ordinary script/resource requests and request metadata; your files are not sent |
| Exchange-rate data (jsDelivr-hosted) | Live calculator exchange rates | Ordinary resource requests and request metadata |
| GitHub / Gitee APIs | Repository file and folder download tools | The repository link you enter and request metadata |
| GitHub Actions | Scheduled daily-news crawling and web deployment (build time) | Public-source requests needed for crawling; no data collected from your device at runtime |

### Gestures / Shortcuts

| Gesture | Effect |
| --- | --- |
| Pull down at the top of a page | Pull-to-refresh (only when already scrolled to the top) |
| Tap a daily news card | Flip the card to the original; tap again to flip back |

### Tech Stack

| Category | In use |
| --- | --- |
| Frontend framework | Vue 3.4, Vite 5.2, Vue Router 4.3, Pinia 2.1, vue-i18n 9.14 |
| Android shell | Capacitor 7.6 (Android WebView), Android Gradle Plugin 8.7.2, Gradle 8.11.1 |
| Android SDK | compileSdk / targetSdk 35, minimum API 23 |
| Web build | vite-plugin-pwa 0.19 (web only; the APK build disables PWA and the service worker) |
| Document & media libraries | docx 8.5, mammoth 1.7, qrcode-generator 2.0, gifenc 1.0, @gltf-transform 4.5.1, draco3dgltf 1.5.7 |
| Build environment | Node.js 22 (CI), JDK 21 for Capacitor 7 builds (Temurin 21 in CI) |
| Scheduled jobs | GitHub Actions daily news crawl at 06:00 Beijing time |

### Local Development

Requirements: Node.js 22; building Android also needs JDK 21 and the Android SDK (platforms;android-35, build-tools;35.0.0).

| Command | Description |
| --- | --- |
| `npm ci` | Install dependencies from the lockfile |
| `npm run dev` | Start the web dev server |
| `npm run build` | Build the web version (PWA, `dist/`) |
| `npm run build:apk` | Build web assets for the APK (relative paths, no PWA, `dist-apk/`) |
| `npm run cap:sync` | Build APK assets and sync them into the Android project |
| `cd android && ./gradlew assembleRelease` | Build the release APK; signing is read from the uncommitted `banyanbaum-keystore.properties` in the repo root, and without it the output is unsigned |
| `python3 -m unittest discover -s scripts -p "test_*.py"` | Run the daily-news crawler tests |

### Project Structure

```
Banyanbaum/
├── .github/workflows/      # daily crawl, web deployment, APK build
├── android/                # Capacitor Android project (app name Banyanbaum)
├── capacitor.config.json   # Capacitor config (appId com.zilo1002.banyanbaum)
├── docs/                   # daily-news rules and maintenance docs
├── public/                 # static assets and daily-news data (data/daily.json, ...)
├── scripts/                # daily-news crawler crawl_daily.py and its tests
├── src/
│   ├── assets/             # global styles and CSS variables
│   ├── components/         # header, bottom nav, settings, category cards
│   ├── composables/        # useTheme theme/color-variable logic
│   ├── data/               # category and tool definitions
│   ├── formathub/          # format-conversion tools and workers
│   ├── i18n/               # Chinese and English language packs
│   ├── router/             # routing (hash mode)
│   ├── stores/             # Pinia store and local persistence
│   └── tools/              # individual tool pages (including daily news)
├── index.html
├── vite.config.js          # dual web/APK build configuration
├── CHANGELOG.md
└── README.md
```

### Version History

#### [1.3.5] - 2026-12-25

- Added: APK 1.0.2 localization completion — conversion libraries, styles and the Chinese font are all bundled for fully offline use (no CDN); folder picking goes through a Kotlin native bridge that walks the whole tree and keeps empty folders; exports save natively into Downloads/Banyanbaum; key data migrates into native storage on first launch and survives overlay upgrades (web 1.3.5)

#### [1.3.4] - 2026-12-25

- Added: the APK shell is now Kotlin and the system back key returns to the previous page instead of leaving the app; screen adaptation adds top safe-area insets, centered max-width content on large screens and a centered settings dialog (APK 1.0.1)

#### [1.3.3] - 2026-12-25

- Added: an About Banyanbaum section in the APK settings to check for updates and download the new version, with links to the repo, releases and changelog

#### [1.3.2] - 2026-12-25

- Fixed: Chinese table-of-contents anchors did not jump in some clients; sections now use stable ASCII anchors and the contents list and status badge point to them



See [CHANGELOG.md](CHANGELOG.md) for the full history.

### Tips

- **Uploading a folder on a phone**: some phone file pickers cannot select folders — zip the folder first when prompted
- **Packing large files**: the packing progress bar only appears above 10 MB; large packs take a while, so avoid tapping repeatedly
- **First use may need the network**: some FormatHub converters and PDF encryption load runtime libraries from CDNs on first use; stay online until they finish loading
- **Web version looks unchanged after an update**: an installed PWA may need to be closed and reopened to pick up the latest version (service-worker cache)
- **Daily news inside the APK**: the bundled data is a snapshot from build time — install a newer APK or open the web version for today's news
- **Formatting very large code files**: a single line of tens of thousands of bytes can freeze rendering; the tool prompts you to split lines, around 500–1000 bytes per line works well

### FAQ

**What is the difference between the APK and the web version?**
Both run the same frontend code. The web version is a PWA (home-screen install, cached web assets); the APK bundles the web assets inside the installer along with a build-time daily-news snapshot. The APK's news data does not refresh to today's data by itself, while the web version fetches the latest data file on every open.

**Will my favorites and settings sync automatically?**
No. Settings, favorites and categories live only on this device — no account and no cloud sync; switching devices or clearing app data means setting things up again.

**Can I use it offline?**
The interface and the bundled news snapshot open offline. Tools that load runtime libraries on demand (some format conversion and PDF encryption) and exchange-rate fetching need the network; offline rates fall back to the last fetched values.

### Security Reporting

Please report security issues through [GitHub private vulnerability reporting](https://github.com/zilo1002/Banyanbaum/security/advisories/new) instead of public issues.

### Contributing

Forks and pull requests are welcome; please run the web build and crawler tests first (see Local Development). For new features or large changes, opening an issue to discuss first is appreciated.

### Feedback

- GitHub Issues: [github.com/zilo1002/Banyanbaum/issues](https://github.com/zilo1002/Banyanbaum/issues)

---

© 2026 zilo1002. This project is open source under the MIT License; see [LICENSE](LICENSE).
