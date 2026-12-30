#!/usr/bin/env node
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalogDir = path.join(root, "catalog", "items");
const reportsDir = path.join(root, "reports");
const KINDS = new Set(["agent_skill", "usage", "principle", "technique", "article", "tutorial"]);
const WORTH = new Set(["yes", "conditional", "no"]);
const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLUG_RE =
  /^(daily-[0-9]{4}-[0-9]{2}-[0-9]{2}|weekly-[0-9]{4}-W[0-9]{2}|monthly-[0-9]{4}-[0-9]{2})$/;

function fail(file, message) {
  throw new Error(`${file}: ${message}`);
}

function requireString(file, value, field) {
  if (typeof value !== "string" || value.trim() === "") {
    fail(file, `${field} 必须是非空字符串`);
  }
}

function validateItem(file, item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    fail(file, "目录条目必须是 JSON 对象");
  }
  requireString(file, item.id, "id");
  if (!ID_RE.test(item.id)) {
    fail(file, "id 只能使用小写字母、数字和连字符");
  }
  if (path.basename(file, ".json") !== item.id) {
    fail(file, "文件名必须与 id 一致");
  }
  requireString(file, item.kind, "kind");
  if (!KINDS.has(item.kind)) {
    fail(file, "kind 必须是 agent_skill、usage、principle、technique、article 或 tutorial");
  }
  requireString(file, item.title, "title");
  requireString(file, item.summary, "summary");
  requireString(file, item.source_url, "source_url");
  let parsed;
  try {
    parsed = new URL(item.source_url);
  } catch {
    fail(file, "source_url 不是合法 URL");
  }
  const host = parsed.hostname.replace(/^www\./, "");
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    fail(file, "source_url 只接受 http 或 https");
  }
  if (host !== "x.com" && host !== "twitter.com") {
    fail(file, "source_url 必须是 X 原帖链接");
  }
  requireString(file, item.timestamp, "timestamp");
  requireString(file, item.source_account, "source_account");
  requireString(file, item.collected_at, "collected_at");
  if (typeof item.is_sample !== "boolean") {
    fail(file, "is_sample 必须是布尔值");
  }
  if (item.is_sample && !String(item.title).includes("示例")) {
    fail(file, "示例条目的标题必须包含「示例」");
  }
  if (item.report_slugs !== undefined) {
    if (!Array.isArray(item.report_slugs)) {
      fail(file, "report_slugs 必须是数组");
    }
    item.report_slugs.forEach((slug, index) => {
      requireString(file, slug, `report_slugs[${index}]`);
      if (!SLUG_RE.test(slug)) {
        fail(file, `report_slugs[${index}] 不是合法报告 slug`);
      }
    });
  }
  if (!item.evaluation || typeof item.evaluation !== "object") {
    fail(file, "evaluation 必须是对象");
  }
  if (!Array.isArray(item.evaluation.facts) || item.evaluation.facts.length === 0) {
    fail(file, "evaluation.facts 至少需要一条事实");
  }
  item.evaluation.facts.forEach((fact, index) => {
    requireString(file, fact, `evaluation.facts[${index}]`);
  });
  requireString(file, item.evaluation.opinion, "evaluation.opinion");
  if (item.evaluation.audience !== undefined) {
    requireString(file, item.evaluation.audience, "evaluation.audience");
  }
  if (item.evaluation.limits !== undefined) {
    requireString(file, item.evaluation.limits, "evaluation.limits");
  }
  if (
    item.evaluation.worth_trying !== undefined &&
    !WORTH.has(item.evaluation.worth_trying)
  ) {
    fail(file, "evaluation.worth_trying 必须是 yes、conditional 或 no");
  }
  if (item.verification !== undefined) {
    requireString(file, item.verification, "verification");
  }
  if (item.related_links !== undefined) {
    if (!Array.isArray(item.related_links)) {
      fail(file, "related_links 必须是数组");
    }
    item.related_links.forEach((href, index) => {
      requireString(file, href, `related_links[${index}]`);
      let parsed;
      try {
        parsed = new URL(href);
      } catch {
        fail(file, `related_links[${index}] 不是合法 URL`);
      }
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        fail(file, `related_links[${index}] 只接受 http 或 https`);
      }
    });
  }
}

const files = (await readdir(catalogDir).catch(() => []))
  .filter((name) => name.endsWith(".json"))
  .sort();

const ids = new Set();
const urls = new Set();
for (const name of files) {
  const file = path.join("catalog/items", name);
  const item = JSON.parse(await readFile(path.join(catalogDir, name), "utf8"));
  validateItem(file, item);
  if (ids.has(item.id)) {
    fail(file, `重复的 id：${item.id}`);
  }
  if (urls.has(item.source_url)) {
    fail(file, `重复的 source_url：${item.source_url}`);
  }
  ids.add(item.id);
  urls.add(item.source_url);
}

const reportFiles = (await readdir(reportsDir))
  .filter((name) => name.endsWith(".json") && name !== "schema.json")
  .sort();
for (const name of reportFiles) {
  const file = path.join("reports", name);
  const report = JSON.parse(await readFile(path.join(reportsDir, name), "utf8"));
  for (const id of report.sections?.skills_tutorials ?? []) {
    if (!ids.has(id)) {
      fail(file, `sections.skills_tutorials 引用了目录中不存在的 id：${id}`);
    }
  }
}

console.log(`validated ${files.length} catalog item file(s)`);
