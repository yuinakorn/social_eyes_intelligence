import type { Route } from "next";
import Link from "next/link";

const items = [
  { href: "/" as Route, label: "Dashboard" },
  { href: "/posts" as Route, label: "Collected Posts" },
  { href: "/settings/pages" as Route, label: "Monitored Pages" },
] as const;

export function Sidebar({ pathname }: { pathname: Route }) {
  return (
    <aside className="sidebar">
      <div className="brand">Social Eyes</div>
      <nav className="nav">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            data-active={pathname === item.href}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
