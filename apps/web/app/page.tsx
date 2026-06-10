import { Sidebar } from "../components/sidebar";
import { getDashboardMetrics, getTopPages } from "../lib/dashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [metrics, monitoredPages] = await Promise.all([
    getDashboardMetrics(),
    getTopPages(),
  ]);

  return (
    <main className="shell">
      <Sidebar pathname="/" />
      <section className="content">
        <header className="header">
          <div>
            <h1 className="title">Executive Dashboard</h1>
            <p className="subtitle">
              MVP scaffold for monitoring public health and disaster-related Facebook pages.
            </p>
          </div>
        </header>

        <section className="grid">
          <div className="panel">
            <div className="label">Monitored Pages</div>
            <div className="metric">{metrics.monitoredPages}</div>
          </div>
          <div className="panel">
            <div className="label">Active Pages</div>
            <div className="metric">{metrics.activePages}</div>
          </div>
          <div className="panel">
            <div className="label">Posts Today</div>
            <div className="metric">{metrics.postsToday}</div>
          </div>
          <div className="panel">
            <div className="label">Mentions Today</div>
            <div className="metric">{metrics.mentionsToday}</div>
          </div>
        </section>

        <section className="grid section">
          <div className="panel">
            <div className="label">Critical Alerts Today</div>
            <div className="metric">{metrics.criticalAlerts}</div>
          </div>
        </section>

        <section className="section panel">
          <h2>Top Pages</h2>
          <table className="table">
            <thead>
              <tr>
                <th>Page</th>
                <th>Mentions</th>
                <th>Sentiment</th>
              </tr>
            </thead>
            <tbody>
              {monitoredPages.length === 0 ? (
                <tr>
                  <td colSpan={3}>
                    <div className="empty-state">
                      No monitored pages yet. Add pages in the monitored pages settings first.
                    </div>
                  </td>
                </tr>
              ) : null}
              {monitoredPages.map((page) => (
                <tr key={page.name}>
                  <td>{page.name}</td>
                  <td>{page.mentions}</td>
                  <td>
                    <span
                      className={[
                        "badge",
                        page.sentiment === "Negative"
                          ? "danger"
                          : page.sentiment === "Positive"
                            ? "good"
                            : "warn",
                      ].join(" ")}
                    >
                      {page.sentiment}
                    </span>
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
