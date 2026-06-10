import Link from "next/link";
import { notFound } from "next/navigation";

import { Sidebar } from "../../../components/sidebar";
import {
  collectWatchedCommentsAction,
  toggleWatchCommentsAction,
} from "../actions";
import {
  getCollectedPost,
  getPostCommentSummary,
  listCollectedCommentsForPost,
} from "../../../lib/posts";

export const dynamic = "force-dynamic";

function formatDateTime(value: Date | null) {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("th-TH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(value);
}

export default async function PostDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ postId: string }>;
  searchParams?: Promise<{ notice?: string; tone?: string }>;
}) {
  const resolvedParams = await params;
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const postId = Number(resolvedParams.postId);

  if (!Number.isInteger(postId) || postId <= 0) {
    notFound();
  }

  const [post, comments, summary] = await Promise.all([
    getCollectedPost(postId),
    listCollectedCommentsForPost(postId),
    getPostCommentSummary(postId),
  ]);

  if (!post) {
    notFound();
  }

  const notice = resolvedSearchParams?.notice?.trim() ?? "";
  const tone = resolvedSearchParams?.tone === "error" ? "error" : "success";

  return (
    <main className="shell">
      <Sidebar pathname="/posts" />
      <section className="content">
        <header className="header">
          <div>
            <div className="muted-text">
              <Link href="/posts">Collected Posts</Link> / {post.pageName}
            </div>
            <h1 className="title">Watched Post Detail</h1>
            <p className="subtitle">
              Inspect the post and the latest comments collected for this item.
            </p>
          </div>
          <div className="actions">
            <form action={toggleWatchCommentsAction}>
              <input type="hidden" name="postId" value={post.id} />
              <input type="hidden" name="returnPath" value={`/posts/${post.id}`} />
              <button className="button secondary" type="submit">
                {post.watchComments ? "Disable Watch" : "Enable Watch"}
              </button>
            </form>
            <form action={collectWatchedCommentsAction}>
              <input type="hidden" name="postId" value={post.id} />
              <input type="hidden" name="returnPath" value={`/posts/${post.id}`} />
              <button className="button" type="submit" disabled={!post.watchComments}>
                Collect Comments Now
              </button>
            </form>
          </div>
        </header>

        {notice ? <div className={`notice ${tone}`}>{notice}</div> : null}

        <section className="grid">
          <div className="panel">
            <div className="label">Watch Status</div>
            <div className="metric" style={{ fontSize: 20 }}>
              {post.watchComments ? "Watching" : "Normal"}
            </div>
          </div>
          <div className="panel">
            <div className="label">Collected Comments</div>
            <div className="metric">{summary.totalComments}</div>
          </div>
          <div className="panel">
            <div className="label">Last Comment Collect</div>
            <div className="metric" style={{ fontSize: 20 }}>
              {formatDateTime(post.lastCommentsCollectedAt)}
            </div>
          </div>
          <div className="panel">
            <div className="label">Latest Comment Time</div>
            <div className="metric" style={{ fontSize: 20 }}>
              {formatDateTime(summary.latestCommentedAt)}
            </div>
          </div>
        </section>

        <section className="section">
          <div className="panel stack">
            <div>
              <div className="label">Page</div>
              <div>{post.pageName}</div>
            </div>
            <div>
              <div className="label">Post Text</div>
              <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}>
                {post.postText || "-"}
              </div>
            </div>
            <div className="actions">
              <a className="button secondary inline-button" href={post.postUrl} target="_blank" rel="noreferrer">
                Open Post
              </a>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="panel">
            <h2>Collected Comments</h2>
            <table className="table">
              <thead>
                <tr>
                  <th>Commenter</th>
                  <th>Comment</th>
                  <th>Commented</th>
                  <th>Collected</th>
                  <th>Link</th>
                </tr>
              </thead>
              <tbody>
                {comments.length === 0 ? (
                  <tr>
                    <td colSpan={5}>
                      <div className="empty-state">
                        No comments collected yet. Enable watch mode first, then run comment collection.
                      </div>
                    </td>
                  </tr>
                ) : null}
                {comments.map((comment) => (
                  <tr key={comment.id}>
                    <td>{comment.commenterName ?? "-"}</td>
                    <td style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{comment.commentText ?? "-"}</td>
                    <td>{formatDateTime(comment.commentedAt)}</td>
                    <td>{formatDateTime(comment.collectedAt)}</td>
                    <td>
                      <a className="button secondary inline-button" href={comment.commentUrl} target="_blank" rel="noreferrer">
                        Open
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </section>
    </main>
  );
}
