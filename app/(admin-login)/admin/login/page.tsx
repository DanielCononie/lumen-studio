import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { LoginForm } from "@/components/admin/login-form";
import { Logo } from "@/components/site/logo";
import { auth } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Studio sign in",
  robots: { index: false, follow: false },
};

/**
 * The demo credentials are prefilled outside production so a reviewer can get
 * into the dashboard in one click. They're the seeded owner account and this
 * is a portfolio build; on a real deployment `NODE_ENV` gates them off.
 */
const DEMO = {
  email: "owner@lumenstudio.com",
  password: "demo1234",
};

export default async function LoginPage(props: PageProps<"/admin/login">) {
  const [session, searchParams] = await Promise.all([
    auth(),
    props.searchParams,
  ]);

  const from =
    typeof searchParams.from === "string" && searchParams.from.startsWith("/admin")
      ? searchParams.from
      : "/admin";

  // Already signed in — no reason to show a login form.
  if (session?.user) redirect(from);

  const showDemo = process.env.NODE_ENV !== "production";

  return (
    <main id="main" className="flex min-h-dvh flex-col justify-center bg-canvas px-5 py-12 sm:px-8">
      <div className="mx-auto w-full max-w-sm">
        <div className="mb-9 text-center">
          <Logo className="mb-7" />
          <h1 className="text-title text-ink">Studio sign in</h1>
          <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">
            The dashboard for appointments, clients and availability.
          </p>
        </div>

        <div className="rounded-lg border border-line bg-surface p-6 shadow-sm sm:p-7">
          <LoginForm
            returnTo={from}
            demoEmail={showDemo ? DEMO.email : undefined}
            demoPassword={showDemo ? DEMO.password : undefined}
          />
        </div>

        {showDemo && (
          <div className="mt-5 rounded-md border border-dashed border-line-strong bg-canvas-sunk px-4 py-3">
            <p className="text-overline mb-1.5 text-ink-muted">Demo access</p>
            <p className="tnum text-xs leading-relaxed text-ink-soft">
              {DEMO.email} · {DEMO.password}
            </p>
            <p className="mt-1.5 text-xs text-ink-muted">
              Prefilled — just press sign in.
            </p>
          </div>
        )}

        <p className="mt-8 text-center text-sm">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-ink-muted transition-colors hover:text-ink"
          >
            <ArrowLeft className="size-3.5" />
            Back to the studio site
          </Link>
        </p>
      </div>
    </main>
  );
}
