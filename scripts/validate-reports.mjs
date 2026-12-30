#!/usr/bin/env node
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const reportsDir = path.join(root, "reports");
const KINDS = new Set(["daily", "weekly", "monthly"]);
const SLUG_RE =
  /^(daily-[0-9]{4}-[0-9]{2}-[0-9]{2}|weekly-[0-9]{4}-W[0-9]{2}|monthly-[0-9]{4}-[0-9]{2})$/;
const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const SECTIONS = ["new_models", "new_harnesses", "new_tools", "other_news"];
const CATALOG_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function fail(file, message) {
  throw new Error(`${file}: ${message}`);
}

function requireString(file, value, field) {
  if (typeof value !== "string" || value.trim() === "") {
    fail(file, `${field} 必须是非空字符串`);
  }
}

function validateItem(file, item, field) {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    fail(file, `${field} 必须是对象`);
  }
  requireString(file, item.title, `${field}.title`);
  requireString(file, item.summary, `${field}.summary`);
  if (item.source_url) {
    let parsed;
    try {
      parsed = new URL(item.source_url);
    } catch {
      fail(file, `${field}.source_url 不是合法 URL`);
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      fail(file, `${field}.source_url 只接受 http 或 https`);
    }
  }
  for (const key of ["source_account", "source_name", "excerpt", "verification", "developer_note"]) {
    if (item[key] !== undefined) {
      requireString(file, item[key], `${field}.${key}`);
    }
  }
  if (item.image !== undefined) {
    if (!item.image || typeof item.image !== "object" || Array.isArray(item.image)) {
      fail(file, `${field}.image 必须是对象`);
    }
    requireString(file, item.image.src, `${field}.image.src`);
    const src = item.image.src;
    if (!(src.startsWith("/media/") && !src.includes(".."))) {
      let parsed;
      try {
        parsed = new URL(src);
      } catch {
        fail(file, `${field}.image.src 必须是 /media/ 路径或合法 URL`);
      }
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        fail(file, `${field}.image.src 只接受 /media/、http 或 https`);
      }
    }
  }
  if (item.engagement !== undefined) {
    if (!item.engagement || typeof item.engagement !== "object" || Array.isArray(item.engagement)) {
      fail(file, `${field}.engagement 必须是对象`);
    }
    for (const key of ["likes", "reposts", "replies", "views"]) {
      const value = item.engagement[key];
      if (value !== undefined && (!Number.isInteger(value) || value < 0)) {
        fail(file, `${field}.engagement.${key} 必须是非负整数`);
      }
    }
  }
}

function validateReport(file, report) {
  if (!report || typeof report !== "object" || Array.isArray(report)) {
    fail(file, "报告必须是 JSON 对象");
  }
  requireString(file, report.slug, "slug");
  requireString(file, report.kind, "kind");
  requireString(file, report.title, "title");
  requireString(file, report.period_start, "period_start");
  requireString(file, report.period_end, "period_end");
  requireString(file, report.published_at, "published_at");
  if (!KINDS.has(report.kind)) {
    fail(file, "kind 必须是 daily、weekly 或 monthly");
  }
  if (!SLUG_RE.test(report.slug) || !report.slug.startsWith(`${report.kind}-`)) {
    fail(file, "slug 与 kind 不匹配，或格式不正确");
  }
  if (path.basename(file, ".json") !== report.slug) {
    fail(file, "文件名必须与 slug 一致");
  }
  if (!DATE_RE.test(report.period_start) || !DATE_RE.test(report.period_end)) {
    fail(file, "period_start 和 period_end 必须是 YYYY-MM-DD");
  }
  if (typeof report.is_sample !== "boolean") {
    fail(file, "is_sample 必须是布尔值");
  }
  if (report.is_sample && !String(report.title).includes("示例")) {
    fail(file, "示例报告的标题必须包含「示例」");
  }
  if (!report.sections || typeof report.sections !== "object") {
    fail(file, "sections 必须是对象");
  }
  for (const key of SECTIONS) {
    if (!Array.isArray(report.sections[key])) {
      fail(file, `sections.${key} 必须是数组`);
    }
    report.sections[key].forEach((item, index) => {
      validateItem(file, item, `sections.${key}[${index}]`);
    });
  }
  if (report.sections.skills_tutorials !== undefined) {
    if (!Array.isArray(report.sections.skills_tutorials)) {
      fail(file, "sections.skills_tutorials 必须是数组");
    }
    const seen = new Set();
    report.sections.skills_tutorials.forEach((id, index) => {
      requireString(file, id, `sections.skills_tutorials[${index}]`);
      if (!CATALOG_ID_RE.test(id)) {
        fail(file, `sections.skills_tutorials[${index}] 不是合法目录条目 id`);
      }
      if (seen.has(id)) {
        fail(file, `sections.skills_tutorials 中有重复的 id：${id}`);
      }
      seen.add(id);
    });
  }
  if (!report.closing || typeof report.closing !== "object") {
    fail(file, "closing 必须是对象");
  }
  requireString(file, report.closing.summary, "closing.summary");
  if (!Array.isArray(report.closing.facts) || !Array.isArray(report.closing.opinions)) {
    fail(file, "closing.facts 和 closing.opinions 必须是数组");
  }
}

const files = (await readdir(reportsDir))
  .filter((name) => name.endsWith(".json") && name !== "schema.json")
  .sort();

if (files.length === 0) {
  throw new Error("reports/ 中没有报告文件");
}

const kinds = new Set();
for (const name of files) {
  const file = path.join("reports", name);
  const report = JSON.parse(await readFile(path.join(reportsDir, name), "utf8"));
  validateReport(file, report);
  kinds.add(report.kind);
}

for (const kind of KINDS) {
  if (!kinds.has(kind)) {
    throw new Error(`缺少 ${kind} 示例或报告`);
  }
}

console.log(`validated ${files.length} report file(s)`);
