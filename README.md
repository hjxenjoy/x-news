# AI 资讯报告

这是一个公开网站，用来保存和展示简体中文的 AI 资讯日报、周报和月报，并持续累积智能体技能、用法、原理、技巧、文章和教程。GitHub 仓库是 [hjxenjoy/x-news](https://github.com/hjxenjoy/x-news)。站点计划部署到 Cloudflare，公开地址为 [https://x-news.silly-house.com](https://x-news.silly-house.com)。

站点本身不采集新闻，也不改写报告。后续由写作者把报告和目录条目提交进本仓库，再导入 Cloudflare D1。GitHub 保存原文，Cloudflare Worker + D1 负责对外展示。

本仓库的这次改动**不会部署站点，也不会改 DNS**。下面的部署步骤留给账号所有者自行执行。

## 页面

- `/`：按类型列出最新日报、周报、月报
- `/daily`、`/weekly`、`/monthly`：分类归档
- `/r/<slug>`：单份报告，网址固定
- `/skills`：持续累积的技巧与教程目录，可用 `?kind=` 筛选
- `/skills/<id>`：单条目录，网址固定
- `/api/reports`、`/api/reports/<slug>`：只读报告 JSON
- `/api/skills`、`/api/skills/<id>`：只读目录 JSON

无需登录，也没有访问限制。页眉有「深色 / 浅色」切换；选择会记在浏览器里，未选择时跟随系统的深浅色偏好。

每份报告包含这些栏目：

1. 新大模型
2. 新 Harness（编程智能体运行框架，例如 Codex CLI、Claude Code、DeepSeek Harness、Pi、oh-my-pi、OpenCode）
3. 新工具软件
4. 其他热点新闻
5. 技巧与教程（可选。旧报告没有这一栏时仍按原网址打开，页面显示本栏暂无条目）

前四栏每条可含标题、摘要、来源 X 帖链接、北京时间时间戳。还可以选填来源账号、原文摘录、真实配图、互动数、核对说明和给开发者的短注。缺少这些字段时，旧报告仍按原网址打开。文末是「综述与分析」，其中「事实」和「观点」分开列出。配图只使用来源帖或官方发布页上的真实图片；没有真实图片时，页面用文字版，不编造照片。

第五栏不另存一份正文，只引用目录条目的 `id`。同一条内容在报告和 `/skills` 中只保存一次。目录条目必须包含中文标题、中文摘要、X 原帖链接、北京时间、来源账号，以及把事实和观点分开的评鉴：是否值得尝试、适合谁、限度是什么。

目录 `kind`：

- `agent_skill`：智能体技能
- `usage`：用法
- `principle`：原理
- `technique`：技巧
- `article`：文章
- `tutorial`：教程

仓库里带了标明 **示例** 的日报、月报和目录条目，只用于检查版式，不是真实采集。真实日报 `daily-2026-12-28` 和周报 `weekly-2026-W52` 没有写入虚构的技巧条目。`daily-2026-12-27` 和 `daily-2026-12-28` 同时保留，用来确认新报告发布后旧报告仍可通过原网址打开。

## 存储方式

使用 Cloudflare 免费层产品：

| 用途 | 产品 |
| --- | --- |
| 网站与写入接口 | Cloudflare Worker + Static Assets |
| 报告记录、目录条目和正文 | D1 数据库 `ai-news-reports` |
| 报告原文备份 | 本仓库 `reports/*.json` |
| 目录原文备份 | 本仓库 `catalog/items/*.json` |

报告正文是结构化 JSON，体积远小于 D1 单行 2 MB 上限，因此正文直接放在 D1 的 `body_json` 列，不再另开 R2。免费层足够保存长期的日报、周报和月报。

### 表结构

完整 SQL 见 [`schema.sql`](schema.sql)、[`migrations/0001_create_reports.sql`](migrations/0001_create_reports.sql) 和 [`migrations/0002_create_catalog_items.sql`](migrations/0002_create_catalog_items.sql)。

`reports` 表主要字段：

- `slug`：稳定公开标识，唯一。日报 `daily-YYYY-MM-DD`，周报 `weekly-YYYY-Www`，月报 `monthly-YYYY-MM`
- `kind`：`daily` / `weekly` / `monthly`
- `title`、`period_start`、`period_end`、`published_at`
- `is_sample`：`1` 表示示例
- `body_json`：完整报告 JSON

`catalog_items` 表主要字段：

- `id`：稳定公开标识，唯一
- `kind`：`agent_skill` / `usage` / `principle` / `technique` / `article` / `tutorial`
- `source_url`：X 原帖链接，唯一。同一来源不能再插入第二条
- `title`、`summary`、`timestamp`、`source_account`、`collected_at`
- `is_sample`：`1` 表示示例
- `body_json`：完整目录条目 JSON，字段见 [`catalog/schema.json`](catalog/schema.json)

公开网址由 slug 决定，例如：

- `https://x-news.silly-house.com/r/daily-2026-12-28`
- `https://x-news.silly-house.com/r/weekly-2026-W52`
- `https://x-news.silly-house.com/r/monthly-2026-12`

### 保留旧报告

- 发布一份新的日报、周报或月报时，必须使用**新的 slug**，执行 `INSERT`
- 应用没有删除接口，导入脚本也不会删除任何行
- 只有更正**同一份**报告时，才按相同 slug 更新那一行
- 导入 `reports/` 时，仓库里暂时缺失的旧报告仍留在 D1 中

JSON 字段说明见 [`reports/schema.json`](reports/schema.json) 和 [`catalog/schema.json`](catalog/schema.json)。

## 如何新增或替换一份报告

### 1. 把报告文件提交进仓库

在 `reports/` 新增文件，文件名必须等于 slug，例如 `reports/daily-2026-12-30.json`。真实报告把 `is_sample` 设为 `false`，标题不要写「示例」。若本期收入技巧或教程，先把完整条目写进 `catalog/items/<id>.json`，再在报告的 `sections.skills_tutorials` 里只写这些 `id`。

先检查格式：

```bash
npm run validate
```

### 2. 导入 D1

本地：

```bash
npm run db:setup:local
```

远程（所有者部署之后）：

```bash
npx wrangler d1 migrations apply ai-news-reports --remote
node scripts/import-catalog.mjs --remote
node scripts/import-reports.mjs --remote
```

导入对同一 slug 或目录 `id` 执行 upsert：新记录插入，已有记录只更新这一份。其他报告和目录条目保持原样。导入脚本不会删除任何行。

### 3. 直接写 SQL

新增，slug 已存在则失败：

```sql
INSERT INTO reports (
  slug, kind, title, period_start, period_end, published_at, is_sample, body_json
) VALUES (
  'daily-2026-12-30',
  'daily',
  'AI 资讯日报 · 2026-12-30',
  '2026-12-30',
  '2026-12-30',
  '2026-12-30T21:00:00+08:00',
  0,
  '{...完整报告 JSON...}'
);
```

只更正同一份报告：

```sql
UPDATE reports
SET
  title = 'AI 资讯日报 · 2026-12-30',
  body_json = '{...更正后的报告 JSON...}',
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE slug = 'daily-2026-12-30';
```

用 Wrangler 执行：

```bash
npx wrangler d1 execute ai-news-reports --remote --command "SELECT slug, kind, published_at FROM reports ORDER BY published_at DESC;"
```

### 4. 受密钥保护的写入接口

写入接口默认拒绝匿名请求。密钥名是 `REPORT_WRITE_SECRET`，只通过 Wrangler secret 或本地未提交的 `.dev.vars` 提供，不要写进仓库。

新增一份报告。若 slug 已存在，返回 400，避免误覆盖：

```bash
curl -X POST "https://x-news.silly-house.com/api/reports" \
  -H "Authorization: Bearer $REPORT_WRITE_SECRET" \
  -H "Content-Type: application/json" \
  --data-binary @reports/daily-2026-12-30.json
```

只替换同一 slug 的那一份：

```bash
curl -X PUT "https://x-news.silly-house.com/api/reports/daily-2026-12-30" \
  -H "Authorization: Bearer $REPORT_WRITE_SECRET" \
  -H "Content-Type: application/json" \
  --data-binary @reports/daily-2026-12-30.json
```

也可以使用请求头 `X-Report-Write-Secret`。接口没有 DELETE。

目录条目使用同一密钥：

```bash
curl -X POST "https://x-news.silly-house.com/api/skills" \
  -H "Authorization: Bearer $REPORT_WRITE_SECRET" \
  -H "Content-Type: application/json" \
  --data-binary @catalog/items/example-id.json
```

写入报告前，第五栏引用的 `id` 必须已经在目录中。

## 本地运行

需要 Node.js 22 或兼容版本。

```bash
npm install
cp .dev.vars.example .dev.vars
# 编辑 .dev.vars，填入本地用的 REPORT_WRITE_SECRET
npm run db:setup:local
npm run dev
```

浏览器打开 Wrangler 给出的本地地址，通常是 `http://127.0.0.1:8787/`。

常用检查：

```bash
npm run validate
npm run typecheck
npm run build
```

`npm run build` 执行 `wrangler deploy --dry-run`，只打包检查，不会发布。

## 部署到 Cloudflare 并挂上 x-news.silly-house.com

以下步骤由账号所有者执行。执行前请确认：

- 使用 Cloudflare **免费** Workers 与 D1
- 公开主机名是 **`x-news.silly-house.com`**，不是 apex `silly-house.com`
- 本说明不会替你改 DNS；只有你在 Cloudflare 里添加 Custom Domain 时，Cloudflare 才会为该主机名创建记录

### 1. 登录并创建 D1

```bash
npx wrangler login
npx wrangler d1 create ai-news-reports
```

把命令输出的 `database_id` 填进 [`wrangler.jsonc`](wrangler.jsonc)，替换占位值 `00000000-0000-4000-8000-000000000001`。

### 2. 写入密钥

```bash
npx wrangler secret put REPORT_WRITE_SECRET
```

按提示输入一长串随机密钥。不要把真实密钥提交到 Git。

### 3. 应用 schema 并导入示例或正式报告

```bash
npx wrangler d1 migrations apply ai-news-reports --remote
node scripts/import-catalog.mjs --remote
node scripts/import-reports.mjs --remote
```

### 4. 部署 Worker

```bash
npx wrangler deploy
```

部署成功后，可先用 `*.workers.dev` 地址检查首页、三类归档和示例报告。

也可以在 Cloudflare 仪表盘把 GitHub 仓库 `hjxenjoy/x-news` 接到 Workers Builds：Worker 名称需与 `wrangler.jsonc` 中的 `ai-news-reports` 一致。构建命令可留空，部署命令使用 `npx wrangler deploy`。数据库迁移和报告导入仍需单独执行，因为它们写入的是 D1 数据，不是 Worker 代码。

### 5. 把 Worker 挂到 x-news.silly-house.com

`silly-house.com` 需要已经是该 Cloudflare 账号下的有效区域。然后任选一种方式：

**仪表盘**

1. 打开 Workers & Pages，进入 `ai-news-reports`
2. Settings → Domains & Routes → Add → Custom Domain
3. 填入 `x-news.silly-house.com`
4. 确认添加

**Wrangler 配置**

在 `wrangler.jsonc` 中启用：

```jsonc
"routes": [
  { "pattern": "x-news.silly-house.com", "custom_domain": true }
]
```

然后再次执行 `npx wrangler deploy`。

Custom Domain 要求主机名精确匹配。`x-news.silly-house.com` 不会自动覆盖 `silly-house.com` 或 `www.silly-house.com`。添加 Custom Domain 后，Cloudflare 会为 `x-news.silly-house.com` 签发证书并处理该主机名的解析。请在仪表盘确认该主机名已经指向这个 Worker，再对外使用 `https://x-news.silly-house.com`。

如果该主机名上已有别的 CNAME，需要先由域名所有者处理冲突。不要把站点挂到 apex `silly-house.com`。

## 目录

- `src/`：Worker 页面与写入接口
- `public/`：样式、字体回退和报告配图
- `reports/`：报告 JSON 原文
- `catalog/items/`：技巧与教程目录 JSON 原文
- `catalog/schema.json`：目录条目字段
- `migrations/`：D1 schema
- `scripts/import-reports.mjs`：把 `reports/` 导入 D1
- `scripts/import-catalog.mjs`：把 `catalog/items/` 导入 D1
- `scripts/validate-reports.mjs`：检查报告格式
- `scripts/validate-catalog.mjs`：检查目录格式，并确认报告引用的 id 存在
