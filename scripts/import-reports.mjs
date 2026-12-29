#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { readdir, readFile, writeFile, unlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const reportsDir = path.join(root, "reports");
const args = new Set(process.argv.slice(2));
const remote = args.has("--remote");
const local = args.has("--local") || !remote;

if (remote && args.has("--local")) {
  throw new Error("请只选择 --local 或 --remote 之一");
}

function sqlString(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

function upsertSql(report) {
  const body = JSON.stringify(report);
  return `INSERT INTO reports (
  slug, kind, title, period_start, period_end, published_at, is_sample, body_json
) VALUES (
  ${sqlString(report.slug)},
  ${sqlString(report.kind)},
  ${sqlString(report.title)},
  ${sqlString(report.period_start)},
  ${sqlString(report.period_end)},
  ${sqlString(report.published_at)},
  ${report.is_sample ? 1 : 0},
  ${sqlString(body)}
)
ON CONFLICT(slug) DO UPDATE SET
  kind = excluded.kind,
  title = excluded.title,
  period_start = excluded.period_start,
  period_end = excluded.period_end,
  published_at = excluded.published_at,
  is_sample = excluded.is_sample,
  body_json = excluded.body_json,
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');`;
}

const files = (await readdir(reportsDir))
  .filter((name) => name.endsWith(".json") && name !== "schema.json")
  .sort();

if (files.length === 0) {
  throw new Error("reports/ 中没有可导入的报告");
}

const statements = [];
for (const name of files) {
  const report = JSON.parse(await readFile(path.join(reportsDir, name), "utf8"));
  statements.push(upsertSql(report));
}

const sqlPath = path.join(os.tmpdir(), `ai-news-reports-import-${Date.now()}.sql`);
await writeFile(sqlPath, `${statements.join("\n\n")}\n`, "utf8");

const wranglerArgs = [
  "wrangler",
  "d1",
  "execute",
  "ai-news-reports",
  "--file",
  sqlPath,
  "--yes",
  local ? "--local" : "--remote",
];

const result = spawnSync("npx", wranglerArgs, {
  cwd: root,
  stdio: "inherit",
});

await unlink(sqlPath).catch(() => {});

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

console.log(
  `imported ${files.length} report(s) into ${local ? "local" : "remote"} D1; existing slugs were updated, other reports were left unchanged`,
);
