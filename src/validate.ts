import type { Report, ReportItem, ReportKind, ReportSections } from "./types";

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
