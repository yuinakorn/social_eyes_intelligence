import { Sidebar } from "../../components/sidebar";
import { toggleWatchCommentsAction } from "./actions";
import { listCollectedPostPages, listCollectedPosts } from "../../lib/posts";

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

function truncateText(value: string | null, maxLength = 220) {
  if (!value) {
    return "-";
  }

  return value.length > maxLength ? `${value.slice(0, maxLength)}...` : value;
}

export default async function PostsPage({
  searchParams,
}: {
  searchParams?: Promise<{ pageId?: string; q?: string; notice?: string; tone?: string }>;
}) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const pageId = Number(resolvedSearchParams?.pageId ?? "");
  const query = resolvedSearchParams?.q?.trim() ?? "";
  const notice = resolvedSearchParams?.notice?.trim() ?? "";
  const tone = resolvedSearchParams?.tone === "error" ? "error" : "success";

  const [pageOptions, posts] = await Promise.all([
    listCollectedPostPages(),
    listCollectedPosts({
      pageId: Number.isInteger(pageId) && pageId > 0 ? pageId : undefined,
      query,
    }),
  ]);

  return (
    <main className="shell">
      <Sidebar pathname="/posts" />
      <section className="content">
        <header className="header">
          <div>
            <h1 className="title">Collected Posts</h1>
            <p className="subtitle">
              Inspect posts captured by the collector to verify scrape quality before moving into keyword and AI analysis.
            </p>
          </div>
        </header>

        <section className="panel">
          {notice ? <div className={`notice ${tone}`}>{notice}</div> : null}

          <form className="toolbar wrap" action="/posts">
            <select className="input select" name="pageId" defaultValue={pageId > 0 ? String(pageId) : ""}>
              <option value="">All pages</option>
              {pageOptions.map((page) => (
                <option key={page.id} value={page.id}>
                  {page.pageName}
                </option>
              ))}
            </select>
            <input className="input" name="q" defaultValue={query} placeholder="Search post text, author, or URL" />
            <button className="button secondary" type="submit">
              Filter
            </button>
          </form>

          <table className="table">
            <thead>
              <tr>
                <th>Page</th>
                <th>Text Preview</th>
                <th>Published</th>
                <th>Collected</th>
                <th>Engagement</th>
                <th>Watch</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {posts.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">No collected posts match the current filter.</div>
                  </td>
                </tr>
              ) : null}
              {posts.map((post) => (
                <tr key={post.id}>
                  <td>
                    <div className="stack-tight">
                      <strong>{post.pageName}</strong>
                      <span className="muted-text">{post.authorName ?? "-"}</span>
                    </div>
                  </td>
                  <td>
                    <div className="stack-tight">
                      <span>{truncateText(post.postText)}</span>
                      <span className="mono-text">{post.contentHash ? post.contentHash.slice(0, 12) : "-"}</span>
                    </div>
                  </td>
                  <td>{formatDateTime(post.publishedAt)}</td>
                  <td>{formatDateTime(post.collectedAt)}</td>
                  <td>
                    <div className="stack-tight">
                      <span>Reactions: {post.reactionCount}</span>
                      <span>Facebook count: {post.commentCount}</span>
                      <span>Collected comments: {post.collectedCommentCount}</span>
                      <span>Shares: {post.shareCount}</span>
                    </div>
                  </td>
                  <td>
                    <div className="stack-tight">
                      <span className={`badge ${post.watchComments ? "danger" : "warn"}`}>
                        {post.watchComments ? "Watching" : "Normal"}
                      </span>
                      <span className="muted-text">
                        {formatDateTime(post.lastCommentsCollectedAt)}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div className="actions">
                      <form action={toggleWatchCommentsAction}>
                        <input type="hidden" name="postId" value={post.id} />
                        <input type="hidden" name="returnPath" value="/posts" />
                        <button className="button secondary inline-button" type="submit">
                          {post.watchComments ? "Unwatch" : "Watch"}
                        </button>
                      </form>
                      <a className="button secondary inline-button" href={`/posts/${post.id}`}>
                        Details
                      </a>
                      <a className="button secondary inline-button" href={post.postUrl} target="_blank" rel="noreferrer">
                        Open Post
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </section>
    </main>
  );
}
