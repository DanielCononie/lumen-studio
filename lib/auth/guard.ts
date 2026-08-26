import { redirect } from "next/navigation";
import type { Session } from "next-auth";

import { auth } from "./index";

/**
 * The real authorisation check.
 *
 * `proxy.ts` does a cheap cookie-presence check to bounce obvious visitors
 * before a page renders, but it is explicitly not a security boundary — the
 * Next.js docs say as much, and a cookie's presence proves nothing about its
 * contents. Every admin page and every admin action calls this instead, so
 * authorisation lives next to the data it protects rather than in a routing
 * layer that a direct action post never passes through.
 */
export async function requireAdmin(
  returnTo?: string,
): Promise<Session & { user: NonNullable<Session["user"]> }> {
  const session = await auth();

  if (!session?.user) {
    const target = returnTo
      ? `/admin/login?from=${encodeURIComponent(returnTo)}`
      : "/admin/login";
    redirect(target);
  }

  return session as Session & { user: NonNullable<Session["user"]> };
}

/** For actions: throw rather than redirect, so the form can show the error. */
export async function requireAdminForAction(): Promise<Session["user"]> {
  const session = await auth();
  if (!session?.user) {
    throw new Error("Not signed in.");
  }
  return session.user;
}

/** Owner-only operations — deleting services, changing business settings. */
export async function requireOwner(returnTo?: string) {
  const session = await requireAdmin(returnTo);
  if (session.user.role !== "owner") {
    redirect("/admin?denied=owner");
  }
  return session;
}

/**
 * Owner-only, for actions.
 *
 * Separate from `requireOwner` because an action must not redirect — it has
 * to return a message the form can render. And separate from
 * `requireAdminForAction` because the page-level check is not the boundary:
 * a staff account could post to this action directly without ever loading
 * the owner-only page.
 */
export async function requireOwnerForAction(): Promise<Session["user"]> {
  const user = await requireAdminForAction();
  if (user.role !== "owner") {
    throw new Error("Only the studio owner can change these settings.");
  }
  return user;
}
