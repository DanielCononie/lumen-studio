import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";

import { db, services } from "@/db";
import { BookingSummary } from "@/components/booking/booking-summary";
import { DetailsForm } from "@/components/booking/details-form";
import { StepIndicator } from "@/components/booking/step-indicator";
import { getAvailabilityForDate } from "@/lib/availability";
import { getBusinessSettings } from "@/lib/queries/settings";
import { formatWallTime, zoneLongName, type PlainDate, type WallTime } from "@/lib/time";
import { plainDateSchema, wallTimeSchema } from "@/lib/validation/booking";

export const metadata: Metadata = { title: "Your details" };

export default async function DetailsPage(
  props: PageProps<"/book/[serviceSlug]/details">,
) {
  const [{ serviceSlug }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ]);

  const [service] = await db
    .select()
    .from(services)
    .where(and(eq(services.slug, serviceSlug), eq(services.isActive, true)))
    .limit(1);
  if (!service) notFound();

  const date = plainDateSchema.safeParse(searchParams.date);
  const time = wallTimeSchema.safeParse(searchParams.time);
  const backToTimes = `/book/${service.slug}`;

  // Arriving here without a valid slot means a hand-edited or truncated URL.
  // Send them back to pick one rather than showing a form that can't succeed.
  if (!date.success || !time.success) redirect(backToTimes);

  const settings = await getBusinessSettings();
  const now = new Date();

  // Confirm the slot is still free before showing the form. The real check
  // happens again inside the write — this one just avoids wasting the
  // customer's time filling in a form for a slot that has already gone.
  const day = await getAvailabilityForDate(service.id, date.data as PlainDate, { now });
  const stillFree = day.slots.some((slot) => slot.time === time.data);
  if (!stillFree) {
    redirect(`${backToTimes}?date=${date.data}&taken=${time.data}`);
  }

  return (
    <main id="main" className="mx-auto w-full max-w-5xl px-5 py-10 sm:px-8 lg:py-14">
      <StepIndicator
        current={3}
        hrefs={{ 1: "/book", 2: `${backToTimes}?date=${date.data}` }}
      />

      <div className="mt-9 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-title text-ink">Your details</h1>
          <p className="mt-2 text-[0.9375rem] text-ink-soft">
            Almost done — we just need to know who&rsquo;s coming in.
          </p>
        </div>
        <Link
          href={`${backToTimes}?date=${date.data}`}
          className="inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-ink-muted transition-colors hover:text-ink"
        >
          <ArrowLeft className="size-3.5" />
          Change time
        </Link>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
        <div className="order-2 lg:order-1">
          <DetailsForm
            serviceId={service.id}
            date={date.data as PlainDate}
            time={time.data as WallTime}
          />
        </div>

        <aside className="order-1 lg:order-2 lg:sticky lg:top-24 lg:self-start">
          <BookingSummary
            service={service}
            date={date.data as PlainDate}
            time={time.data as WallTime}
            timezone={settings.timezone}
          />
          <p className="mt-3 px-1 text-xs leading-relaxed text-ink-muted">
            {formatWallTime(time.data)} is {zoneLongName(now, settings.timezone)}.
          </p>
        </aside>
      </div>
    </main>
  );
}
