export type ReportKind = "daily" | "weekly" | "monthly";

export type ReportImage = {
  src: string;
  alt?: string;
  credit?: string;
};

export type ReportEngagement = {
  likes?: number;
  reposts?: number;
  replies?: number;
  views?: number;
};

export type ReportItem = {
  title: string;
  summary: string;
  source_url?: string;
  timestamp?: string;
  source_account?: string;
  source_name?: string;
  excerpt?: string;
  image?: ReportImage;
  engagement?: ReportEngagement;
  verification?: string;
  developer_note?: string;
};

export type CatalogKind =
  | "agent_skill"
  | "usage"
  | "principle"
  | "technique"
  | "article"
  | "tutorial";

export type WorthTrying = "yes" | "conditional" | "no";

export type CatalogEvaluation = {
  facts: string[];
  opinion: string;
  worth_trying?: WorthTrying;
  audience?: string;
  limits?: string;
};

export type CatalogItem = {
  id: string;
  kind: CatalogKind;
  title: string;
  summary: string;
  source_url: string;
  timestamp: string;
  source_account: string;
  source_name?: string;
  excerpt?: string;
  image?: ReportImage;
  engagement?: ReportEngagement;
  is_sample: boolean;
  collected_at: string;
  report_slugs?: string[];
  verification?: string;
  related_links?: string[];
  evaluation: CatalogEvaluation;
};

export type ReportSections = {
  new_models: ReportItem[];
  new_harnesses: ReportItem[];
  new_tools: ReportItem[];
  other_news: ReportItem[];
  skills_tutorials: string[];
};

export type ReportClosing = {
  summary: string;
  facts: string[];
  opinions: string[];
};

export type Report = {
  slug: string;
  kind: ReportKind;
  title: string;
  period_start: string;
  period_end: string;
  published_at: string;
  is_sample: boolean;
  sections: ReportSections;
  closing: ReportClosing;
};

export type ReportListItem = {
  slug: string;
  kind: ReportKind;
  title: string;
  period_start: string;
  period_end: string;
  published_at: string;
  is_sample: boolean;
};

export const KIND_LABELS: Record<ReportKind, string> = {
  daily: "日报",
  weekly: "周报",
  monthly: "月报",
};

export const SECTION_LABELS: Array<{
  key: keyof ReportSections;
  label: string;
  index: string;
}> = [
  { key: "new_models", label: "新大模型", index: "壹" },
  { key: "new_harnesses", label: "新 Harness", index: "贰" },
  { key: "new_tools", label: "新工具软件", index: "叁" },
  { key: "other_news", label: "其他热点新闻", index: "肆" },
  { key: "skills_tutorials", label: "技巧与教程", index: "伍" },
];

export const CATALOG_KIND_LABELS: Record<CatalogKind, string> = {
  agent_skill: "智能体技能",
  usage: "用法",
  principle: "原理",
  technique: "技巧",
  article: "文章",
  tutorial: "教程",
};

export const CATALOG_KINDS: CatalogKind[] = [
  "agent_skill",
  "usage",
  "principle",
  "technique",
  "article",
  "tutorial",
];

export const WORTH_TRYING_LABELS: Record<WorthTrying, string> = {
  yes: "值得一试",
  conditional: "视情况再试",
  no: "暂不建议",
};

export const NEWS_SECTION_KEYS: Array<Exclude<keyof ReportSections, "skills_tutorials">> = [
  "new_models",
  "new_harnesses",
  "new_tools",
  "other_news",
];
