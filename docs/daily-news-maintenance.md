# 每日资讯维护说明

「每日资讯」是 Banyanbaum 的第 6 个分类：时尚 / AI / 健康三大区、67 个子分类，
数据由自写爬虫 `scripts/crawl_daily.py` 抓取（不走付费 API），
输出到 `public/data/daily.json`；GitHub Actions 抓完后经 `scripts/turso/import-daily.mjs` 直接写 Turso（本仓库 Actions Secrets 配好 `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` 后生效，未配自动跳过、不阻断部署），静态文件与后端仓库每天 06:40 / 07:00 定时同步保留兜底。前端 `src/tools/DailyNews.vue` 优先读后端只读接口（`https://banyanbaum-backend.vercel.app/api/daily`），接口不可达或数据比静态文件旧时自动改用静态 `daily.json` 兜底。
内容规则见 `docs/daily-news-rules.md`。

## 日常不用管的部分

- 爬虫每天自动跑（开启下面的定时 workflow 后），06:00（北京时间）抓当天数据；
  当天已完成时自动跳过，不重复抓。
- 每子分类目标 3 条；抓取失败、原文为空、重复就丢掉换源，最多换源 3 轮；
  仍不足会在页面和数据里标注「来源不足（换源试了 3 轮）」，不编造凑数。
- 数据更新后自动构建并部署到 GitHub Pages，不需要手动发版。

## 需要 Jin 做的一次性动作：开启每日自动（粘贴 workflow）

Muse 的 GitHub App 没有 Workflows 权限，改不了 `.github/workflows/` 里的文件，
所以这一步要在网页端做一次，之后全自动：

1. 打开 https://github.com/zilo1002/Banyanbaum ，进 `.github/workflows/` 目录，
   点 `Add file` → `Create new file`，文件名填 `daily-news.yml`。
2. 把下面整段 YAML 粘贴进去，点 `Commit changes`。
3. 到仓库 `Actions` 页确认出现 `Daily News Crawl`；可以点 `Run workflow`
   手动跑一次验证（勾选 force 会强制重抓当天全部子分类，不勾只补不足）。

```yaml
name: Daily News Crawl

on:
  schedule:
    # 北京时间每天 06:00（UTC 前一天 22:00）
    - cron: '0 22 * * *'
  workflow_dispatch:
    inputs:
      force:
        description: '强制重抓当天全部子分类'
        type: boolean
        default: false

permissions:
  contents: write
  pages: write
  id-token: write

concurrency:
  group: daily-news
  cancel-in-progress: false

jobs:
  update:
    runs-on: ubuntu-latest
    outputs:
      changed: ${{ steps.commit.outputs.changed }}
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup Python
        uses: actions/setup-python@v5
        with:
          python-version: '3.12'

      - name: Crawl daily news
        run: |
          if [ "${{ inputs.force }}" = "true" ]; then
            python3 scripts/crawl_daily.py --force
          else
            python3 scripts/crawl_daily.py
          fi

      - name: Commit data if changed
        id: commit
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add public/data/daily.json
          if git diff --cached --quiet; then
            echo "changed=false" >> "$GITHUB_OUTPUT"
            echo "数据没变，跳过提交和部署。"
          else
            git commit -m "每日资讯自动更新 $(date -u +%F)"
            git push
            echo "changed=true" >> "$GITHUB_OUTPUT"
          fi

      - name: Setup Node
        if: steps.commit.outputs.changed == 'true'
        uses: actions/setup-node@v4
        with:
          node-version: 22

      - name: Build
        if: steps.commit.outputs.changed == 'true'
        run: |
          npm install
          npm run build

      - name: Upload artifact
        if: steps.commit.outputs.changed == 'true'
        uses: actions/upload-pages-artifact@v3
        with:
          path: ./dist

  deploy:
    if: needs.update.outputs.changed == 'true'
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: update
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
```

注意：

- workflow 里自带构建+部署，因为用 `GITHUB_TOKEN` 推送的提交不会触发
  原来的 `deploy.yml`，只提交数据的话线上页面不会更新。
- 数据没变时（当天已完成、接续时点无事可做）会跳过提交和部署，不浪费额度。
- 每次真正抓取约 2 分钟构建额度；GitHub Actions 免费额度用完时，
  当天数据会停在上一版，页面上能看到数据日期，不会白屏。

## 手动跑爬虫（本地）

```bash
python3 scripts/crawl_daily.py            # 今天没跑完才跑，只补不足子分类
python3 scripts/crawl_daily.py --force    # 强制重抓今天全部 67 个子分类
python3 scripts/crawl_daily.py --only 绘画,秀场   # 只跑指定大类（调试）
```

只需要 Python 3.10+ 标准库，不用装任何包。跑完看终端输出：
总条数、各区条数、不足清单。数据写到 `public/data/daily.json`，
提交推送后 Pages 自动部署（手动推送会触发原来的 deploy workflow）。

## VPS cron 备选（不用 GitHub Actions 时）

```bash
git clone https://github.com/zilo1002/Banyanbaum.git ~/Banyanbaum
# crontab -e 里加一行（服务器时区设为 Asia/Shanghai）：
43 9,11,15,18 * * * cd ~/Banyanbaum && git pull -q && python3 scripts/crawl_daily.py >> /tmp/daily-news.log 2>&1 && git add public/data/daily.json && git diff --cached --quiet || (git commit -qm "每日资讯自动更新" && git push -q)
```

VPS 推送需要配好 GitHub 凭据（SSH key 或 token），且注意：
用普通账号推送会触发 `deploy.yml` 自动部署，不用再手动构建。

## 来源失效怎么换

- 检索词和相关性关键词都在 `scripts/crawl_daily.py` 顶部的 `TAXONOMY` 里：
  每子分类 3 个检索词对应换源 3 轮。某子分类连续 2 天不足，
  就改它的检索词（换更新闻化的说法，如加「展览」「发布」「趋势」），
  或给关键词列表补同义词。
- 低质域名黑名单是脚本里的 `DOMAIN_DENY`，发现内容农场就往里加域名。
- 来源显示名映射是 `SOURCE_NAMES`，新来源显示成域名时往里补一行即可。
- 路线说明：爬虫用公开资讯检索 RSS 发现中文来源，再抓出版社原文页提取正文；
  提取不到正文时用 RSS 摘要作「原文节选」并在卡片背面标注。
  外文条目因无法可靠翻译直接丢弃换中文源。Bing RSS 条款限个人非商业使用，
  Banyanbaum 是个人站没问题；若哪天检索 RSS 被挡，先在本地手动跑一次看报错，
  再考虑换检索入口或给 `TAXONOMY` 换词，不要改成绕登录/破验证码。

## 日志怎么看

- 每次运行的终端/Actions 日志会逐子分类打印条数和换源轮数，
  最后打印总条数、各区条数、不足清单。
- `public/data/daily.json` 里的 `log` 字段存了同一份信息：
  `log.shortList` 是不足子分类清单，`log.failed_sources` 是抓取失败的检索词和错误，
  `log.rounds` 是每子分类用了几轮。页面顶部也会显示数据日期和不足数量。
- 页面打不开资讯时先看数据日期：日期是旧的说明定时没跑或额度用完，
  去 Actions 页看 `Daily News Crawl` 最近一次运行记录。

## 本周整理、收藏与图片（1.1.7 起）

- 本周整理由爬虫每次运行后自动生成（最近 7 天轻量归档选条，规则见规则文档第 9 节）。归档内嵌在 `public/data/daily.json` 的 `archive`/`weekly` 字段里，所以现有 workflow 只提交 daily.json 也能跨天积累，不用改 workflow；`archive.json`/`weekly.json` 是同内容独立文件，Actions 里生成后随构建部署，但不单独提交回仓库。
- 收藏存在用户自己浏览器的 localStorage（键 `treebox-daily-favorites-v1`），不在仓库里；换浏览器/清数据会没，属正常。收藏可自建分类。
- 图片先过质量门槛再显示（宽≥600、高≥338、比例 0.5~2.5、文件≥15KB，logo/横幅/二维码淘汰），没有合格图就无图，宁缺毋滥；配色卡正面显示色卡（十六进制/rgb()/颜色名提取合并去重，点色块复制），不足 3 色时直接显示合格原图并保留已提取的 1–2 色；平台默认占位图（pingfangdi-default 等）前后端双拦，http 图自动升 https，放大遮罩 Teleport 到 body 防滚动跑偏。存量复检+补图：`python3 scripts/crawl_daily.py --backfill-images`（已有图逐张验，不合格换图或撤图，节选/截断与日期字段一并对齐，不重抓正文）。
- 反爬：robots.txt 全站禁抓 + 页面 noindex/nofollow + no-referrer；静态站无服务器端限流，强挡需自有域名 + Cloudflare，边界见 rules §12。
