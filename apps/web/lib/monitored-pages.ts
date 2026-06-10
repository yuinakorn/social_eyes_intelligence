import { sql } from "./db";

export type MonitoredPageRow = {
  id: number;
  page_name: string;
  page_url: string;
  page_category: string | null;
  province: string | null;
  is_active: boolean;
  last_collected_at: Date | null;
  created_at: Date;
};

export async function listMonitoredPages(search?: string) {
  const normalizedSearch = search?.trim();

  if (!normalizedSearch) {
    const result = await sql<MonitoredPageRow>(
      `SELECT id, page_name, page_url, page_category, province, is_active, last_collected_at, created_at
       FROM monitored_pages
       ORDER BY is_active DESC, created_at DESC`,
    );
    return result.rows.map(normalizeMonitoredPageRow);
  }

  const result = await sql<MonitoredPageRow>(
    `SELECT id, page_name, page_url, page_category, province, is_active, last_collected_at, created_at
     FROM monitored_pages
     WHERE page_name ILIKE $1 OR page_url ILIKE $1 OR COALESCE(page_category, '') ILIKE $1 OR COALESCE(province, '') ILIKE $1
     ORDER BY is_active DESC, created_at DESC`,
    [`%${normalizedSearch}%`],
  );

  return result.rows.map(normalizeMonitoredPageRow);
}

export async function createMonitoredPage(input: {
  pageName: string;
  pageUrl: string;
  pageCategory?: string;
  province?: string;
}) {
  const existing = await findMonitoredPageByUrl(input.pageUrl);

  if (existing) {
    throw new Error("This Facebook page URL is already being monitored.");
  }

  await sql(
    `INSERT INTO monitored_pages (page_name, page_url, page_category, province)
     VALUES ($1, $2, NULLIF($3, ''), NULLIF($4, ''))`,
    [input.pageName, input.pageUrl, input.pageCategory ?? "", input.province ?? ""],
  );
}

export async function updateMonitoredPage(input: {
  id: number;
  pageName: string;
  pageUrl: string;
  pageCategory?: string;
  province?: string;
}) {
  const existing = await findMonitoredPageByUrl(input.pageUrl);

  if (existing && existing.id !== input.id) {
    throw new Error("This Facebook page URL is already being monitored.");
  }

  await sql(
    `UPDATE monitored_pages
     SET page_name = $2,
         page_url = $3,
         page_category = NULLIF($4, ''),
         province = NULLIF($5, ''),
         updated_at = now()
     WHERE id = $1`,
    [input.id, input.pageName, input.pageUrl, input.pageCategory ?? "", input.province ?? ""],
  );
}

export async function toggleMonitoredPage(id: number) {
  await sql(
    `UPDATE monitored_pages
     SET is_active = NOT is_active,
         updated_at = now()
     WHERE id = $1`,
    [id],
  );
}

export async function deleteMonitoredPage(id: number) {
  const relatedPosts = await sql<{ count: string }>(
    `SELECT COUNT(*)::text AS count
     FROM fb_posts
     WHERE page_id = $1`,
    [id],
  );

  if (Number(relatedPosts.rows[0]?.count ?? 0) > 0) {
    throw new Error("This page already has collected posts. Pause it instead of deleting.");
  }

  await sql(`DELETE FROM monitored_pages WHERE id = $1`, [id]);
}

async function findMonitoredPageByUrl(pageUrl: string) {
  const result = await sql<MonitoredPageRow>(
    `SELECT id, page_name, page_url, page_category, province, is_active, last_collected_at, created_at
     FROM monitored_pages
     WHERE lower(page_url) = lower($1)
     LIMIT 1`,
    [pageUrl],
  );

  return result.rows[0] ? normalizeMonitoredPageRow(result.rows[0]) : null;
}

function normalizeMonitoredPageRow(row: MonitoredPageRow): MonitoredPageRow {
  return {
    ...row,
    id: Number(row.id),
  };
}
