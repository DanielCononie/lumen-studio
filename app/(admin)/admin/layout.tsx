import Link from "next/link";

import { AdminNav } from "@/components/admin/admin-nav";
import { logout } from "@/lib/actions/auth";
import { UserMenu } from "@/components/admin/user-menu";
import { Logo } from "@/components/site/logo";
import { requireAdmin } from "@/lib/auth/guard";
import { getBusinessSettings } from "@/lib/queries/settings";
import { formatDateLong, todayInZone, zoneAbbreviation } from "@/lib/time";

/**
 * The studio shell.
 *
 * `requireAdmin` runs here so every page beneath it is protected by default —
 * a new admin page is secure without its author having to remember anything.
 * Server actions don't pass through layouts, so they call the guard
 * themselves; see lib/auth/guard.ts.
 */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const [session, settings] = await Promise.all([
    requireAdmin(),
    getBusinessSettings(),
  ]);

  const now = new Date();
  const today = todayInZone(settings.timezone, now);

  return (
    <div className="flex min-h-dvh flex-col bg-canvas lg:flex-row">
      {/* --------------------------------------------------------- sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-canvas-sunk lg:flex">
        <div className="flex h-16 items-center border-b border-line px-5">
          <Link href="/admin" className="rounded-sm" aria-label="Studio dashboard">
            <Logo />
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          <AdminNav />
        </div>

        <div className="border-t border-line p-3">
          <UserMenu
            name={session.user.name ?? "Studio"}
            role={session.user.role}
          />
          <Link
            href="/"
            className="mt-2 block rounded-md px-3 py-2 text-xs text-ink-muted transition-colors hover:bg-sand hover:text-ink"
          >
            View the public site →
          </Link>
        </div>
      </aside>

      {/* ---------------------------------------------------- mobile chrome */}
      <div className="sticky top-0 z-30 border-b border-line bg-canvas-sunk lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/admin" className="rounded-sm" aria-label="Studio dashboard">
            <Logo />
          </Link>
          <form action={logout}>
            <button
              type="submit"
              className="rounded-md px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-sand hover:text-ink"
            >
              Sign out
            </button>
          </form>
        </div>
        <AdminNav orientation="horizontal" />
      </div>

      {/* ------------------------------------------------------------- main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="hidden h-16 shrink-0 items-center justify-between gap-6 border-b border-line px-8 lg:flex">
          <p className="text-sm text-ink-muted">
            {formatDateLong(today, settings.timezone)}
            <span className="ml-2 text-xs text-ink-muted/70">
              {zoneAbbreviation(now, settings.timezone)}
            </span>
          </p>
        </header>

        <main id="main" className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
