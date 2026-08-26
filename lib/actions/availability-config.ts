"use server";

import { revalidatePath } from "next/cache";
import { and, count, eq, gt, gte, lt } from "drizzle-orm";

import { db, appointments, businessHours, scheduleExceptions, timeBlocks } from "@/db";
import { requireAdminForAction } from "@/lib/auth/guard";
import { getBusinessSettings } from "@/lib/queries/settings";
import { addDays, toInstant, type PlainDate, type WallTime } from "@/lib/time";
import {
  businessHoursSchema,
  scheduleExceptionSchema,
  timeBlockSchema,
} from "@/lib/validation/admin";

export type ConfigState = {
  status: "idle" | "error" | "success";
  message?: string;
};

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

/** Every page that reads the diary has to be refreshed after a change. */
function revalidateSchedule() {
  revalidatePath("/admin/availability");
  revalidatePath("/admin/calendar");
  revalidatePath("/admin");
  revalidatePath("/book", "layout");
  revalidatePath("/");
}

/* ---------------------------------------------------------- weekly hours -- */

export async function saveBusinessHours(
  _previous: ConfigState,
  formData: FormData,
): Promise<ConfigState> {
  await requireAdminForAction();

  const rows = Array.from({ length: 7 }, (_, dayOfWeek) => ({
    dayOfWeek,
    isClosed: formData.get(`closed-${dayOfWeek}`) === "on",
    openTime: (formData.get(`open-${dayOfWeek}`) as string) || "",
    closeTime: (formData.get(`close-${dayOfWeek}`) as string) || "",
  }));

  const parsed = businessHoursSchema.safeParse(rows);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const index = typeof issue.path[0] === "number" ? issue.path[0] : null;
    return {
      status: "error",
      message: index !== null ? `${DAY_NAMES[index]}: ${issue.message}` : issue.message,
    };
  }

  await db.transaction(async (tx) => {
    for (const day of parsed.data) {
      await tx
        .update(businessHours)
        .set({
          isClosed: day.isClosed,
          // A closed day carries no times, so they're cleared rather than
          // left behind to confuse the next person who opens the day.
          openTime: day.isClosed ? null : (day.openTime as WallTime),
          closeTime: day.isClosed ? null : (day.closeTime as WallTime),
        })
        .where(eq(businessHours.dayOfWeek, day.dayOfWeek));
    }
  });

  revalidateSchedule();
  return { status: "success", message: "Opening hours saved." };
}

/* -------------------------------------------------------------- closures -- */

/**
 * How many confirmed bookings sit inside a window.
 *
 * Closing a date doesn't cancel what's already booked into it — the
 * appointments stay, and the studio has to deal with them. Saying so up front
 * is the difference between a warning and a nasty surprise.
 */
async function countConfirmedBetween(startAt: Date, endAt: Date): Promise<number> {
  const [{ total }] = await db
    .select({ total: count() })
    .from(appointments)
    .where(
      and(
        eq(appointments.status, "confirmed"),
        lt(appointments.startAt, endAt),
        gt(appointments.endAt, startAt),
      ),
    );
  return total;
}

export async function saveScheduleException(
  _previous: ConfigState,
  formData: FormData,
): Promise<ConfigState> {
  await requireAdminForAction();

  const parsed = scheduleExceptionSchema.safeParse({
    date: formData.get("date"),
    isClosed: formData.get("isClosed") !== "hours",
    openTime: (formData.get("openTime") as string) || "",
    closeTime: (formData.get("closeTime") as string) || "",
    note: formData.get("note") ?? "",
  });

  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0].message };
  }

  const exception = parsed.data;
  const { timezone } = await getBusinessSettings();

  const dayStart = toInstant(exception.date, "00:00", timezone);
  const dayEnd = toInstant(addDays(exception.date, 1), "00:00", timezone);
  const affected = await countConfirmedBetween(dayStart, dayEnd);

  await db
    .insert(scheduleExceptions)
    .values({
      date: exception.date,
      isClosed: exception.isClosed,
      openTime: exception.isClosed ? null : (exception.openTime as WallTime),
      closeTime: exception.isClosed ? null : (exception.closeTime as WallTime),
      note: exception.note,
    })
    .onConflictDoUpdate({
      target: scheduleExceptions.date,
      set: {
        isClosed: exception.isClosed,
        openTime: exception.isClosed ? null : (exception.openTime as WallTime),
        closeTime: exception.isClosed ? null : (exception.closeTime as WallTime),
        note: exception.note,
      },
    });

  revalidateSchedule();

  return {
    status: "success",
    message:
      affected > 0
        ? `Saved — but ${affected} confirmed ${affected === 1 ? "booking is" : "bookings are"} already in the diary that day. They haven't been cancelled; you'll need to contact those clients.`
        : "Closure saved.",
  };
}

export async function deleteScheduleException(formData: FormData): Promise<void> {
  await requireAdminForAction();

  const id = formData.get("id");
  if (typeof id !== "string") return;

  await db.delete(scheduleExceptions).where(eq(scheduleExceptions.id, id));
  revalidateSchedule();
}

/* ----------------------------------------------------------- time blocks -- */

export async function createTimeBlock(
  _previous: ConfigState,
  formData: FormData,
): Promise<ConfigState> {
  await requireAdminForAction();

  const parsed = timeBlockSchema.safeParse({
    date: formData.get("date"),
    startTime: formData.get("startTime"),
    endTime: formData.get("endTime"),
    reason: formData.get("reason"),
  });

  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0].message };
  }

  const block = parsed.data;
  const { timezone } = await getBusinessSettings();

  const startAt = toInstant(block.date as PlainDate, block.startTime as WallTime, timezone);
  const endAt = toInstant(block.date as PlainDate, block.endTime as WallTime, timezone);

  const affected = await countConfirmedBetween(startAt, endAt);

  await db.insert(timeBlocks).values({
    startAt,
    endAt,
    reason: block.reason,
  });

  revalidateSchedule();

  return {
    status: "success",
    message:
      affected > 0
        ? `Block added — but it overlaps ${affected} confirmed ${affected === 1 ? "booking" : "bookings"}, which are still in the diary.`
        : "Block added.",
  };
}

export async function deleteTimeBlock(formData: FormData): Promise<void> {
  await requireAdminForAction();

  const id = formData.get("id");
  if (typeof id !== "string") return;

  await db.delete(timeBlocks).where(eq(timeBlocks.id, id));
  revalidateSchedule();
}

/* ----------------------------------------------------------------- reads -- */

export async function listUpcomingExceptions(today: PlainDate) {
  return db
    .select()
    .from(scheduleExceptions)
    .where(gte(scheduleExceptions.date, today))
    .orderBy(scheduleExceptions.date)
    .limit(24);
}

export async function listUpcomingBlocks(from: Date) {
  return db
    .select()
    .from(timeBlocks)
    .where(gte(timeBlocks.startAt, from))
    .orderBy(timeBlocks.startAt)
    .limit(24);
}
