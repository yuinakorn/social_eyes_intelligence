import { sql } from "./db";

type DashboardMetricsRow = {
  monitored_pages: string;
  active_pages: string;
  posts_today: string;
  mentions_today: string;
  critical_alerts: string;
};

type DashboardTopPageRow = {
  name: string;
  mentions: string;
  sentiment: string | null;
};

export async function getDashboardMetrics() {
  const result = await sql<DashboardMetricsRow>(
    `SELECT
       COUNT(*)::text AS monitored_pages,
       COUNT(*) FILTER (WHERE is_active)::text AS active_pages,
       (
         SELECT COUNT(*)
         FROM fb_posts
         WHERE published_at >= CURRENT_DATE
       )::text AS posts_today,
       (
         SELECT COUNT(*)
         FROM mentions
         WHERE detected_at >= CURRENT_DATE
       )::text AS mentions_today,
       (
         SELECT COUNT(*)
         FROM alerts
         WHERE severity = 'Critical' AND created_at >= CURRENT_DATE
       )::text AS critical_alerts
     FROM monitored_pages`,
  );

  const row = result.rows[0];

  return {
    monitoredPages: Number(row?.monitored_pages ?? 0),
    activePages: Number(row?.active_pages ?? 0),
    postsToday: Number(row?.posts_today ?? 0),
    mentionsToday: Number(row?.mentions_today ?? 0),
    criticalAlerts: Number(row?.critical_alerts ?? 0),
  };
}

export async function getTopPages() {
  const result = await sql<DashboardTopPageRow>(
    `SELECT
       mp.page_name AS name,
       COUNT(m.id)::text AS mentions,
       COALESCE(
         (
           SELECT aa.sentiment
           FROM fb_posts fp2
           JOIN ai_analysis aa ON aa.post_id = fp2.id
           WHERE fp2.page_id = mp.id
           ORDER BY aa.analyzed_at DESC
           LIMIT 1
         ),
         'Unknown'
       ) AS sentiment
     FROM monitored_pages mp
     LEFT JOIN fb_posts fp ON fp.page_id = mp.id
     LEFT JOIN mentions m ON m.post_id = fp.id
     GROUP BY mp.id, mp.page_name
     ORDER BY COUNT(m.id) DESC, mp.page_name ASC
     LIMIT 5`,
  );

  return result.rows.map((row) => ({
    name: row.name,
    mentions: Number(row.mentions),
    sentiment: row.sentiment ?? "Unknown",
  }));
}

