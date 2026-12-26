# 🌳 Banyanbaum

[![Platform](https://img.shields.io/badge/Platform-Web%20%2F%20PWA-blue)](https://zilo1002.github.io/Banyanbaum/)
[![Version](https://img.shields.io/badge/Version-1.5.8-green)](CHANGELOG.md)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Status](https://img.shields.io/badge/Status-Beta-orange)](#readme-version-history)

> 一个像书架一样的个人工具箱：文字、图片、日常、代码与格式转换工具都在网页里，界面支持中英双语和自定义主题，每日资讯每天零点自动更新。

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

- 时尚 / AI / 健康 / 综合四大区、95 个子分类，只收近一个月内、能取到全文的文章，爬虫每天北京时间 00:00 自动抓取；卡片可翻面看原文、可放大图片、可收藏（本机整卡保存，登录后同步云端，含自建分类）与「本周整理」

---

<a id="readme-download"></a>

## 📥 访问与安装

- **网页版**：直接访问 [https://zilo1002.github.io/Banyanbaum/](https://zilo1002.github.io/Banyanbaum/)，可添加到主屏幕以 PWA 方式使用

---

<a id="readme-requirements"></a>

## 📱 系统要求

| 平台 | 最低版本 |
| --- | --- |
| 网页版 | 支持现代浏览器的设备（PWA 形式安装到主屏幕） |

---

<a id="readme-how-to-use"></a>

## 🧭 使用方式

1. 打开 Banyanbaum 网页版，首页是工具书架，点击分类进入工具列表，再点具体工具开始使用
2. 需要处理文件的工具按页面提示选择文件；大多数处理直接在设备本地完成，转换库已随网页打包，个别联网功能（汇率、GitHub/Gitee 下载）需要网络（见「隐私与权限」）
3. 每日资讯：点卡片翻面看原文与来源链接，点图片放大；点收藏把整卡存到本机，可自建收藏分类。登录后收藏自动同步到云端，换设备登录同一账号可拉回。网页版每次打开都会拉取最新数据文件
4. 设置：可切换中英文、深浅色与背景、导航栏色、卡片色与毛玻璃效果，各项颜色点重置即恢复默认；每日资讯收藏旁可注册/登录账号，登录后收藏同步到云端（本机仍保留兜底）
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

### 网络访问

- 纯网页版没有原生权限声明；联网仅用于拉取汇率、GitHub/Gitee 下载工具调用对应平台接口，以及加载每日资讯数据文件。转换库已随网页打包在本地，不再从 CDN 拉取

### 数据处理方式

- 大部分工具在设备本地处理文件：文件内容不主动上传到任何服务器；联网功能（汇率、GitHub/Gitee 接口）本身会产生常规请求元数据（如 IP 地址、User-Agent），「文件不上传」不等于「没有网络请求」
- GitHub/Gitee 下载工具会把你输入的仓库链接发往对应平台接口以列出和下载文件；JS 网址转换会按你输入的网址发请求取内容
- 每日资讯的抓取在 GitHub Actions 上定时运行，应用端只读取已生成的数据文件

### 数据收集

- 无统计分析 SDK、无广告 SDK、无崩溃上报 SDK；未接入任何第三方统计或追踪服务

### 本地存储

- 设置与自定义分类：浏览器 `localStorage`（键名 `toolbox_v1`、`toolbox_locale`）
- 每日资讯收藏：本机存储（键名 `treebox-daily-favorites-v1`），整卡保存，刷新不删；登录后同一份收藏还会同步到 Supabase
- 计算器历史与汇率缓存：本机存储（键名 `treebox-calc-history`、`treebox-live-rates`）
- 设置与分类只存设备本地；登录后个人信息与每日资讯收藏会同步到 Supabase（账号密码由 Supabase Auth 管理，数据表开了 RLS、只能读写自己的行；登录 session 只存在本机）；为兼容已有网页版数据，内部存储键名保持不变

### 数据删除

- 网页版：在浏览器设置中清除该站点的网站数据，本地收藏与设置会一并删除

### 隐私政策

- 无独立隐私政策网页；本节即为当前数据处理说明

### 第三方服务与数据流向

| 服务 | 用途 | 发送的数据 |
| --- | --- | --- |
| GitHub Pages | 网页版静态托管（基础设施） | 普通网页资源请求与请求元数据（IP、User-Agent） |
| jsDelivr CDN | 汇率数据 | 普通资源请求与请求元数据；不发送你处理的文件内容 |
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
| 网页版 | vite-plugin-pwa 0.19（PWA 与 Service Worker 离线缓存） |
| 文档与媒体库 | docx 8.5、mammoth 1.7、qrcode-generator 2.0、gifenc 1.0、@gltf-transform 4.5.1、draco3dgltf 1.5.7 |
| 构建与运行环境 | Node.js 22（CI 使用版本） |
| 定时任务 | GitHub Actions 每日抓取每日资讯（北京时间 00:00） |

---

<a id="readme-local-dev"></a>

## 💻 本地开发

前置要求：Node.js 22。

| 命令 | 说明 |
| --- | --- |
| `npm ci` | 按锁文件安装依赖 |
| `npm run dev` | 启动网页版开发服务器 |
| `npm run build` | 构建网页版（PWA，`dist/`） |
| `python3 -m unittest discover -s scripts -p "test_*.py"` | 运行每日资讯爬虫测试 |

---

<a id="readme-project-structure"></a>

## 🗂 项目结构

```
Banyanbaum/
├── .github/workflows/      # 每日抓取、网页部署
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
├── vite.config.js          # 网页构建配置（PWA）
├── CHANGELOG.md
└── README.md
```

---

<a id="readme-version-history"></a>

## 📜 版本历史

### [1.5.8] - 2026-12-26

- 新增：视频截取转 GIF 动图（图片工具里选 MP4/WebM/MOV/M4V，目标选 GIF；可设起始秒、时长秒、帧率，宽度留空默认 480，最长截 30 秒，循环播放）。视频也可以截一帧转 PNG/JPG/WebP/BMP/AVIF

### [1.5.7] - 2026-12-26

- FormatHub 全面体检完善：文档 TXT/MD/HTML 互转改真转换（MD 渲染 HTML、HTML 抽文本/转 MD，不再改扩展名充数），HTML 文件可直接选入；TXT/MD/HTML/DOCX 转 PDF 改中文字体排版分页（以前中文乱码、长文档截图被裁）；表格补转 Markdown/TXT/ODS，多工作表 JSON/HTML 不再只留第一张；图片旋转不再拉变形，SVG 可缩放，补 BMP/AVIF 互转且不支持的格式明确报错不给假文件；数据 XML 属性与混合文本保留、非法标签名清洗，TOML 支持内联表/点分键/跨行数组/行尾注释且序列化顺序正确；PDF 水印逐页尺寸居中对齐，加密 PDF 给人话报错；电子书补 FB2 输入与 PDF 转 Word；压缩包补 TAR/TAR.GZ/GZ 解压

### [1.5.6] - 2026-12-25

- 修复：FormatHub 电子书的 MOBI/AZW3 以前只能转 TXT，且是把文件字节里的 ASCII 硬抠出来，中文全丢、满篇乱码，大文件还会失败。现在换真解析器（foliate-js 的 MOBI 解析，MIT，随仓附许可）：PalmDOC 与 HUFF/CDIC 压缩都解、KF8 按章节拼回，可转 TXT / HTML / EPUB / Word / PDF，预览和合并也走同一解析。带 DRM 的 Kindle 商店书会明确提示转不了（需要无 DRM 文件）；转换保留标题/作者/章节标题与正文，图片不带。EPUB 也补了转 Word

### [1.5.5] - 2026-12-25

- 优化：个人主页的同步收藏、修改密码、注销账号收进一个「账号信息」设置菜单，三行点开各自展开，不再占三张卡；头像可以上传自己的图片（自动裁正方形、压缩到 256px，保存后存 Supabase profiles.avatar_url 同步云端，可移除回到表情头像，点快捷表情也会切回表情）

### [1.5.4] - 2026-12-25

- 优化：个人主页完善——头像/昵称/验证状态/加入天数与云端、本机收藏、上次同步做成头图卡（退出登录仍在头图正下方），快捷入口（我的收藏/全部工具/每日资讯）、资料完整度、快捷头像表情与主题色板，账号安全与注销分区；未登录改欢迎区 + 登录/注册切换。整体 UI 同步抛光：温室光感底、分类/工具图标砖、悬浮胶囊底栏、胶囊搜索框，并去掉与顶栏重复叠住的悬浮设置按钮

### [1.5.3] - 2026-12-25

- 修复：登录后「我的」页退出登录入口太靠下不好找，现把「退出登录」提到头像区正下方并加说明（退出后本机收藏保留、重新登录再同步），退出后清空敏感输入、回到登录表单并提示已退出，底部图标回到「登录注册」；退出不删本机收藏

### [1.5.2] - 2026-12-25

- 修复：登录后「我的」页输入框输不进去、页面总跳（账号广播与个人信息刷新互相触发死循环冲掉输入、下拉刷新抢输入框触摸）；个人信息补未保存提示。底部「我」图标与每日资讯收藏旁入口不变

### [1.5.1] - 2026-12-25

- 变更：登录注册切到 Supabase Auth（邮箱验证、找回密码、改密码、注销都走 Supabase），个人信息与每日资讯收藏存 Supabase 并开 RLS 只读写自己的行；旧 Turso 账号密码不能迁移，旧用户用同邮箱重新注册后，本机收藏会合并同步。每日资讯数据仍走原后端/静态文件，不受影响

### [1.5.0] - 2026-12-25

- 新增：账号加邮箱验证与忘记密码找回（新注册验证后才可登录，存量账号保留可登录）；「我」页个人信息补全：昵称/头像表情与底色可改存后端、邮箱验证状态与注册时间、收藏概况与同步、改密码、输密码二次确认注销账号

### [1.4.5] - 2026-12-25

- 变更：登录/注册成为底部导航第 4 个图标（「收藏」右边），未登录显示「登录注册」、登录后显示「我」，点开为全站通用账号页；「我的收藏」页顶部面板移除，设置里不放账号区

### [1.4.4] - 2026-12-25

- 修复：全局「我的收藏」页账号面板未登录状态的通用说明显示旧文案

### [1.4.3] - 2026-12-25

- 修复：全局「我的收藏」页账号面板的通用说明文案不显示，已修复参数读取

### [1.4.2] - 2026-12-25

- 变更：全局「我的收藏」页顶部加全站通用登录/注册入口（与每日资讯收藏旁共用同一账号与同步逻辑），设置里不放账号区；工具收藏仍存本机

### [1.4.1] - 2026-12-25

- 变更：登录/注册入口从设置顶部移到每日资讯「收藏」旁，设置里不再显示账号区；账号与收藏同步逻辑不变

### [1.4.0] - 2026-12-25

- 新增：网页版新增邮箱密码账号登录/注册（设置面板顶部），不登录照样看资讯用工具；每日资讯收藏登录后同步到后端 Turso，本机整卡快照保留兜底，登录时本机与云端按文章合并，换设备登录同一账号可拉回

### [1.3.10] - 2026-12-25

- 变更：每日资讯抓取时间由北京时间 06:00 改到 00:00，后端定时同步停用、仅保留手动触发；数据规则不变

### [1.3.9] - 2026-12-25

- 变更：每日资讯爬虫抓完直接写 Turso 后端数据库（主通道），静态文件与后端每日定时同步保留兜底；未配置密钥时自动跳过不阻断部署

### [1.3.8] - 2026-12-25

- 变更：每日资讯改为后端优先（后端接口连不上或数据比静态文件旧时自动用静态文件兜底），收藏与自定义分类仍存本机

### [1.3.7] - 2026-12-25

- 变更：删除 APK/Android 工程与原生桥接，回到纯网页版；设置里移除客户端下载与检查更新入口，只保留当前网页版本号与仓库、更新日志入口

### [1.3.6] - 2026-12-25

- 新增：每日资讯新增文学与阅读、独立开发与开源、教育与成长、思想与社会、生活方式、经济理财、外语学习等分类，子分类增至 95 个；只收近一个月文章并保存原文全文，不再用摘要占位

### [1.3.2] - 2026-12-25

- 修复：README 中文目录锚点在部分客户端跳不动，改为纯英文固定锚点，目录与状态徽章都指过去



完整记录见 [CHANGELOG.md](CHANGELOG.md)。

---

<a id="readme-tips"></a>

## 💡 使用提示

- **手机上传文件夹**：部分手机的文件选择器不支持选文件夹，出现提示时请先把文件夹打成 zip 再传
- **打包大文件**：超过 10MB 的包才显示「正在打包 N%」进度；大文件打包要等一会儿，别重复点
- **联网工具**：汇率与 GitHub/Gitee 下载需要联网；转换库已打包在本地，离线打开界面和已缓存资源不受影响
- **网页版更新后没变化**：已安装的 PWA 可能要关闭再打开一次才能看到最新版本（Service Worker 缓存）
- **代码格式化大文件**：单行几万字节的文件直接渲染会卡死，工具会自动提示拆分，建议每行 500~1000 字节

---

<a id="readme-faq"></a>

## ❓ 常见问题

**我的收藏和设置会自动同步吗？**
设置和分类只在本机。每日资讯收藏默认存本机；用邮箱注册登录后，收藏会自动同步到云端（本机仍保留一份），换设备登录同一账号就能拉回来。清除浏览器数据会删本机的设置与收藏，云端那份登录后还能拉回。

**断网还能用吗？**
界面、已打包的转换库和已缓存的资讯数据可离线打开；汇率拉取和 GitHub/Gitee 下载等联网工具需要网络，汇率离线时使用上次拉到的值。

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

> A personal toolbox that looks like a bookshelf: text, image, everyday, code and format-conversion tools in the browser, with a bilingual interface, custom themes, and daily news refreshed at midnight.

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
- **Daily News**: fashion / AI / health / general, 95 subcategories, keeping only articles from the last month with full text extracted; crawled daily at 00:00 Beijing time. Tap a card to flip to the original, zoom images, save favorites locally (with custom categories), plus a weekly digest

### Download & Installation

- **Web**: open [https://zilo1002.github.io/Banyanbaum/](https://zilo1002.github.io/Banyanbaum/) and optionally add it to your home screen as a PWA

### System Requirements

| Platform | Minimum |
| --- | --- |
| Web | A device with a modern browser (installable as a PWA) |

### How to Use

1. Open the Banyanbaum web version; the home screen is a tool bookshelf — pick a category, then a tool
2. For file tools, choose files as prompted; most processing happens locally on the device, and converter libraries are bundled with the web build. Network tools (exchange rates, GitHub/Gitee downloads) need a connection (see Privacy & Permissions)
3. Daily News: tap a card to flip to the original text and source link, tap an image to zoom, tap favorite to save the whole card locally with optional custom categories. The web version fetches the latest data file on every open
4. Settings: switch languages, light/dark and background, navigation-bar color, card color and glass effects; reset restores defaults. Settings, categories and favorites stay on this device only
5. Calculator exchange rates are fetched when the tool opens, cached locally, and reused offline; built-in static rates are only used before the first successful fetch

### Pricing & Ads

- Price: Free
- In-app purchases: None
- Ads: None

### Privacy & Permissions

**Network access**

- This is a web-only project with no native permission declarations. Network use is limited to fetching exchange rates, calling GitHub/Gitee APIs for the download tools, and loading daily news data files. Converter libraries are bundled locally and are no longer loaded from CDNs

**How data is processed**

- Most tools process files locally on the device; file contents are not proactively uploaded anywhere. Network features (exchange rates, GitHub/Gitee APIs) still produce ordinary request metadata (such as IP address and User-Agent), so "files are not uploaded" does not mean "no network requests"
- The GitHub/Gitee download tools send the repository link you enter to the corresponding platform APIs; the JS URL tool fetches the URL you enter
- Daily news crawling runs on a schedule in GitHub Actions; the app only reads the generated data files

**Data collection**

- No analytics SDK, no advertising SDK, no crash-reporting SDK; no third-party tracking services

**Local storage**

- Settings and custom categories: browser `localStorage` (`toolbox_v1`, `toolbox_locale`)
- Daily news favorites: on-device storage (`treebox-daily-favorites-v1`), whole cards, surviving refreshes
- Calculator history and exchange-rate cache: on-device storage (`treebox-calc-history`, `treebox-live-rates`)
- Settings and categories stay on the device; after signing in with an email account, the profile and Daily News favorites also sync to Supabase (passwords are managed by Supabase Auth and the tables use row-level security so each account can only access its own rows); internal storage keys are kept unchanged for compatibility with existing web data

**Data deletion**

- Web: clear this site's data in your browser settings; local favorites and settings are removed with it

**Privacy policy**

- There is no standalone privacy policy page; this section is the current data-processing description

**Third-Party Services & Data Flow**

| Service | Purpose | Data Sent |
| --- | --- | --- |
| GitHub Pages | Web hosting (infrastructure) | Ordinary page resource requests and request metadata (IP, User-Agent) |
| jsDelivr CDN | Exchange-rate data | Ordinary resource requests and request metadata; your files are not sent |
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
| Web build | vite-plugin-pwa 0.19 (PWA and service-worker offline cache) |
| Document & media libraries | docx 8.5, mammoth 1.7, qrcode-generator 2.0, gifenc 1.0, @gltf-transform 4.5.1, draco3dgltf 1.5.7 |
| Build environment | Node.js 22 (CI) |
| Scheduled jobs | GitHub Actions daily news crawl at 00:00 Beijing time |

### Local Development

Requirements: Node.js 22.

| Command | Description |
| --- | --- |
| `npm ci` | Install dependencies from the lockfile |
| `npm run dev` | Start the web dev server |
| `npm run build` | Build the web version (PWA, `dist/`) |
| `python3 -m unittest discover -s scripts -p "test_*.py"` | Run the daily-news crawler tests |

### Project Structure

```
Banyanbaum/
├── .github/workflows/      # daily crawl, web deployment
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
├── vite.config.js          # web build configuration (PWA)
├── CHANGELOG.md
└── README.md
```

### Version History

#### [1.5.8] - 2026-12-26

- Added: video clip to animated GIF (pick MP4/WebM/MOV/M4V in the image tool, target GIF; set start, duration and fps, width defaults to 480, up to 30 seconds, loops). Videos can also grab one frame as PNG/JPG/WebP/BMP/AVIF

#### [1.5.7] - 2026-12-26

- FormatHub audit and improvements: TXT/MD/HTML now really convert (Markdown renders to HTML, HTML extracts to text/Markdown) instead of renaming; HTML files are selectable; TXT/MD/HTML/DOCX to PDF uses a Chinese font with pagination (was garbled Chinese and clipped screenshot pages); spreadsheets gain Markdown/TXT/ODS targets and multi-sheet JSON/HTML; image rotation no longer distorts, SVG resizes, BMP/AVIF added with honest errors instead of fake files; XML attributes and mixed text are kept and invalid tag names sanitized; TOML handles inline tables, dotted keys, multiline arrays and trailing comments with correct serialization order; PDF watermark centers per page and encrypted PDFs get plain-language errors; FB2 input and PDF to Word added; TAR/TAR.GZ/GZ extraction added

#### [1.5.6] - 2026-12-25

- Fixed: FormatHub MOBI/AZW3 used to convert to TXT only, by scraping printable ASCII bytes out of the file — all Chinese was dropped, the output was tag soup, and large files could fail. It now uses a real parser (foliate-js MOBI parser, MIT, license included): PalmDOC and HUFF/CDIC decompression, KF8 chapters reassembled in order, converting to TXT / HTML / EPUB / Word / PDF, with preview and merge on the same parser. DRM-protected Kindle store books get a clear error (a DRM-free file is required); title/author/chapter headings and body text are kept, images are not carried over. EPUB to Word added too

#### [1.5.5] - 2026-12-25

- Improved: Sync favorites, Change password and Delete account on the profile page now live in one Account info menu, each row expanding in place instead of taking three cards; the avatar can be your own uploaded image (auto-cropped square, compressed to 256px, saved to Supabase profiles.avatar_url and synced; removable back to the emoji avatar, and picking a quick emoji switches back too)

#### [1.5.4] - 2026-12-25

- Improved: a fuller profile page — hero card with avatar, name, verification and member days plus cloud/local favorites and last-sync stats (sign-out stays right below the hero), shortcuts (My favorites / All tools / Daily News), profile completeness, quick avatar emoji and color swatches, and separate security/delete sections; signed-out state gets a welcome hero with a sign-in/register switch. Overall UI polish too: greenhouse-glow background, icon tiles on category/tool cards, floating pill bottom nav, pill search box, and removal of the duplicate floating settings button that overlapped the header

#### [1.5.3] - 2026-12-25

- Fixed: Sign out on the Me page was buried mid-page and easy to miss; it now sits right under the profile header with a note that local favorites stay on this device, clears the password-change/deletion fields on sign-out, returns to the sign-in form with a confirmation, and switches the bottom icon back to "Sign in". Signing out does not delete local favorites

#### [1.5.2] - 2026-12-25

- Fixed: inputs on the Me page could not be typed into and the page kept jumping (the auth broadcast and profile refresh triggered each other in a loop, wiping edits, and pull-to-refresh hijacked touches on inputs); the profile section now shows an unsaved-changes hint. The bottom “Me” icon and the Daily News favorites-side entry are unchanged

#### [1.5.1] - 2026-12-25

- Changed: sign-in/registration now runs on Supabase Auth (email verification, password recovery, password change and account deletion included); the profile and Daily News favorites live in Supabase behind row-level security. Old Turso account passwords cannot be migrated, so existing users re-register with the same email and their local favorites merge-sync on sign-in. Daily News data still comes from the original backend/static file

#### [1.5.0] - 2026-12-25

- Added: email verification and forgot-password recovery (new accounts must verify before signing in; existing accounts keep working). The Me page is now complete: editable display name/avatar emoji & color stored on the server, read-only email with verification status and registration date, cloud/local favorite counts with last sync and manual sync, change password, and password-confirmed two-step account deletion

#### [1.4.5] - 2026-12-25

- Changed: sign-in/registration is now the 4th bottom-navigation icon (right of Favorites): shows “Sign in” when signed out and “Me” once signed in, opening the site-wide account page; the Favorites-page top panel is removed and Settings still has no account section

#### [1.4.4] - 2026-12-25

- Fixed: the signed-out note in the account panel on the global Favorites page still showing the old text

#### [1.4.3] - 2026-12-25

- Fixed: the site-wide note in the account panel on the global Favorites page not showing

#### [1.4.2] - 2026-12-25

- Changed: added a site-wide sign-in/registration entry at the top of the global Favorites page, sharing the same account panel and sync logic as the one beside Daily News favorites; no account section in Settings. Tool favorites stay local

#### [1.4.1] - 2026-12-25

- Changed: the sign-in/registration entry moved from the top of Settings to beside Daily News favorites; Settings no longer shows an account section, and account/favorites-sync behavior is unchanged

#### [1.4.0] - 2026-12-25

- Added: email/password sign-in and registration in Settings (reading news and using tools still works signed out). After signing in, Daily News favorites sync to the backend while this device keeps its own full-card copy as a fallback; local and cloud favorites merge by article on sign-in, so another device signed into the same account can pull them back

#### [1.3.9] - 2026-12-25

- Changed: the daily-news crawler now writes each batch straight into the Turso backend database (primary path); the static data file and the backend's daily scheduled sync remain fallbacks, and the direct write skips cleanly when no database secret is configured

#### [1.3.8] - 2026-12-25

- Changed: Daily News now loads from the backend API first (falling back to the static data file when the API is unreachable or older); favorites and custom categories stay on the device

#### [1.3.7] - 2026-12-25

- Changed: removed the APK/Android project and native bridge; the project is web-only again. Settings no longer offer a client download or update check, keeping only the current web version with repository and changelog links

#### [1.3.6] - 2026-12-25

- Added: Daily News gained literature & reading, indie development & open source, education & growth, ideas & society, lifestyle, economics & finance, language learning and more — 95 subcategories in total. Only articles from the last month with full text are kept; summaries no longer stand in for missing articles

#### [1.3.2] - 2026-12-25

- Fixed: Chinese table-of-contents anchors did not jump in some clients; sections now use stable ASCII anchors and the contents list and status badge point to them



See [CHANGELOG.md](CHANGELOG.md) for the full history.

### Tips

- **Uploading a folder on a phone**: some phone file pickers cannot select folders — zip the folder first when prompted
- **Packing large files**: the packing progress bar only appears above 10 MB; large packs take a while, so avoid tapping repeatedly
- **Network tools**: exchange rates and GitHub/Gitee downloads need a connection; converter libraries are bundled locally, so the interface and cached assets still open offline
- **Web version looks unchanged after an update**: an installed PWA may need to be closed and reopened to pick up the latest version (service-worker cache)
- **Formatting very large code files**: a single line of tens of thousands of bytes can freeze rendering; the tool prompts you to split lines, around 500–1000 bytes per line works well

### FAQ

**Will my favorites and settings sync automatically?**
Settings and categories stay on this device. Daily News favorites live here by default; after you register/sign in with an email, they also sync to the cloud (this device keeps its own copy), so signing in on another device pulls them back. Clearing browser data removes local settings and favorites; the cloud copy comes back after sign-in.

**Can I use it offline?**
The interface, bundled converter libraries and cached news data open offline. Network tools such as exchange-rate fetching and GitHub/Gitee downloads need a connection; offline rates fall back to the last fetched values.

### Security Reporting

Please report security issues through [GitHub private vulnerability reporting](https://github.com/zilo1002/Banyanbaum/security/advisories/new) instead of public issues.

### Contributing

Forks and pull requests are welcome; please run the web build and crawler tests first (see Local Development). For new features or large changes, opening an issue to discuss first is appreciated.

### Feedback

- GitHub Issues: [github.com/zilo1002/Banyanbaum/issues](https://github.com/zilo1002/Banyanbaum/issues)

---

© 2026 zilo1002. This project is open source under the MIT License; see [LICENSE](LICENSE).
