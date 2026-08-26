"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";

import { signIn, signOut } from "@/lib/auth";

export type LoginFormState = {
  status: "idle" | "error";
  message?: string;
};

/** Only allow relative in-app paths, so `?from=` can't become an open redirect. */
function safeReturnTo(value: FormDataEntryValue | null): string {
  if (typeof value !== "string") return "/admin";
  if (!value.startsWith("/admin") || value.startsWith("//")) return "/admin";
  return value;
}

export async function login(
  _previous: LoginFormState,
  formData: FormData,
): Promise<LoginFormState> {
  const returnTo = safeReturnTo(formData.get("from"));

  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirect: false,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      // Deliberately one message for every failure mode. Distinguishing
      // "no such account" from "wrong password" tells an attacker which
      // email addresses are worth attacking.
      return {
        status: "error",
        message: "Those details don't match an account. Please try again.",
      };
    }
    throw error;
  }

  redirect(returnTo);
}

export async function logout() {
  await signOut({ redirectTo: "/admin/login" });
}
