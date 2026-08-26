import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { CancelForm } from "@/components/booking/cancel-form";
import { VerifyGate } from "@/components/booking/verify-gate";
import { Button } from "@/components/ui/button";
import { manageUrl, resolveBookingAccess } from "@/lib/booking-access";
import { getManageability, manageBlockCopy } from "@/lib/booking-policy";
import { formatDuration, formatPrice, formatReference } from "@/lib/format";
import { getBusinessSettings } from "@/lib/queries/settings";
import {
  formatDateFull,
  formatTime,
  toPlainDate,
  zoneAbbreviation,
} from "@/lib/time";

export const metadata: Metadata = {
  title: "Cancel your appointment",
  robots: { index: false, follow: false },
};

export default async function CancelPage(
  props: PageProps<"/booking/[reference]/cancel">,
) {
  const [{ reference }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ]);

  const settings = await getBusinessSettings();
  const token =
    typeof searchParams.token === "string" ? searchParams.token : undefined;

  const access = await resolveBookingAccess(reference, token);
  if (access.status === "not_found") notFound();
  if (access.status === "unverified") {
    return <VerifyGate reference={access.reference} phone={settings.phone} />;
  }

  const { appointment } = access;
  const { timezone } = settings;
  const date = toPlainDate(appointment.startAt, timezone);
  const backHref = manageUrl(appointment);

  const policy = getManageability({
    status: appointment.status,
    startAt: appointment.startAt,
    cancellationCutoffHours: settings.cancellationCutoffHours,
    now: new Date(),
  });

  // The same rule that hides the button also guards the page, so a stale or
  // hand-typed URL can't get further than the button would have.
  if (!policy.canCancel && policy.block) {
    const copy = manageBlockCopy(policy.block, settings);
    return (
      <main id="main" className="mx-auto w-full max-w-md px-5 py-14 sm:px-8 lg:py-24">
        <h1 className="text-title text-ink">{copy.heading}</h1>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-soft">
          {copy.body}
        </p>
        <div className="mt-8 flex flex-col gap-2 sm:flex-row">
          <Button asChild variant="secondary">
            <Link href={backHref}>Back to my booking</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href="/book">Book something new</Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main id="main" className="mx-auto w-full max-w-md px-5 py-12 sm:px-8 lg:py-20">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-ink-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" />
        Back to my booking
      </Link>

      <h1 className="text-title mt-6 text-ink">Cancel this appointment?</h1>
      <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-soft">
        The slot goes straight back into the diary, so please only cancel if
        you&rsquo;re sure. You can always book again afterwards.
      </p>

      <div className="mt-8 rounded-lg border border-line bg-surface shadow-xs">
        <div className="border-b border-line px-5 py-4">
          <p className="font-display text-[1.125rem] leading-snug text-ink">
            {appointment.serviceName}
          </p>
          <p className="tnum mt-1 text-sm text-ink-muted">
            {formatReference(appointment.reference)}
          </p>
        </div>
        <dl className="divide-y divide-line text-sm">
          <div className="flex items-baseline justify-between gap-4 px-5 py-3">
            <dt className="text-ink-muted">When</dt>
            <dd className="text-right text-ink">
              {formatDateFull(date, timezone)}
              <span className="tnum block text-ink-muted">
                {formatTime(appointment.startAt, timezone)}{" "}
                {zoneAbbreviation(appointment.startAt, timezone)}
              </span>
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 px-5 py-3">
            <dt className="text-ink-muted">Length</dt>
            <dd className="tnum text-ink">
              {formatDuration(appointment.durationMinutesAtBooking)}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 px-5 py-3">
            <dt className="text-ink-muted">Price</dt>
            <dd className="tnum text-ink">
              {formatPrice(appointment.priceCentsAtBooking)}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-8">
        <CancelForm
          reference={appointment.reference}
          token={appointment.manageToken}
          backHref={backHref}
        />
      </div>

      <p className="mt-6 text-center text-xs leading-relaxed text-ink-muted">
        Prefer to move it instead?{" "}
        <Link
          href={manageUrl(appointment, "/reschedule")}
          className="text-accent underline underline-offset-4"
        >
          Reschedule
        </Link>{" "}
        and keep your place.
      </p>
    </main>
  );
}
