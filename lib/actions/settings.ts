"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";

import { db, businessSettings } from "@/db";
import { requireOwnerForAction } from "@/lib/auth/guard";
import { businessSettingsSchema } from "@/lib/validation/admin";

export type SettingsState = {
  status: "idle" | "error" | "success";
  message?: string;
  errors?: Record<string, string>;
};

/**
 * Business settings are owner-only.
 *
 * These are the values the availability engine reads on every booking — the
 * notice period, the booking window, the slot grid. Staff should be able to
 * run the diary without being able to change the rules the diary runs on.
 */
export async function saveBusinessSettings(
  _previous: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  await requireOwnerForAction();

  const parsed = businessSettingsSchema.safeParse({
    name: formData.get("name"),
    tagline: formData.get("tagline") ?? "",
    phone: formData.get("phone") ?? "",
    email: formData.get("email") ?? "",
    addressLine1: formData.get("addressLine1") ?? "",
    addressLine2: formData.get("addressLine2") ?? "",
    minLeadMinutes: formData.get("minLeadMinutes"),
    maxAdvanceDays: formData.get("maxAdvanceDays"),
    cancellationCutoffHours: formData.get("cancellationCutoffHours"),
    slotGranularityMinutes: formData.get("slotGranularityMinutes"),
  });

  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (typeof field === "string" && !errors[field]) errors[field] = issue.message;
    }
    return {
      status: "error",
      message: "Please check the highlighted fields.",
      errors,
    };
  }

  await db
    .update(businessSettings)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(businessSettings.id, 1));

  // Settings feed the public site, the booking flow and the dashboard alike.
  revalidatePath("/", "layout");

  return { status: "success", message: "Settings saved." };
}
