import type { DefaultSession } from "next-auth";

import type { UserRole } from "@/db/schema";

/**
 * Widen Auth.js's session type with the fields our callbacks add, so
 * `session.user.role` is typed rather than cast at every call site.
 */
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: UserRole;
    } & DefaultSession["user"];
  }

  interface User {
    role: UserRole;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: UserRole;
  }
}
