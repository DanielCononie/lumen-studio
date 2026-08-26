import type { NextAuthConfig } from "next-auth";

import type { UserRole } from "@/db/schema";

/**
 * Auth configuration shared by every entry point.
 *
 * Kept free of database and bcrypt imports so it can be loaded anywhere,
 * including contexts where pulling in the Postgres driver would be wasteful.
 * The credentials provider — the one piece that must reach the database —
 * is added in `lib/auth/index.ts`.
 */
export const authConfig = {
  pages: {
    signIn: "/admin/login",
    error: "/admin/login",
  },

  session: {
    strategy: "jwt",
    // A working day, so the studio isn't signed out mid-shift.
    maxAge: 12 * 60 * 60,
  },

  callbacks: {
    /** Copy id and role onto the token at sign-in; later calls pass through. */
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: UserRole }).role ?? "staff";
      }
      return token;
    },

    /** Expose them on the session so pages can read them without a query. */
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as UserRole;
      }
      return session;
    },
  },

  providers: [],
} satisfies NextAuthConfig;
