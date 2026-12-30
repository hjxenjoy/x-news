#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { readdir, readFile, writeFile, unlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalogDir = path.join(root, "catalog", "items");
const args = new Set(process.argv.slice(2));
const remote = args.has("--remote");
const local = args.has("--local") || !remote;

if (remote && args.has("--local")) {
  throw new Error("请只选择 --local 或 --remote 之一");
}

function sqlString(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

function upsertSql(item) {
  const body = JSON.stringify(item);
  return `INSERT INTO catalog_items (
  id, kind, title, summary, source_url, timestamp, source_account, is_sample, collected_at, body_json
) VALUES (
  ${sqlString(item.id)},
  ${sqlString(item.kind)},
  ${sqlString(item.title)},
  ${sqlString(item.summary)},
  ${sqlString(item.source_url)},
  ${sqlString(item.timestamp)},
  ${sqlString(item.source_account)},
  ${item.is_sample ? 1 : 0},
  ${sqlString(item.collected_at)},
  ${sqlString(body)}
)
ON CONFLICT(id) DO UPDATE SET
  kind = excluded.kind,
  title = excluded.title,
  summary = excluded.summary,
  source_url = excluded.source_url,
  timestamp = excluded.timestamp,
  source_account = excluded.source_account,
  is_sample = excluded.is_sample,
  collected_at = excluded.collected_at,
  body_json = excluded.body_json,
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');`;
}

const files = (await readdir(catalogDir).catch(() => []))
  .filter((name) => name.endsWith(".json"))
  .sort();

if (files.length === 0) {
  console.log("catalog/items 中没有可导入的目录条目");
  process.exit(0);
}

const statements = [];
for (const name of files) {
  const item = JSON.parse(await readFile(path.join(catalogDir, name), "utf8"));
  statements.push(upsertSql(item));
}

const sqlPath = path.join(os.tmpdir(), `ai-news-catalog-import-${Date.now()}.sql`);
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
  `imported ${files.length} catalog item(s) into ${local ? "local" : "remote"} D1; existing ids were updated, other items were left unchanged`,
);
