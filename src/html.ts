import {
  KIND_LABELS,
  SECTION_LABELS,
  type Report,
  type ReportKind,
  type ReportListItem,
} from "./types";

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function kindLabel(kind: ReportKind): string {
  return KIND_LABELS[kind];
}

function sampleBadge(isSample: boolean): string {
  return isSample ? `<span class="badge badge-sample">示例</span>` : "";
}

function layout(options: {
  title: string;
  path: string;
  body: string;
  siteOrigin: string;
}): string {
  const nav = [
    ["/", "首页"],
    ["/daily", "日报"],
    ["/weekly", "周报"],
    ["/monthly", "月报"],
  ]
    .map(([href, label]) => {
      const current = options.path === href ? ` aria-current="page"` : "";
      return `<a href="${href}"${current}>${label}</a>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(options.title)}</title>
  <meta name="description" content="AI 资讯日报、周报和月报。公开阅读，无需登录。">
  <link rel="canonical" href="${escapeHtml(options.siteOrigin + (options.path || "/"))}">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <a class="skip-link" href="#content">跳到正文</a>
  <header class="site-header">
    <div class="brand">
      <h1><a href="/" style="color:inherit;text-decoration:none;">AI 资讯报告</a></h1>
      <p>日报、周报、月报 · 公开阅读</p>
    </div>
    <nav class="nav" aria-label="站点导航">${nav}</nav>
  </header>
  <main id="content">
    ${options.body}
  </main>
  <footer class="site-footer">
    <p>本站只保存和展示已写好的报告。标记为「示例」的页面用于检查版式，不是真实采集新闻。时间均为北京时间。公开地址：<a href="${escapeHtml(options.siteOrigin)}">${escapeHtml(options.siteOrigin.replace(/^https:\/\//, ""))}</a></p>
  </footer>
</body>
</html>`;
}

function reportMeta(report: ReportListItem): string {
  const period =
    report.period_start === report.period_end
      ? report.period_start
      : `${report.period_start} 至 ${report.period_end}`;
  return `<p class="meta">
    <span class="badge badge-kind">${kindLabel(report.kind)}</span>
    ${sampleBadge(report.is_sample)}
    <span>覆盖 ${escapeHtml(period)}</span>
    <span>发布 ${escapeHtml(report.published_at)}</span>
  </p>`;
}

function reportCard(report: ReportListItem | undefined, kind: ReportKind): string {
  if (!report) {
    return `<article class="card">
      <h3>${kindLabel(kind)}</h3>
      <p class="empty">还没有${kindLabel(kind)}。</p>
    </article>`;
  }
  return `<article class="card">
    <h3><a href="/r/${escapeHtml(report.slug)}">${escapeHtml(report.title)}</a></h3>
    ${reportMeta(report)}
  </article>`;
}

export function renderHome(
  latest: Record<ReportKind, ReportListItem | undefined>,
  siteOrigin: string,
): string {
  return layout({
    title: "AI 资讯报告",
    path: "/",
    siteOrigin,
    body: `<section class="hero">
      <h2>最新报告</h2>
      <p>这里按类型列出最新一份日报、周报和月报。每一份旧报告都会保留自己的固定网址。</p>
    </section>
    <div class="grid">
      ${reportCard(latest.daily, "daily")}
      ${reportCard(latest.weekly, "weekly")}
      ${reportCard(latest.monthly, "monthly")}
    </div>`,
  });
}

export function renderArchive(
  kind: ReportKind,
  reports: ReportListItem[],
  siteOrigin: string,
): string {
  const items =
    reports.length === 0
      ? `<p class="empty">还没有${kindLabel(kind)}。</p>`
      : `<ul class="archive-list">
        ${reports
          .map(
            (report) => `<li>
              <a href="/r/${escapeHtml(report.slug)}">${escapeHtml(report.title)}</a>
              ${reportMeta(report)}
            </li>`,
          )
          .join("")}
      </ul>`;

  return layout({
    title: `${kindLabel(kind)}归档 · AI 资讯报告`,
    path: `/${kind}`,
    siteOrigin,
    body: `<section class="hero">
      <h2>${kindLabel(kind)}归档</h2>
      <p>按发布时间从新到旧排列。打开任意一份报告后，网址会保持不变。</p>
    </section>
    ${items}`,
  });
}

function renderItem(item: Report["sections"]["new_models"][number]): string {
  const source = item.source_url
    ? `<a href="${escapeHtml(item.source_url)}" rel="noopener noreferrer">${escapeHtml(item.source_url)}</a>`
    : "未提供来源链接";
  const timestamp = item.timestamp ? escapeHtml(item.timestamp) : "未提供时间";
  return `<article class="item">
    <h3>${escapeHtml(item.title)}</h3>
    <p>${escapeHtml(item.summary)}</p>
    <p class="meta"><span>来源 ${source}</span><span>北京时间 ${timestamp}</span></p>
  </article>`;
}

export function renderReport(report: Report, siteOrigin: string): string {
  const sampleNotice = report.is_sample
    ? `<div class="notice"><strong>示例报告。</strong> 本页用于检查版式，内容是虚构的，不是真实采集新闻。</div>`
    : "";

  const sections = SECTION_LABELS.map(({ key, label }) => {
    const items = report.sections[key];
    const body =
      items.length === 0
        ? `<p class="empty">本栏暂无条目。</p>`
        : items.map(renderItem).join("");
    const hint =
      key === "new_harnesses"
        ? `<p class="help">编程智能体运行框架，例如 Codex CLI、Claude Code、DeepSeek Harness、Pi、oh-my-pi、OpenCode。</p>`
        : "";
    return `<section class="section">
      <h2>${label}</h2>
      ${hint}
      ${body}
    </section>`;
  }).join("");

  const facts = report.closing.facts.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
  const opinions = report.closing.opinions
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join("");

  return layout({
    title: `${report.title} · AI 资讯报告`,
    path: `/r/${report.slug}`,
    siteOrigin,
    body: `${sampleNotice}
    <article class="report">
      <h2>${escapeHtml(report.title)}</h2>
      ${reportMeta(report)}
      ${sections}
      <section class="closing">
        <h2>综述与分析</h2>
        <p>${escapeHtml(report.closing.summary)}</p>
        <div class="split">
          <section class="fact-box">
            <h3>事实</h3>
            <ul>${facts}</ul>
          </section>
          <section class="opinion-box">
            <h3>观点</h3>
            <ul>${opinions}</ul>
          </section>
        </div>
      </section>
    </article>`,
  });
}

export function renderNotFound(
  siteOrigin: string,
  message = "没有找到这个页面。",
): string {
  return layout({
    title: "未找到 · AI 资讯报告",
    path: "",
    siteOrigin,
    body: `<section class="hero"><h2>未找到</h2><p>${escapeHtml(message)}</p></section>`,
  });
}

export function htmlResponse(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=60",
    },
  });
}
