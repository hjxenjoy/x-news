import type {
  CatalogEvaluation,
  CatalogItem,
  CatalogKind,
  Report,
  ReportEngagement,
  ReportImage,
  ReportItem,
  ReportKind,
  ReportSections,
  WorthTrying,
} from "./types";
import { NEWS_SECTION_KEYS } from "./types";

const KINDS = new Set<ReportKind>(["daily", "weekly", "monthly"]);
const CATALOG_KINDS = new Set<CatalogKind>([
  "agent_skill",
  "usage",
  "principle",
  "technique",
  "article",
  "tutorial",
]);
const WORTH_TRYING = new Set<WorthTrying>(["yes", "conditional", "no"]);
const SLUG_RE =
  /^(daily-[0-9]{4}-[0-9]{2}-[0-9]{2}|weekly-[0-9]{4}-W[0-9]{2}|monthly-[0-9]{4}-[0-9]{2})$/;
const CATALOG_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

export class ReportValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReportValidationError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new ReportValidationError(`${field} 必须是非空字符串`);
  }
  return value.trim();
}

function optionalUrl(value: unknown, field: string): string | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  const url = requireString(value, field);
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new ReportValidationError(`${field} 不是合法 URL`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new ReportValidationError(`${field} 只接受 http 或 https 链接`);
  }
  return url;
}

function optionalText(value: unknown, field: string): string | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  return requireString(value, field);
}

function optionalCount(value: unknown, field: string): number | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || !Number.isInteger(value)) {
    throw new ReportValidationError(`${field} 必须是非负整数`);
  }
  return value;
}

function optionalImageSrc(value: unknown, field: string): string {
  const src = requireString(value, field);
  if (src.startsWith("/media/") && !src.includes("..") && !src.includes("\\")) {
    return src;
  }
  return optionalUrl(src, field) ?? src;
}

function parseImage(value: unknown, field: string): ReportImage | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  if (!isRecord(value)) {
    throw new ReportValidationError(`${field} 必须是对象`);
  }
  const image: ReportImage = {
    src: optionalImageSrc(value.src, `${field}.src`),
  };
  const alt = optionalText(value.alt, `${field}.alt`);
  const credit = optionalText(value.credit, `${field}.credit`);
  if (alt) {
    image.alt = alt;
  }
  if (credit) {
    image.credit = credit;
  }
  return image;
}

function parseEngagement(value: unknown, field: string): ReportEngagement | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  if (!isRecord(value)) {
    throw new ReportValidationError(`${field} 必须是对象`);
  }
  const engagement: ReportEngagement = {};
  const likes = optionalCount(value.likes, `${field}.likes`);
  const reposts = optionalCount(value.reposts, `${field}.reposts`);
  const replies = optionalCount(value.replies, `${field}.replies`);
  const views = optionalCount(value.views, `${field}.views`);
  if (likes !== undefined) engagement.likes = likes;
  if (reposts !== undefined) engagement.reposts = reposts;
  if (replies !== undefined) engagement.replies = replies;
  if (views !== undefined) engagement.views = views;
  return Object.keys(engagement).length > 0 ? engagement : undefined;
}

function parseItem(value: unknown, field: string): ReportItem {
  if (!isRecord(value)) {
    throw new ReportValidationError(`${field} 必须是对象`);
  }
  const item: ReportItem = {
    title: requireString(value.title, `${field}.title`),
    summary: requireString(value.summary, `${field}.summary`),
  };
  const sourceUrl = optionalUrl(value.source_url, `${field}.source_url`);
  if (sourceUrl) {
    item.source_url = sourceUrl;
  }
  if (value.timestamp !== undefined && value.timestamp !== null && value.timestamp !== "") {
    item.timestamp = requireString(value.timestamp, `${field}.timestamp`);
  }
  const sourceAccount = optionalText(value.source_account, `${field}.source_account`);
  const sourceName = optionalText(value.source_name, `${field}.source_name`);
  const excerpt = optionalText(value.excerpt, `${field}.excerpt`);
  const verification = optionalText(value.verification, `${field}.verification`);
  const developerNote = optionalText(value.developer_note, `${field}.developer_note`);
  const image = parseImage(value.image, `${field}.image`);
  const engagement = parseEngagement(value.engagement, `${field}.engagement`);
  if (sourceAccount) item.source_account = sourceAccount;
  if (sourceName) item.source_name = sourceName;
  if (excerpt) item.excerpt = excerpt;
  if (verification) item.verification = verification;
  if (developerNote) item.developer_note = developerNote;
  if (image) item.image = image;
  if (engagement) item.engagement = engagement;
  return item;
}

function parseItems(value: unknown, field: string): ReportItem[] {
  if (!Array.isArray(value)) {
    throw new ReportValidationError(`${field} 必须是数组`);
  }
  return value.map((item, index) => parseItem(item, `${field}[${index}]`));
}

function parseStringList(value: unknown, field: string): string[] {
  if (!Array.isArray(value)) {
    throw new ReportValidationError(`${field} 必须是数组`);
  }
  return value.map((item, index) => requireString(item, `${field}[${index}]`));
}

function requireXUrl(value: unknown, field: string): string {
  const url = optionalUrl(value, field);
  if (!url) {
    throw new ReportValidationError(`${field} 必须是非空字符串`);
  }
  const host = new URL(url).hostname.replace(/^www\./, "");
  if (host !== "x.com" && host !== "twitter.com") {
    throw new ReportValidationError(`${field} 必须是 X 原帖链接`);
  }
  return url;
}

function parseEvaluation(value: unknown, field: string): CatalogEvaluation {
  if (!isRecord(value)) {
    throw new ReportValidationError(`${field} 必须是对象`);
  }
  const facts = parseStringList(value.facts, `${field}.facts`);
  if (facts.length === 0) {
    throw new ReportValidationError(`${field}.facts 至少需要一条事实`);
  }
  const evaluation: CatalogEvaluation = {
    facts,
    opinion: requireString(value.opinion, `${field}.opinion`),
  };
  if (value.worth_trying !== undefined && value.worth_trying !== null && value.worth_trying !== "") {
    const worthTrying = requireString(value.worth_trying, `${field}.worth_trying`);
    if (!WORTH_TRYING.has(worthTrying as WorthTrying)) {
      throw new ReportValidationError(`${field}.worth_trying 必须是 yes、conditional 或 no`);
    }
    evaluation.worth_trying = worthTrying as WorthTrying;
  }
  const audience = optionalText(value.audience, `${field}.audience`);
  const limits = optionalText(value.limits, `${field}.limits`);
  if (audience) evaluation.audience = audience;
  if (limits) evaluation.limits = limits;
  return evaluation;
}

function parseRelatedLinks(value: unknown, field: string): string[] | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  if (!Array.isArray(value)) {
    throw new ReportValidationError(`${field} 必须是数组`);
  }
  const links = value.map((item, index) => {
    const url = optionalUrl(item, `${field}[${index}]`);
    if (!url) {
      throw new ReportValidationError(`${field}[${index}] 必须是合法 URL`);
    }
    return url;
  });
  return links.length > 0 ? links : undefined;
}

function parseReportSlugs(value: unknown, field: string): string[] | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  if (!Array.isArray(value)) {
    throw new ReportValidationError(`${field} 必须是数组`);
  }
  const slugs = value.map((item, index) => {
    const slug = requireString(item, `${field}[${index}]`);
    if (!SLUG_RE.test(slug)) {
      throw new ReportValidationError(`${field}[${index}] 不是合法报告 slug`);
    }
    return slug;
  });
  return slugs.length > 0 ? slugs : undefined;
}

export function parseCatalogItem(input: unknown, field = "catalog"): CatalogItem {
  if (!isRecord(input)) {
    throw new ReportValidationError(`${field} 必须是 JSON 对象`);
  }
  const id = requireString(input.id, `${field}.id`);
  if (!CATALOG_ID_RE.test(id)) {
    throw new ReportValidationError(`${field}.id 只能使用小写字母、数字和连字符`);
  }
  const kindRaw = requireString(input.kind, `${field}.kind`);
  if (!CATALOG_KINDS.has(kindRaw as CatalogKind)) {
    throw new ReportValidationError(
      `${field}.kind 必须是 agent_skill、usage、principle、technique、article 或 tutorial`,
    );
  }
  if (typeof input.is_sample !== "boolean") {
    throw new ReportValidationError(`${field}.is_sample 必须是布尔值`);
  }

  const item: CatalogItem = {
    id,
    kind: kindRaw as CatalogKind,
    title: requireString(input.title, `${field}.title`),
    summary: requireString(input.summary, `${field}.summary`),
    source_url: requireXUrl(input.source_url, `${field}.source_url`),
    timestamp: requireString(input.timestamp, `${field}.timestamp`),
    source_account: requireString(input.source_account, `${field}.source_account`),
    is_sample: input.is_sample,
    collected_at: requireString(input.collected_at, `${field}.collected_at`),
    evaluation: parseEvaluation(input.evaluation, `${field}.evaluation`),
  };
  const sourceName = optionalText(input.source_name, `${field}.source_name`);
  const excerpt = optionalText(input.excerpt, `${field}.excerpt`);
  const image = parseImage(input.image, `${field}.image`);
  const engagement = parseEngagement(input.engagement, `${field}.engagement`);
  const reportSlugs = parseReportSlugs(input.report_slugs, `${field}.report_slugs`);
  const verification = optionalText(input.verification, `${field}.verification`);
  const relatedLinks = parseRelatedLinks(input.related_links, `${field}.related_links`);
  if (sourceName) item.source_name = sourceName;
  if (excerpt) item.excerpt = excerpt;
  if (image) item.image = image;
  if (engagement) item.engagement = engagement;
  if (reportSlugs) item.report_slugs = reportSlugs;
  if (verification) item.verification = verification;
  if (relatedLinks) item.related_links = relatedLinks;
  return item;
}

function parseSkillIds(value: unknown, field: string): string[] {
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new ReportValidationError(`${field} 必须是数组`);
  }
  const ids: string[] = [];
  const seen = new Set<string>();
  value.forEach((entry, index) => {
    const id =
      typeof entry === "string"
        ? requireString(entry, `${field}[${index}]`)
        : isRecord(entry)
          ? requireString(entry.id, `${field}[${index}].id`)
          : "";
    if (!id) {
      throw new ReportValidationError(`${field}[${index}] 必须是目录条目 id，或带 id 的目录条目`);
    }
    if (!CATALOG_ID_RE.test(id)) {
      throw new ReportValidationError(`${field}[${index}] 不是合法目录条目 id`);
    }
    if (seen.has(id)) {
      throw new ReportValidationError(`${field} 中有重复的 id：${id}`);
    }
    seen.add(id);
    ids.push(id);
  });
  return ids;
}

export function embeddedCatalogItems(value: unknown, field: string): CatalogItem[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry, index) =>
    isRecord(entry) ? [parseCatalogItem(entry, `${field}[${index}]`)] : [],
  );
}

function expectedSlugPrefix(kind: ReportKind): string {
  return `${kind}-`;
}

export function parseReport(input: unknown): Report {
  if (!isRecord(input)) {
    throw new ReportValidationError("报告必须是 JSON 对象");
  }

  const kindRaw = requireString(input.kind, "kind");
  if (!KINDS.has(kindRaw as ReportKind)) {
    throw new ReportValidationError("kind 必须是 daily、weekly 或 monthly");
  }
  const kind = kindRaw as ReportKind;

  const slug = requireString(input.slug, "slug");
  if (!SLUG_RE.test(slug) || !slug.startsWith(expectedSlugPrefix(kind))) {
    throw new ReportValidationError("slug 与 kind 不匹配，或格式不正确");
  }

  const periodStart = requireString(input.period_start, "period_start");
  const periodEnd = requireString(input.period_end, "period_end");
  if (!DATE_RE.test(periodStart) || !DATE_RE.test(periodEnd)) {
    throw new ReportValidationError("period_start 和 period_end 必须是 YYYY-MM-DD");
  }

  if (typeof input.is_sample !== "boolean") {
    throw new ReportValidationError("is_sample 必须是布尔值");
  }

  if (!isRecord(input.sections)) {
    throw new ReportValidationError("sections 必须是对象");
  }
  if (!isRecord(input.closing)) {
    throw new ReportValidationError("closing 必须是对象");
  }

  const sections = {
    new_models: [],
    new_harnesses: [],
    new_tools: [],
    other_news: [],
    skills_tutorials: [],
  } as ReportSections;
  for (const key of NEWS_SECTION_KEYS) {
    sections[key] = parseItems(input.sections[key], `sections.${key}`);
  }
  sections.skills_tutorials = parseSkillIds(
    input.sections.skills_tutorials,
    "sections.skills_tutorials",
  );

  return {
    slug,
    kind,
    title: requireString(input.title, "title"),
    period_start: periodStart,
    period_end: periodEnd,
    published_at: requireString(input.published_at, "published_at"),
    is_sample: input.is_sample,
    sections,
    closing: {
      summary: requireString(input.closing.summary, "closing.summary"),
      facts: parseStringList(input.closing.facts, "closing.facts"),
      opinions: parseStringList(input.closing.opinions, "closing.opinions"),
    },
  };
}
