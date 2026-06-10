import { sql } from "./db";

type CollectedPostRow = {
  id: string;
  page_id: string;
  page_name: string;
  post_url: string;
  author_name: string | null;
  post_text: string | null;
  reaction_count: string;
  comment_count: string;
  share_count: string;
  published_at: Date | null;
  collected_at: Date;
  content_hash: string | null;
  watch_comments: boolean;
  last_comments_collected_at: Date | null;
  collected_comment_count: string;
};

type CollectedCommentRow = {
  id: string;
  comment_url: string;
  commenter_name: string | null;
  comment_text: string | null;
  reaction_count: string;
  commented_at: Date | null;
  collected_at: Date;
};

type PageOptionRow = {
  id: string;
  page_name: string;
};

type PostCommentSummaryRow = {
  total_comments: string;
  latest_commented_at: Date | null;
};

export type CollectedPostListItem = {
  id: number;
  pageId: number;
  pageName: string;
  postUrl: string;
  authorName: string | null;
  postText: string | null;
  reactionCount: number;
  commentCount: number;
  shareCount: number;
  publishedAt: Date | null;
  collectedAt: Date;
  contentHash: string | null;
  watchComments: boolean;
  lastCommentsCollectedAt: Date | null;
  collectedCommentCount: number;
};

export type CollectedCommentListItem = {
  id: number;
  commentUrl: string;
  commenterName: string | null;
  commentText: string | null;
  reactionCount: number;
  commentedAt: Date | null;
  collectedAt: Date;
};

export type PostsFilters = {
  pageId?: number;
  query?: string;
};

export async function listCollectedPosts(filters: PostsFilters = {}) {
  const clauses: string[] = [];
  const params: Array<string | number | boolean | null | Date> = [];

  if (filters.pageId) {
    params.push(filters.pageId);
    clauses.push(`fp.page_id = $${params.length}`);
  }

  if (filters.query?.trim()) {
    params.push(`%${filters.query.trim()}%`);
    clauses.push(
      `(COALESCE(fp.post_text, '') ILIKE $${params.length} OR fp.post_url ILIKE $${params.length} OR COALESCE(fp.author_name, '') ILIKE $${params.length})`,
    );
  }

  const whereClause = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";

  const result = await sql<CollectedPostRow>(
    `SELECT
       fp.id,
       fp.page_id,
       mp.page_name,
       fp.post_url,
       fp.author_name,
       fp.post_text,
       fp.reaction_count::text,
       fp.comment_count::text,
       fp.share_count::text,
       fp.published_at,
       fp.collected_at,
       fp.content_hash,
       fp.watch_comments,
       fp.last_comments_collected_at,
       COALESCE(comment_stats.collected_comment_count, 0)::text AS collected_comment_count
     FROM fb_posts fp
     JOIN monitored_pages mp ON mp.id = fp.page_id
     LEFT JOIN (
       SELECT post_id, COUNT(*) AS collected_comment_count
       FROM fb_comments
       GROUP BY post_id
     ) comment_stats ON comment_stats.post_id = fp.id
     ${whereClause}
     ORDER BY COALESCE(fp.published_at, fp.collected_at) DESC, fp.id DESC
     LIMIT 100`,
    params,
  );

  return result.rows.map((row) => ({
    id: Number(row.id),
    pageId: Number(row.page_id),
    pageName: row.page_name,
    postUrl: row.post_url,
    authorName: row.author_name,
    postText: row.post_text,
    reactionCount: Number(row.reaction_count),
    commentCount: Number(row.comment_count),
    shareCount: Number(row.share_count),
    publishedAt: row.published_at,
    collectedAt: row.collected_at,
    contentHash: row.content_hash,
    watchComments: row.watch_comments,
    lastCommentsCollectedAt: row.last_comments_collected_at,
    collectedCommentCount: Number(row.collected_comment_count),
  }));
}

export async function getCollectedPost(postId: number) {
  const result = await sql<CollectedPostRow>(
    `SELECT
       fp.id,
       fp.page_id,
       mp.page_name,
       fp.post_url,
       fp.author_name,
       fp.post_text,
       fp.reaction_count::text,
       fp.comment_count::text,
       fp.share_count::text,
       fp.published_at,
       fp.collected_at,
       fp.content_hash,
       fp.watch_comments,
       fp.last_comments_collected_at,
       COALESCE(comment_stats.collected_comment_count, 0)::text AS collected_comment_count
     FROM fb_posts fp
     JOIN monitored_pages mp ON mp.id = fp.page_id
     LEFT JOIN (
       SELECT post_id, COUNT(*) AS collected_comment_count
       FROM fb_comments
       GROUP BY post_id
     ) comment_stats ON comment_stats.post_id = fp.id
     WHERE fp.id = $1
     LIMIT 1`,
    [postId],
  );

  const row = result.rows[0];
  if (!row) {
    return null;
  }

  return {
    id: Number(row.id),
    pageId: Number(row.page_id),
    pageName: row.page_name,
    postUrl: row.post_url,
    authorName: row.author_name,
    postText: row.post_text,
    reactionCount: Number(row.reaction_count),
    commentCount: Number(row.comment_count),
    shareCount: Number(row.share_count),
    publishedAt: row.published_at,
    collectedAt: row.collected_at,
    contentHash: row.content_hash,
    watchComments: row.watch_comments,
    lastCommentsCollectedAt: row.last_comments_collected_at,
    collectedCommentCount: Number(row.collected_comment_count),
  } satisfies CollectedPostListItem;
}

export async function listCollectedCommentsForPost(postId: number) {
  const result = await sql<CollectedCommentRow>(
    `SELECT
       id::text,
       comment_url,
       commenter_name,
       comment_text,
       reaction_count::text,
       commented_at,
       collected_at
     FROM fb_comments
     WHERE post_id = $1
     ORDER BY COALESCE(commented_at, collected_at) DESC, id DESC
     LIMIT 50`,
    [postId],
  );

  return result.rows.map((row) => ({
    id: Number(row.id),
    commentUrl: row.comment_url,
    commenterName: row.commenter_name,
    commentText: row.comment_text,
    reactionCount: Number(row.reaction_count),
    commentedAt: row.commented_at,
    collectedAt: row.collected_at,
  }));
}

export async function getPostCommentSummary(postId: number) {
  const result = await sql<PostCommentSummaryRow>(
    `SELECT
       COUNT(*)::text AS total_comments,
       MAX(COALESCE(commented_at, collected_at)) AS latest_commented_at
     FROM fb_comments
     WHERE post_id = $1`,
    [postId],
  );

  const row = result.rows[0];
  return {
    totalComments: Number(row?.total_comments ?? 0),
    latestCommentedAt: row?.latest_commented_at ?? null,
  };
}

export async function toggleWatchComments(postId: number) {
  const result = await sql<{ watch_comments: boolean }>(
    `UPDATE fb_posts
     SET watch_comments = NOT watch_comments
     WHERE id = $1
     RETURNING watch_comments`,
    [postId],
  );

  if (result.rowCount === 0) {
    throw new Error("Collected post not found.");
  }

  return result.rows[0].watch_comments;
}

export async function listCollectedPostPages() {
  const result = await sql<PageOptionRow>(
    `SELECT DISTINCT mp.id::text AS id, mp.page_name
     FROM monitored_pages mp
     JOIN fb_posts fp ON fp.page_id = mp.id
     ORDER BY mp.page_name ASC`,
  );

  return result.rows.map((row) => ({
    id: Number(row.id),
    pageName: row.page_name,
  }));
}
