"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, count, eq, gt, ne, sql } from "drizzle-orm";

import { db, appointments, services } from "@/db";
import { requireAdminForAction } from "@/lib/auth/guard";
import { serviceSchema, slugify } from "@/lib/validation/admin";

export type ServiceFormState = {
  status: "idle" | "error";
  message?: string;
  errors?: Record<string, string>;
};

function fieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !errors[field]) errors[field] = issue.message;
  }
  return errors;
}

function readForm(formData: FormData) {
  return {
    name: formData.get("name"),
    description: formData.get("description"),
    category: formData.get("category"),
    durationMinutes: formData.get("durationMinutes"),
    bufferAfterMinutes: formData.get("bufferAfterMinutes") ?? 0,
    priceDollars: formData.get("priceDollars"),
    // An unchecked checkbox submits nothing at all.
    isActive: formData.get("isActive") === "on",
    sortOrder: formData.get("sortOrder") ?? 0,
  };
}

/**
 * Slugs are part of the public booking URL, so they must stay unique — and
 * stable. An existing service keeps the slug it was created with even if it's
 * renamed, because changing it would break every link already shared.
 */
async function uniqueSlug(name: string, excludeId?: string): Promise<string> {
  const base = slugify(name) || "service";

  for (let attempt = 0; ; attempt++) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const [clash] = await db
      .select({ id: services.id })
      .from(services)
      .where(
        excludeId
          ? and(eq(services.slug, candidate), ne(services.id, excludeId))
          : eq(services.slug, candidate),
      )
      .limit(1);

    if (!clash) return candidate;
  }
}

export async function createService(
  _previous: ServiceFormState,
  formData: FormData,
): Promise<ServiceFormState> {
  await requireAdminForAction();

  const parsed = serviceSchema.safeParse(readForm(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please check the highlighted fields.",
      errors: fieldErrors(parsed.error.issues),
    };
  }

  const input = parsed.data;
  await db.insert(services).values({
    ...input,
    slug: await uniqueSlug(input.name),
  });

  revalidatePath("/admin/services");
  revalidatePath("/services");
  redirect("/admin/services?created=1");
}

export async function updateService(
  _previous: ServiceFormState,
  formData: FormData,
): Promise<ServiceFormState> {
  await requireAdminForAction();

  const id = formData.get("id");
  if (typeof id !== "string") {
    return { status: "error", message: "Something went wrong. Please try again." };
  }

  const parsed = serviceSchema.safeParse(readForm(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please check the highlighted fields.",
      errors: fieldErrors(parsed.error.issues),
    };
  }

  const [existing] = await db
    .select({ slug: services.slug, name: services.name })
    .from(services)
    .where(eq(services.id, id))
    .limit(1);

  if (!existing) {
    return { status: "error", message: "That service no longer exists." };
  }

  await db
    .update(services)
    .set({
      ...parsed.data,
      // Keep the existing slug: renaming a service must not break links
      // already sent to clients.
      slug: existing.slug,
      updatedAt: new Date(),
    })
    .where(eq(services.id, id));

  revalidatePath("/admin/services");
  revalidatePath(`/admin/services/${id}`);
  revalidatePath("/services");
  redirect("/admin/services?saved=1");
}

/** Show or hide a service in the public booking flow. */
export async function toggleServiceActive(formData: FormData): Promise<void> {
  await requireAdminForAction();

  const id = formData.get("id");
  if (typeof id !== "string") return;

  await db
    .update(services)
    .set({
      isActive: sql`not ${services.isActive}`,
      updatedAt: new Date(),
    })
    .where(eq(services.id, id));

  revalidatePath("/admin/services");
  revalidatePath("/services");
}

/**
 * Delete a service — only when nothing references it.
 *
 * The foreign key is `on delete restrict`, so Postgres would refuse anyway;
 * checking first lets us explain *why* instead of surfacing a constraint
 * error. A service with history should be disabled, not deleted: removing it
 * would take its appointments' price and duration snapshots with it.
 */
export async function deleteService(
  _previous: ServiceFormState,
  formData: FormData,
): Promise<ServiceFormState> {
  await requireAdminForAction();

  const id = formData.get("id");
  if (typeof id !== "string") {
    return { status: "error", message: "Something went wrong. Please try again." };
  }

  const [{ total }] = await db
    .select({ total: count() })
    .from(appointments)
    .where(eq(appointments.serviceId, id));

  if (total > 0) {
    return {
      status: "error",
      message: `This service has ${total.toLocaleString()} ${total === 1 ? "appointment" : "appointments"} against it, so it can't be deleted — its history would go too. Turn it off instead to hide it from clients.`,
    };
  }

  await db.delete(services).where(eq(services.id, id));

  revalidatePath("/admin/services");
  revalidatePath("/services");
  redirect("/admin/services?deleted=1");
}

/** Upcoming bookings for a service — shown before disabling or deleting it. */
export async function countUpcoming(serviceId: string): Promise<number> {
  const [{ total }] = await db
    .select({ total: count() })
    .from(appointments)
    .where(
      and(
        eq(appointments.serviceId, serviceId),
        eq(appointments.status, "confirmed"),
        gt(appointments.startAt, new Date()),
      ),
    );
  return total;
}
