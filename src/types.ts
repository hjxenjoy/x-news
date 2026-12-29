export type ReportKind = "daily" | "weekly" | "monthly";

export type ReportItem = {
  title: string;
  summary: string;
  source_url?: string;
  timestamp?: string;
};

export type ReportSections = {
  new_models: ReportItem[];
  new_harnesses: ReportItem[];
  new_tools: ReportItem[];
  other_news: ReportItem[];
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
}> = [
  { key: "new_models", label: "新大模型" },
  { key: "new_harnesses", label: "新 Harness" },
  { key: "new_tools", label: "新工具软件" },
  { key: "other_news", label: "其他热点新闻" },
];
