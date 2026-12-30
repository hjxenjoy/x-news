import {
  CATALOG_KIND_LABELS,
  CATALOG_KINDS,
  KIND_LABELS,
  NEWS_SECTION_KEYS,
  SECTION_LABELS,
  WORTH_TRYING_LABELS,
  type CatalogItem,
  type CatalogKind,
  type Report,
  type ReportItem,
  type ReportKind,
  type ReportListItem,
  type ReportSections,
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
  return isSample ? `<span class="seal seal-sample">示例</span>` : "";
}

function keepDatesTogether(value: string): string {
  return value.replace(/\d{4}-\d{2}-\d{2}/g, (date) => date.replaceAll("-", "\u2011"));
}

function displayText(value: string): string {
  return escapeHtml(keepDatesTogether(value));
}

export function formatBeijingTime(value: string): string {
  const match = value.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
  if (!match) {
    return keepDatesTogether(value);
  }
  return `${keepDatesTogether(match[1])} ${match[2]}`;
}

function navCurrent(path: string, href: string): boolean {
  if (path === href) {
    return true;
  }
  if (href === "/daily" && path.startsWith("/r/daily-")) {
    return true;
  }
  if (href === "/weekly" && path.startsWith("/r/weekly-")) {
    return true;
  }
  if (href === "/monthly" && path.startsWith("/r/monthly-")) {
    return true;
  }
  if (href === "/skills" && (path === "/skills" || path.startsWith("/skills/"))) {
    return true;
  }
  return false;
}

function periodLabel(report: ReportListItem): string {
  return report.period_start === report.period_end
    ? report.period_start
    : `${report.period_start} 至 ${report.period_end}`;
}

function formatCount(value: number): string {
  if (value >= 10000) {
    const wan = value / 10000;
    return `${wan >= 10 ? wan.toFixed(0) : wan.toFixed(1).replace(/\.0$/, "")} 万`;
  }
  return String(value);
}

function allItems(report: Report): Array<{
  item: ReportItem;
  sectionKey: keyof ReportSections;
  sectionLabel: string;
}> {
  return NEWS_SECTION_KEYS.flatMap((key) => {
    const label = SECTION_LABELS.find((section) => section.key === key)?.label ?? key;
    return report.sections[key].map((item) => ({
      item,
      sectionKey: key,
      sectionLabel: label,
    }));
  });
}

function pickLead(report: Report): {
  item: ReportItem;
  sectionKey: keyof ReportSections;
  sectionLabel: string;
} | null {
  const items = allItems(report);
  if (items.length === 0) {
    return null;
  }
  const ranked = [...items].sort((a, b) => {
    const likeScore = (b.item.engagement?.likes ?? -1) - (a.item.engagement?.likes ?? -1);
    if (likeScore !== 0) {
      return likeScore;
    }
    return Number(Boolean(b.item.image?.src)) - Number(Boolean(a.item.image?.src));
  });
  return ranked[0] ?? items[0];
}

function coverItem(report: Report): ReportItem | null {
  const lead = pickLead(report);
  if (lead?.item.image?.src) {
    return lead.item;
  }
  return allItems(report).find((entry) => entry.item.image?.src)?.item ?? lead?.item ?? null;
}

function plate(title: string, kicker: string): string {
  return `<div class="plate" aria-hidden="true">
    <span class="plate-kicker">${displayText(kicker)}</span>
    <strong>${displayText(title)}</strong>
  </div>`;
}

function mediaFigure(
  item: ReportItem,
  fallbackKicker: string,
  className = "media",
): string {
  if (item.image?.src) {
    const alt = item.image.alt || item.title;
    const credit = item.image.credit
      ? `<figcaption>${displayText(item.image.credit)}</figcaption>`
      : "";
    return `<figure class="${className}">
      <img src="${escapeHtml(item.image.src)}" alt="${escapeHtml(alt)}" loading="lazy">
      ${credit}
    </figure>`;
  }
  return `<figure class="${className} media-plate">${plate(item.title, fallbackKicker)}</figure>`;
}

function sourceLine(item: ReportItem): string {
  const bits: string[] = [];
  if (item.source_name || item.source_account) {
    const name = item.source_name ? displayText(item.source_name) : "";
    const account = item.source_account
      ? `<span class="account">${displayText(item.source_account)}</span>`
      : "";
    bits.push(`<span>${[name, account].filter(Boolean).join(" · ")}</span>`);
  }
  if (item.source_url) {
    bits.push(
      `<a href="${escapeHtml(item.source_url)}" rel="noopener noreferrer">原文</a>`,
    );
  }
  if (item.timestamp) {
    bits.push(`<span>${escapeHtml(formatBeijingTime(item.timestamp))}</span>`);
  }
  if (bits.length === 0) {
    return "";
  }
  return `<p class="source-line">${bits.join("")}</p>`;
}

function engagementLine(item: { engagement?: ReportItem["engagement"] }): string {
  const engagement = item.engagement;
  if (!engagement) {
    return "";
  }
  const parts: string[] = [];
  if (engagement.likes !== undefined) parts.push(`赞 ${formatCount(engagement.likes)}`);
  if (engagement.reposts !== undefined) parts.push(`转发 ${formatCount(engagement.reposts)}`);
  if (engagement.replies !== undefined) parts.push(`回复 ${formatCount(engagement.replies)}`);
  if (engagement.views !== undefined) parts.push(`浏览 ${formatCount(engagement.views)}`);
  if (parts.length === 0) {
    return "";
  }
  return `<p class="engagement">${parts.map((part) => `<span>${escapeHtml(part)}</span>`).join("")}</p>`;
}

function verificationMark(item: ReportItem): string {
  if (!item.verification) {
    return "";
  }
  return `<p class="verify"><span>核对</span>${displayText(item.verification)}</p>`;
}

function excerptBlock(item: ReportItem): string {
  if (!item.excerpt) {
    return "";
  }
  return `<blockquote class="excerpt">
    <p>${displayText(item.excerpt)}</p>
  </blockquote>`;
}

function developerNote(item: ReportItem): string {
  if (!item.developer_note) {
    return "";
  }
  return `<aside class="dev-note">
    <h4>给开发者</h4>
    <p>${displayText(item.developer_note)}</p>
  </aside>`;
}

function catalogSourceLine(item: CatalogItem): string {
  const bits: string[] = [];
  const name = item.source_name ? displayText(item.source_name) : "";
  const account = `<span class="account">${displayText(item.source_account)}</span>`;
  bits.push(`<span>${[name, account].filter(Boolean).join(" · ")}</span>`);
  bits.push(`<a href="${escapeHtml(item.source_url)}" rel="noopener noreferrer">原文</a>`);
  bits.push(`<span>${escapeHtml(formatBeijingTime(item.timestamp))}</span>`);
  return `<p class="source-line">${bits.join("")}</p>`;
}

function evaluationBlock(item: CatalogItem): string {
  const facts = item.evaluation.facts.map((fact) => `<li>${displayText(fact)}</li>`).join("");
  const worth = item.evaluation.worth_trying
    ? `<span class="seal">${WORTH_TRYING_LABELS[item.evaluation.worth_trying]}</span>`
    : "";
  const meta = [
    item.evaluation.audience
      ? `<div><dt>适合谁</dt><dd>${displayText(item.evaluation.audience)}</dd></div>`
      : "",
    item.evaluation.limits
      ? `<div><dt>限度</dt><dd>${displayText(item.evaluation.limits)}</dd></div>`
      : "",
  ]
    .filter(Boolean)
    .join("");
  return `<section class="eval-block">
    <header class="eval-head">
      <h4>评鉴</h4>
      ${worth}
    </header>
    <div class="split">
      <section class="fact-box">
        <h3>事实</h3>
        <ul>${facts}</ul>
      </section>
      <section class="opinion-box">
        <h3>观点</h3>
        <p>${displayText(item.evaluation.opinion)}</p>
      </section>
    </div>
    ${meta ? `<dl class="eval-meta">${meta}</dl>` : ""}
  </section>`;
}

function relatedLinksLine(item: CatalogItem): string {
  if (!item.related_links || item.related_links.length === 0) {
    return "";
  }
  return `<p class="catalog-reports">相关链接 ${item.related_links
    .map(
      (href, index) =>
        `<a href="${escapeHtml(href)}" rel="noopener noreferrer">${index + 1}</a>`,
    )
    .join("、")}</p>`;
}

function catalogMedia(item: CatalogItem, className = "media"): string {
  if (item.image?.src) {
    const alt = item.image.alt || item.title;
    const credit = item.image.credit
      ? `<figcaption>${displayText(item.image.credit)}</figcaption>`
      : "";
    return `<figure class="${className}">
      <img src="${escapeHtml(item.image.src)}" alt="${escapeHtml(alt)}" loading="lazy">
      ${credit}
    </figure>`;
  }
  return `<figure class="${className} media-plate">${plate(item.title, CATALOG_KIND_LABELS[item.kind])}</figure>`;
}

function renderCatalogStory(item: CatalogItem, variant: "feature" | "brief"): string {
  const reportLinks =
    item.report_slugs && item.report_slugs.length > 0
      ? `<p class="catalog-reports">亦见于 ${item.report_slugs
          .map((slug) => `<a href="/r/${escapeHtml(slug)}">${escapeHtml(slug)}</a>`)
          .join("、")}</p>`
      : "";
  return `<article class="story story-${variant} catalog-story" id="${escapeHtml(item.id)}">
    ${catalogMedia(item, variant === "brief" ? "media media-brief" : "media")}
    <div class="story-copy">
      <p class="story-kicker">${CATALOG_KIND_LABELS[item.kind]}${item.is_sample ? " · 示例" : ""}</p>
      <h3><a href="/skills/${escapeHtml(item.id)}">${displayText(item.title)}</a></h3>
      ${catalogSourceLine(item)}
      ${engagementLine(item)}
      <p class="summary">${displayText(item.summary)}</p>
      ${item.excerpt ? `<blockquote class="excerpt"><p>${displayText(item.excerpt)}</p></blockquote>` : ""}
      ${item.verification ? `<p class="verify"><span>核对</span>${displayText(item.verification)}</p>` : ""}
      ${evaluationBlock(item)}
      ${relatedLinksLine(item)}
      ${reportLinks}
    </div>
  </article>`;
}

function catalogFilters(active?: CatalogKind): string {
  const allCurrent = !active ? ` aria-current="page"` : "";
  const links = [
    `<a href="/skills"${allCurrent}>全部</a>`,
    ...CATALOG_KINDS.map((kind) => {
      const current = active === kind ? ` aria-current="page"` : "";
      return `<a href="/skills?kind=${kind}"${current}>${CATALOG_KIND_LABELS[kind]}</a>`;
    }),
  ];
  return `<nav class="kind-filters" aria-label="按类别筛选">${links.join("")}</nav>`;
}

export function catalogKindFromQuery(value: string | null): CatalogKind | undefined {
  if (!value) {
    return undefined;
  }
  return CATALOG_KINDS.includes(value as CatalogKind) ? (value as CatalogKind) : undefined;
}

function layout(options: {
  title: string;
  path: string;
  body: string;
  siteOrigin: string;
  canonicalPath?: string;
}): string {
  const nav = [
    ["/", "首页"],
    ["/daily", "日报"],
    ["/weekly", "周报"],
    ["/monthly", "月报"],
    ["/skills", "技巧"],
  ]
    .map(([href, label]) => {
      const current = navCurrent(options.path, href) ? ` aria-current="page"` : "";
      return `<a href="${href}"${current}>${label}</a>`;
    })
    .join("");
  const canonical = options.canonicalPath
    ? `<link rel="canonical" href="${escapeHtml(options.siteOrigin + options.canonicalPath)}">`
    : "";

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <title>${escapeHtml(options.title)}</title>
  <meta name="description" content="AI 资讯日报、周报、月报，以及持续累积的智能体技巧与教程。公开阅读，无需登录。">
  ${canonical}
  <script>
    (function () {
      try {
        var stored = localStorage.getItem("x-news-theme");
        var theme = stored === "light" || stored === "dark"
          ? stored
          : (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
        document.documentElement.setAttribute("data-theme", theme);
        document.documentElement.style.colorScheme = theme;
      } catch (error) {}
    })();
  </script>
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500&family=Noto+Serif+SC:wght@400;600;700&display=swap">
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <a class="skip-link" href="#content">跳到正文</a>
  <div class="page">
    <header class="masthead">
      <div class="masthead-top">
        <p class="masthead-kicker">公开阅读 · 北京时间</p>
        <div class="masthead-tools">
          <nav class="nav" aria-label="站点导航">${nav}</nav>
          <button type="button" class="theme-toggle" id="theme-toggle" aria-pressed="false" aria-label="切换到深色主题">深色</button>
        </div>
      </div>
      <div class="masthead-brand">
        <p class="brand-mark">阅</p>
        <div>
          <h1><a href="/">AI 资讯报告</a></h1>
          <p>日报、周报、月报，以及技巧与教程。事实与观点分开写。</p>
        </div>
      </div>
    </header>
    <main id="content">
      ${options.body}
    </main>
    <footer class="site-footer">
      <p>本站只保存和展示已写好的报告与目录条目。标记为「示例」的页面用于检查版式，不是真实采集内容。配图来自来源帖或官方发布页；没有真实图片时使用文字版。公开地址：<a href="${escapeHtml(options.siteOrigin)}">${escapeHtml(options.siteOrigin.replace(/^https:\/\//, ""))}</a></p>
    </footer>
  </div>
  <script src="/theme.js" defer></script>
</body>
</html>`;
}

function reportMeta(report: ReportListItem): string {
  return `<p class="meta">
    <span class="seal">${kindLabel(report.kind)}</span>
    ${sampleBadge(report.is_sample)}
    <span>覆盖 ${displayText(periodLabel(report))}</span>
    <span>发布 ${escapeHtml(formatBeijingTime(report.published_at))}</span>
  </p>`;
}

function coverStory(report: Report | undefined, kind: ReportKind, featured: boolean): string {
  if (!report) {
    return `<article class="cover-card cover-empty">
      <p class="issue-kicker">${kindLabel(kind)}</p>
      <h2>还没有${kindLabel(kind)}</h2>
      <p>这一栏暂时空着。旧报告仍会保留自己的固定网址。</p>
    </article>`;
  }
  const lead = pickLead(report);
  const cover = coverItem(report);
  const media = cover
    ? mediaFigure(cover, kindLabel(kind), featured ? "media media-cover" : "media media-side")
    : `<figure class="media media-plate">${plate(report.title, kindLabel(kind))}</figure>`;
  return `<article class="cover-card${featured ? " cover-featured" : ""}">
    ${media}
    <div class="cover-copy">
      <p class="issue-kicker">${kindLabel(kind)}${report.is_sample ? " · 示例" : ""}</p>
      <h2><a href="/r/${escapeHtml(report.slug)}">${displayText(report.title)}</a></h2>
      ${reportMeta(report)}
      <p class="deck">${displayText(report.closing.summary)}</p>
      ${
        lead
          ? `<p class="cover-lead">本期先读：${displayText(lead.item.title)}</p>`
          : ""
      }
    </div>
  </article>`;
}

export function renderHome(
  latest: Record<ReportKind, Report | undefined>,
  siteOrigin: string,
  catalogCount = 0,
): string {
  return layout({
    title: "AI 资讯报告",
    path: "/",
    canonicalPath: "/",
    siteOrigin,
    body: `<section class="home-intro">
      <p class="issue-kicker">本期目录</p>
      <h2>先读最新一份，旧刊仍按原网址保存。</h2>
      <p class="deck">智能体技能、用法、原理、技巧、文章和教程另收入 <a href="/skills">技巧与教程目录</a>，目前 ${catalogCount} 条。同一条目只保存一次。</p>
    </section>
    <section class="home-covers">
      ${coverStory(latest.daily, "daily", true)}
      <div class="home-side">
        ${coverStory(latest.weekly, "weekly", false)}
        ${coverStory(latest.monthly, "monthly", false)}
      </div>
    </section>`,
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
      : `<ol class="archive-list">
        ${reports
          .map(
            (report, index) => `<li>
              <span class="archive-index">${String(index + 1).padStart(2, "0")}</span>
              <div>
                <a href="/r/${escapeHtml(report.slug)}">${displayText(report.title)}</a>
                ${reportMeta(report)}
              </div>
            </li>`,
          )
          .join("")}
      </ol>`;

  return layout({
    title: `${kindLabel(kind)}归档 · AI 资讯报告`,
    path: `/${kind}`,
    canonicalPath: `/${kind}`,
    siteOrigin,
    body: `<section class="home-intro">
      <p class="issue-kicker">${kindLabel(kind)}归档</p>
      <h2>按发布时间从新到旧排列。打开任意一份后，网址保持不变。</h2>
    </section>
    ${items}`,
  });
}

function renderStory(
  item: ReportItem,
  sectionLabel: string,
  variant: "lead" | "feature" | "brief",
): string {
  return `<article class="story story-${variant}">
    ${mediaFigure(item, sectionLabel, variant === "brief" ? "media media-brief" : "media")}
    <div class="story-copy">
      <p class="story-kicker">${displayText(sectionLabel)}</p>
      <h3>${displayText(item.title)}</h3>
      ${sourceLine(item)}
      ${engagementLine(item)}
      <p class="summary">${displayText(item.summary)}</p>
      ${excerptBlock(item)}
      ${verificationMark(item)}
      ${developerNote(item)}
    </div>
  </article>`;
}

export function renderReport(
  report: Report,
  siteOrigin: string,
  catalogById: Map<string, CatalogItem> = new Map(),
): string {
  const sampleNotice = report.is_sample
    ? `<div class="notice"><strong>示例报告。</strong> 本页用于检查版式，内容是虚构的，不是真实采集新闻。</div>`
    : "";
  const lead = pickLead(report);
  const leadHtml = lead
    ? `<section class="lead-block">
        <p class="issue-kicker">本期先读 · ${displayText(lead.sectionLabel)}</p>
        ${renderStory(lead.item, lead.sectionLabel, "lead")}
      </section>`
    : "";

  const toc = SECTION_LABELS.map(({ key, label, index }) => {
    const count = report.sections[key].length;
    return `<a href="#${key}"><span>${index}</span>${label}<em>${count}</em></a>`;
  }).join("");

  const sections = SECTION_LABELS.map(({ key, label, index }) => {
    if (key === "skills_tutorials") {
      const ids = report.sections.skills_tutorials;
      const items = ids
        .map((id) => catalogById.get(id))
        .filter((item): item is CatalogItem => Boolean(item));
      const missing = ids.filter((id) => !catalogById.has(id));
      let body = "";
      if (ids.length === 0) {
        body = `<p class="empty">本栏暂无条目。</p>`;
      } else {
        body = items
          .map((item, itemIndex) => renderCatalogStory(item, itemIndex === 0 ? "feature" : "brief"))
          .join("");
        if (missing.length > 0) {
          body += `<p class="empty">有 ${missing.length} 条目录引用尚未写入目录库。</p>`;
        }
      }
      return `<section class="section" id="${key}">
        <header class="section-head">
          <span>${index}</span>
          <h2>${label}</h2>
        </header>
        <p class="help">智能体技能、用法、原理、技巧、文章和教程。条目正文保存在目录中，报告只引用同一编号。完整目录见 <a href="/skills">/skills</a>。</p>
        <div class="story-list">${body}</div>
      </section>`;
    }

    const items = report.sections[key].filter((item) => item !== lead?.item);
    const hint =
      key === "new_harnesses"
        ? `<p class="help">编程智能体运行框架，例如 Codex CLI、Claude Code、DeepSeek Harness、Pi、oh-my-pi、OpenCode。</p>`
        : "";
    let body = "";
    if (report.sections[key].length === 0) {
      body = `<p class="empty">本栏暂无条目。</p>`;
    } else if (items.length === 0) {
      body = `<p class="empty">本栏条目已在上方「本期先读」展开。</p>`;
    } else {
      body = items
        .map((item, itemIndex) =>
          renderStory(item, label, itemIndex === 0 && item.image ? "feature" : "brief"),
        )
        .join("");
    }
    return `<section class="section" id="${key}">
      <header class="section-head">
        <span>${index}</span>
        <h2>${label}</h2>
      </header>
      ${hint}
      <div class="story-list">${body}</div>
    </section>`;
  }).join("");

  const facts = report.closing.facts.map((item) => `<li>${displayText(item)}</li>`).join("");
  const opinions = report.closing.opinions
    .map((item) => `<li>${displayText(item)}</li>`)
    .join("");

  return layout({
    title: `${report.title} · AI 资讯报告`,
    path: `/r/${report.slug}`,
    canonicalPath: `/r/${report.slug}`,
    siteOrigin,
    body: `${sampleNotice}
    <article class="report">
      <header class="issue-head">
        <p class="issue-kicker">${kindLabel(report.kind)} · ${displayText(periodLabel(report))}</p>
        <h2>${displayText(report.title)}</h2>
        ${reportMeta(report)}
        <p class="deck">${displayText(report.closing.summary)}</p>
      </header>
      <nav class="toc" aria-label="本期栏目">${toc}</nav>
      ${leadHtml}
      ${sections}
      <section class="closing">
        <header class="section-head">
          <span>跋</span>
          <h2>综述与分析</h2>
        </header>
        <p class="closing-summary">${displayText(report.closing.summary)}</p>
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

export function renderCatalog(
  items: CatalogItem[],
  siteOrigin: string,
  kind?: CatalogKind,
): string {
  const sampleNotice = items.some((item) => item.is_sample)
    ? `<div class="notice"><strong>含示例条目。</strong> 标有「示例」的内容用于检查版式，不是真实采集。</div>`
    : "";
  const kindIndexes = ["壹", "贰", "叁", "肆", "伍", "陆"];
  const grouped = (kind ? [kind] : CATALOG_KINDS)
    .map((groupKind) => {
      const groupItems = items.filter((item) => item.kind === groupKind);
      const body =
        groupItems.length === 0
          ? `<p class="empty">这一类暂时没有条目。</p>`
          : groupItems
              .map((item, index) => renderCatalogStory(item, index === 0 ? "feature" : "brief"))
              .join("");
      const indexLabel = kindIndexes[CATALOG_KINDS.indexOf(groupKind)] ?? "";
      return `<section class="section" id="${groupKind}">
        <header class="section-head">
          <span>${indexLabel}</span>
          <h2>${CATALOG_KIND_LABELS[groupKind]}</h2>
        </header>
        <div class="story-list">${body}</div>
      </section>`;
    })
    .join("");

  return layout({
    title: kind
      ? `${CATALOG_KIND_LABELS[kind]} · 技巧与教程`
      : "技巧与教程 · AI 资讯报告",
    path: "/skills",
    canonicalPath: kind ? `/skills?kind=${kind}` : "/skills",
    siteOrigin,
    body: `${sampleNotice}
    <section class="home-intro">
      <p class="issue-kicker">持续累积</p>
      <h2>技巧与教程目录</h2>
      <p class="deck">这里保存从 X 收集的智能体技能、用法、原理、技巧、文章和教程。每条都分开写事实与观点，并说明是否值得尝试、适合谁、限度在哪里。同一来源只保留一条。</p>
    </section>
    ${catalogFilters(kind)}
    ${items.length === 0 ? `<p class="empty">目录暂时没有条目。</p>` : grouped}`,
  });
}

export function renderCatalogItem(item: CatalogItem, siteOrigin: string): string {
  const sampleNotice = item.is_sample
    ? `<div class="notice"><strong>示例条目。</strong> 本页用于检查版式，内容是虚构的，不是真实采集。</div>`
    : "";
  return layout({
    title: `${item.title} · 技巧与教程`,
    path: `/skills/${item.id}`,
    canonicalPath: `/skills/${item.id}`,
    siteOrigin,
    body: `${sampleNotice}
    <article class="report">
      <header class="issue-head">
        <p class="issue-kicker">${CATALOG_KIND_LABELS[item.kind]}</p>
        <h2>${displayText(item.title)}</h2>
        <p class="meta">
          ${item.is_sample ? sampleBadge(true) : ""}
          <span>收入 ${escapeHtml(formatBeijingTime(item.collected_at))}</span>
        </p>
      </header>
      ${renderCatalogStory(item, "feature")}
      <p class="help"><a href="/skills">返回目录</a></p>
    </article>`,
  });
}

export function renderNotFound(
  siteOrigin: string,
  message = "没有找到这个页面。",
  path = "",
): string {
  return layout({
    title: "未找到 · AI 资讯报告",
    path,
    siteOrigin,
    body: `<section class="home-intro"><p class="issue-kicker">未找到</p><h2>${escapeHtml(message)}</h2></section>`,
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
