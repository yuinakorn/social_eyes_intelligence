import { Sidebar } from "../../../components/sidebar";
import { listMonitoredPages } from "../../../lib/monitored-pages";
import {
  addMonitoredPage,
  collectMonitoredPageAction,
  deleteMonitoredPageAction,
  toggleMonitoredPageAction,
  updateMonitoredPageAction,
} from "./actions";

export const dynamic = "force-dynamic";

export default async function SettingsPagesPage({
  searchParams,
}: {
  searchParams?: Promise<{ edit?: string; notice?: string; q?: string; tone?: string }>;
}) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const search = resolvedSearchParams?.q?.trim() ?? "";
  const editId = Number(resolvedSearchParams?.edit ?? "");
  const notice = resolvedSearchParams?.notice?.trim() ?? "";
  const tone = resolvedSearchParams?.tone === "error" ? "error" : "success";
  const pages = await listMonitoredPages(search);

  return (
    <main className="shell">
      <Sidebar pathname="/settings/pages" />
      <section className="content">
        <header className="header">
          <div>
            <h1 className="title">Monitored Pages</h1>
            <p className="subtitle">
              Initial admin screen scaffold for adding, editing, and disabling Facebook public pages.
            </p>
          </div>
        </header>

        <section className="panel">
          {notice ? <div className={`notice ${tone}`}>{notice}</div> : null}

          <form className="toolbar" action="/settings/pages">
            <input className="input" name="q" defaultValue={search} placeholder="Search page name or URL" />
            <button className="button secondary" type="submit">
              Search
            </button>
          </form>

          <form action={addMonitoredPage} className="section stack">
            <div className="form-grid">
              <input className="input" name="pageName" placeholder="Page name" required />
              <input className="input" name="pageUrl" placeholder="https://www.facebook.com/..." required />
              <input className="input" name="pageCategory" placeholder="Category" />
              <input className="input" name="province" placeholder="Province" />
            </div>
            <div>
              <button className="button" type="submit">
                Add Page
              </button>
            </div>
          </form>

          <table className="table">
            <thead>
              <tr>
                <th>Page</th>
                <th>Category</th>
                <th>Province</th>
                <th>URL</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pages.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">No monitored pages yet. Add the first page above.</div>
                  </td>
                </tr>
              ) : null}
              {pages.map((page) => (
                <>
                  <tr key={page.id}>
                    <td>{page.page_name}</td>
                    <td>{page.page_category ?? "-"}</td>
                    <td>{page.province ?? "-"}</td>
                    <td>{page.page_url}</td>
                    <td>
                      <span className={`badge ${page.is_active ? "good" : "warn"}`}>
                        {page.is_active ? "Active" : "Paused"}
                      </span>
                    </td>
                    <td>
                      <div className="actions">
                        <a className="button secondary inline-button" href={`/settings/pages?edit=${page.id}`}>
                          Edit
                        </a>
                        <form action={toggleMonitoredPageAction}>
                          <input type="hidden" name="id" value={page.id} />
                          <button className="button secondary" type="submit">
                            {page.is_active ? "Pause" : "Activate"}
                          </button>
                        </form>
                        <form action={collectMonitoredPageAction}>
                          <input type="hidden" name="id" value={page.id} />
                          <button className="button secondary" type="submit">
                            Collect Now
                          </button>
                        </form>
                        <form action={deleteMonitoredPageAction}>
                          <input type="hidden" name="id" value={page.id} />
                          <button className="button secondary danger-button" type="submit">
                            Delete
                          </button>
                        </form>
                      </div>
                    </td>
                  </tr>
                  {page.id === editId ? (
                    <tr key={`${page.id}-edit`}>
                      <td colSpan={6}>
                        <form action={updateMonitoredPageAction} className="stack edit-card">
                          <input type="hidden" name="id" value={page.id} />
                          <div className="form-grid">
                            <input className="input" name="pageName" defaultValue={page.page_name} required />
                            <input className="input" name="pageUrl" defaultValue={page.page_url} required />
                            <input
                              className="input"
                              name="pageCategory"
                              defaultValue={page.page_category ?? ""}
                              placeholder="Category"
                            />
                            <input
                              className="input"
                              name="province"
                              defaultValue={page.province ?? ""}
                              placeholder="Province"
                            />
                          </div>
                          <div className="actions">
                            <button className="button" type="submit">
                              Save Changes
                            </button>
                            <a className="button secondary inline-button" href="/settings/pages">
                              Cancel
                            </a>
                          </div>
                        </form>
                      </td>
                    </tr>
                  ) : null}
                </>
              ))}
            </tbody>
          </table>
        </section>
      </section>
    </main>
  );
}
