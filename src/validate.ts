import type {
  Report,
  ReportEngagement,
  ReportImage,
  ReportItem,
  ReportKind,
  ReportSections,
} from "./types";

const KINDS = new Set<ReportKind>(["daily", "weekly", "monthly"]);
const SLUG_RE =
  /^(daily-[0-9]{4}-[0-9]{2}-[0-9]{2}|weekly-[0-9]{4}-W[0-9]{2}|monthly-[0-9]{4}-[0-9]{2})$/;
const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const SECTION_KEYS: Array<keyof ReportSections> = [
  "new_models",
  "new_harnesses",
  "new_tools",
  "other_news",
];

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

  const sections = {} as ReportSections;
  for (const key of SECTION_KEYS) {
    sections[key] = parseItems(input.sections[key], `sections.${key}`);
  }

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
