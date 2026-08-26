import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";

import { db, users } from "@/db";
import { hit } from "@/lib/rate-limit";

import { authConfig } from "./config";

const credentialsSchema = z.object({
  email: z.string().trim().min(1).max(160),
  password: z.string().min(1).max(200),
});

/**
 * A bcrypt hash of a throwaway value.
 *
 * When the email doesn't exist we still run a comparison against this, so a
 * missing account and a wrong password take the same amount of time. Skipping
 * the hash on a miss turns the login form into an account-enumeration oracle:
 * a request that returns in 2ms means "no such user", one that takes 80ms
 * means "user exists, wrong password".
 */
const DUMMY_HASH = "$2b$10$N9qo8uLOickgx2ZMRZoMy.MH/rMH7uu0mnkQBqxdnJ6Kh0v2fPvSe";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },

      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;

        // Throttle per email address. Not a substitute for a WAF, but it
        // turns an online guessing attack from feasible into tedious.
        const limit = hit(`login:${email.toLowerCase()}`, {
          limit: 10,
          windowMs: 15 * 60_000,
        });
        if (!limit.ok) return null;

        const [user] = await db
          .select()
          .from(users)
          .where(eq(sql`lower(${users.email})`, email.toLowerCase()))
          .limit(1);

        const matches = await bcrypt.compare(
          password,
          user?.passwordHash ?? DUMMY_HASH,
        );

        if (!user || !matches) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],
});
