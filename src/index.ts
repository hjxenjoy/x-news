import { htmlResponse, renderArchive, renderHome, renderNotFound, renderReport } from "./html";
import type { Report, ReportKind, ReportListItem } from "./types";
import { parseReport, ReportValidationError } from "./validate";

const KINDS: ReportKind[] = ["daily", "weekly", "monthly"];

type ReportRow = {
  slug: string;
  kind: ReportKind;
  title: string;
  period_start: string;
  period_end: string;
  published_at: string;
  is_sample: number;
  body_json: string;
};

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

function listItem(row: ReportRow): ReportListItem {
  return {
    slug: row.slug,
    kind: row.kind,
    title: row.title,
    period_start: row.period_start,
    period_end: row.period_end,
    published_at: row.published_at,
    is_sample: row.is_sample === 1,
  };
}

async function listReports(db: D1Database, kind?: ReportKind): Promise<ReportListItem[]> {
  const query = kind
    ? db
        .prepare(
          `SELECT slug, kind, title, period_start, period_end, published_at, is_sample, body_json
           FROM reports WHERE kind = ? ORDER BY published_at DESC, slug DESC`,
        )
        .bind(kind)
    : db.prepare(
        `SELECT slug, kind, title, period_start, period_end, published_at, is_sample, body_json
         FROM reports ORDER BY published_at DESC, slug DESC`,
      );
  const result = await query.all<ReportRow>();
  return (result.results ?? []).map(listItem);
}

async function latestByKind(db: D1Database): Promise<Record<ReportKind, Report | undefined>> {
  const latest = {
    daily: undefined,
    weekly: undefined,
    monthly: undefined,
  } as Record<ReportKind, Report | undefined>;

  for (const kind of KINDS) {
    const row = await db
      .prepare(
        `SELECT slug, kind, title, period_start, period_end, published_at, is_sample, body_json
         FROM reports WHERE kind = ? ORDER BY published_at DESC, slug DESC LIMIT 1`,
      )
      .bind(kind)
      .first<ReportRow>();
    latest[kind] = row ? parseReport(JSON.parse(row.body_json) as unknown) : undefined;
  }
  return latest;
}

async function getReport(db: D1Database, slug: string): Promise<Report | null> {
  const row = await db
    .prepare(
      `SELECT slug, kind, title, period_start, period_end, published_at, is_sample, body_json
       FROM reports WHERE slug = ?`,
    )
    .bind(slug)
    .first<ReportRow>();
  if (!row) {
    return null;
  }
  return parseReport(JSON.parse(row.body_json) as unknown);
}

async function secretsMatch(provided: string, expected: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [providedHash, expectedHash] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(provided)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  return crypto.subtle.timingSafeEqual(providedHash, expectedHash);
}

function readBearer(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (header?.toLowerCase().startsWith("bearer ")) {
    return header.slice(7).trim();
  }
  const alt = request.headers.get("x-report-write-secret");
  return alt?.trim() || null;
}

async function authorizeWrite(request: Request, env: Env): Promise<Response | null> {
  if (!env.REPORT_WRITE_SECRET) {
    return json({ error: "写入密钥尚未配置" }, 503);
  }
  const provided = readBearer(request);
  if (!provided || !(await secretsMatch(provided, env.REPORT_WRITE_SECRET))) {
    return json({ error: "未授权" }, 401);
  }
  return null;
}

async function upsertReport(
  db: D1Database,
  report: Report,
  mode: "insert" | "replace" | "upsert",
): Promise<"inserted" | "replaced"> {
  const existing = await db
    .prepare(`SELECT slug FROM reports WHERE slug = ?`)
    .bind(report.slug)
    .first<{ slug: string }>();

  if (existing && mode === "insert") {
    throw new ReportValidationError("该 slug 已存在。新报告必须使用新的 slug；如需更正同一份报告，请使用替换。");
  }
  if (!existing && mode === "replace") {
    throw new ReportValidationError("要替换的报告不存在");
  }

  const bodyJson = JSON.stringify(report);
  if (existing) {
    await db
      .prepare(
        `UPDATE reports
         SET kind = ?, title = ?, period_start = ?, period_end = ?, published_at = ?,
             is_sample = ?, body_json = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE slug = ?`,
      )
      .bind(
        report.kind,
        report.title,
        report.period_start,
        report.period_end,
        report.published_at,
        report.is_sample ? 1 : 0,
        bodyJson,
        report.slug,
      )
      .run();
    return "replaced";
  }

  await db
    .prepare(
      `INSERT INTO reports (
         slug, kind, title, period_start, period_end, published_at, is_sample, body_json
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      report.slug,
      report.kind,
      report.title,
      report.period_start,
      report.period_end,
      report.published_at,
      report.is_sample ? 1 : 0,
      bodyJson,
    )
    .run();
  return "inserted";
}

async function handleWrite(request: Request, env: Env, slugFromPath?: string): Promise<Response> {
  const denied = await authorizeWrite(request, env);
  if (denied) {
    return denied;
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "请求体必须是 JSON" }, 400);
  }

  try {
    const report = parseReport(payload);
    if (slugFromPath && slugFromPath !== report.slug) {
      return json({ error: "路径中的 slug 与报告 slug 不一致" }, 400);
    }
    const mode = request.method === "PUT" ? "replace" : "insert";
    const result = await upsertReport(env.DB, report, mode);
    return json(
      {
        ok: true,
        result,
        slug: report.slug,
        url: `/r/${report.slug}`,
      },
      result === "inserted" ? 201 : 200,
    );
  } catch (error) {
    if (error instanceof ReportValidationError) {
      return json({ error: error.message }, 400);
    }
    throw error;
  }
}

async function serveAsset(request: Request, env: Env): Promise<Response | null> {
  const url = new URL(request.url);
  if (
    url.pathname === "/styles.css" ||
    url.pathname === "/theme.js" ||
    url.pathname === "/favicon.svg" ||
    url.pathname === "/robots.txt" ||
    url.pathname.startsWith("/media/")
  ) {
    return env.ASSETS.fetch(request);
  }
  return null;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    try {
      const siteOrigin = env.SITE_ORIGIN || "https://x-news.silly-house.com";
      const asset = await serveAsset(request, env);
      if (asset) {
        return asset;
      }

      if (request.method === "GET" && path === "/") {
        return htmlResponse(renderHome(await latestByKind(env.DB), siteOrigin));
      }

      if (request.method === "GET" && (path === "/daily" || path === "/weekly" || path === "/monthly")) {
        const kind = path.slice(1) as ReportKind;
        return htmlResponse(renderArchive(kind, await listReports(env.DB, kind), siteOrigin));
      }

      const reportMatch = path.match(/^\/r\/([A-Za-z0-9-]+)$/);
      if (request.method === "GET" && reportMatch) {
        const report = await getReport(env.DB, reportMatch[1]);
        if (!report) {
          return htmlResponse(renderNotFound(siteOrigin, "没有找到这份报告。", path), 404);
        }
        return htmlResponse(renderReport(report, siteOrigin));
      }

      if (request.method === "GET" && path === "/api/reports") {
        return json({ reports: await listReports(env.DB) });
      }

      const apiReportMatch = path.match(/^\/api\/reports\/([A-Za-z0-9-]+)$/);
      if (request.method === "GET" && apiReportMatch) {
        const report = await getReport(env.DB, apiReportMatch[1]);
        if (!report) {
          return json({ error: "没有找到这份报告" }, 404);
        }
        return json(report);
      }

      if (request.method === "POST" && path === "/api/reports") {
        return handleWrite(request, env);
      }

      if (request.method === "PUT" && apiReportMatch) {
        return handleWrite(request, env, apiReportMatch[1]);
      }

      if (path.startsWith("/api/")) {
        return json({ error: "不支持的接口" }, 404);
      }

      return htmlResponse(
        renderNotFound(env.SITE_ORIGIN || "https://x-news.silly-house.com", "没有找到这个页面。", path),
        404,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      console.error(JSON.stringify({ message: "request failed", error: message, path }));
      if (path.startsWith("/api/")) {
        return json({ error: "服务器错误" }, 500);
      }
      return htmlResponse(
        renderNotFound(env.SITE_ORIGIN || "https://x-news.silly-house.com", "页面暂时无法显示。", path),
        500,
      );
    }
  },
} satisfies ExportedHandler<Env>;
