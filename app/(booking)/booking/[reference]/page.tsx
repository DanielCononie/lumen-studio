import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CalendarPlus,
  Check,
  Clock,
  MapPin,
  Scissors,
  Ticket,
} from "lucide-react";

import { Badge, Dot } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getBusinessSettings } from "@/lib/queries/settings";
import { resolveBookingAccess, manageUrl } from "@/lib/booking-access";
import { getManageability, manageBlockCopy } from "@/lib/booking-policy";
import { VerifyGate } from "@/components/booking/verify-gate";
import { FormAlert } from "@/components/booking/form-alert";
import {
  formatDuration,
  formatPrice,
  formatReference,
  fullName,
} from "@/lib/format";
import {
  formatDateFull,
  formatTime,
  toPlainDate,
  zoneAbbreviation,
  zoneLongName,
} from "@/lib/time";
import { TimezoneNotice } from "@/components/booking/timezone-notice";

// A booking page is reached in three states — just booked, upcoming, and
// cancelled — and the browser tab should say which. `metadata` is static, so
// this has to be generated.
export async function generateMetadata(
  props: PageProps<"/booking/[reference]">,
): Promise<Metadata> {
  const [{ reference }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ]);

  const token =
    typeof searchParams.token === "string" ? searchParams.token : undefined;
  const access = await resolveBookingAccess(reference, token);

  const title =
    access.status !== "granted"
      ? "Find your booking"
      : access.appointment.status === "cancelled"
        ? "Booking cancelled"
        : searchParams.just_booked === "1"
          ? "Booking confirmed"
          : "Your appointment";

  return { title, robots: { index: false, follow: false } };
}

export default async function ConfirmationPage(
  props: PageProps<"/booking/[reference]">,
) {
  const [{ reference }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ]);

  const settings = await getBusinessSettings();
  const token =
    typeof searchParams.token === "string" ? searchParams.token : undefined;

  // The reference identifies the booking; it does not authorise seeing it.
  // Without a valid manage token, ask for the surname instead of showing a
  // stranger someone's name, email and phone number.
  const access = await resolveBookingAccess(reference, token);
  if (access.status === "not_found") notFound();
  if (access.status === "unverified") {
    return <VerifyGate reference={access.reference} phone={settings.phone} />;
  }

  const { appointment } = access;
  const { timezone } = settings;
  const now = new Date();
  const justBooked = searchParams.just_booked === "1";
  const justCancelled = searchParams.cancelled === "1";
  const justRescheduled = searchParams.rescheduled === "1";
  const date = toPlainDate(appointment.startAt, timezone);
  const cancelled = appointment.status === "cancelled";

  const policy = getManageability({
    status: appointment.status,
    startAt: appointment.startAt,
    cancellationCutoffHours: settings.cancellationCutoffHours,
    now,
  });

  return (
    <main id="main" className="mx-auto w-full max-w-2xl px-5 py-12 sm:px-8 lg:py-20">
      {/* ------------------------------------------------------------ head */}
      <div className="text-center">
        {cancelled ? (
          <Badge tone="cancelled" className="mb-6">
            <Dot /> Cancelled
          </Badge>
        ) : (
          <span
            aria-hidden
            className="mx-auto mb-6 flex size-14 items-center justify-center rounded-full bg-sage-soft"
          >
            <Check className="size-6 text-sage" strokeWidth={2.5} />
          </span>
        )}

        <h1 className="text-title text-ink">
          {cancelled
            ? "This booking was cancelled"
            : justBooked
              ? "You're booked in"
              : "Your appointment"}
        </h1>

        <p className="mx-auto mt-3 max-w-md text-[0.9375rem] leading-relaxed text-ink-soft">
          {cancelled ? (
            <>
              Nothing is held for you. You&rsquo;re welcome to{" "}
              <Link href="/book" className="text-accent underline underline-offset-4">
                book again
              </Link>{" "}
              whenever suits.
            </>
          ) : justBooked ? (
            <>
              We&rsquo;ve got you down, {appointment.firstName}. Keep your
              reference somewhere handy — it&rsquo;s all you need to change or
              cancel.
            </>
          ) : (
            <>Here&rsquo;s everything about your upcoming visit.</>
          )}
        </p>
      </div>

      {(justCancelled || justRescheduled) && (
        <FormAlert tone="success" className="mt-8">
          {justCancelled
            ? "Your booking has been cancelled. We've let the studio know."
            : "Your appointment has been moved. The new time is below."}
        </FormAlert>
      )}

      {/* --------------------------------------------------------- ticket */}
      <div className="mt-10 overflow-hidden rounded-xl border border-line bg-surface shadow-md">
        <div className="border-b border-dashed border-line bg-canvas-sunk px-6 py-5 text-center">
          <p className="text-overline mb-2 flex items-center justify-center gap-1.5 text-ink-muted">
            <Ticket className="size-3.5" />
            Booking reference
          </p>
          <p className="tnum font-display text-[1.75rem] font-semibold tracking-[0.08em] text-ink">
            {formatReference(appointment.reference)}
          </p>
        </div>

        <div className="px-6 py-7 sm:px-8">
          <p className="font-display text-[1.5rem] leading-tight text-ink">
            {appointment.serviceName}
          </p>

          <p className="mt-4 font-display text-[1.125rem] text-ink">
            {formatDateFull(date, timezone)}
          </p>
          <p className="tnum mt-1 text-[1.125rem] text-accent">
            {formatTime(appointment.startAt, timezone)} –{" "}
            {formatTime(
              new Date(
                appointment.startAt.getTime() +
                  appointment.durationMinutesAtBooking * 60_000,
              ),
              timezone,
            )}{" "}
            <span className="text-sm text-ink-muted">
              {zoneAbbreviation(appointment.startAt, timezone)}
            </span>
          </p>

          <dl className="mt-7 grid gap-x-8 gap-y-4 border-t border-line pt-6 sm:grid-cols-2">
            <Row icon={Clock} label="Duration">
              {formatDuration(appointment.durationMinutesAtBooking)}
            </Row>
            <Row icon={Scissors} label="Price">
              <span className="tnum">
                {formatPrice(appointment.priceCentsAtBooking)}
              </span>
              <span className="ml-2 text-xs text-ink-muted">pay in studio</span>
            </Row>
            <Row icon={CalendarPlus} label="Booked for">
              {fullName(appointment)}
            </Row>
            {settings.addressLine1 && (
              <Row icon={MapPin} label="Where">
                {settings.addressLine1}
                {settings.addressLine2 && (
                  <span className="block text-ink-muted">
                    {settings.addressLine2}
                  </span>
                )}
              </Row>
            )}
          </dl>

          {appointment.customerNotes && (
            <div className="mt-6 rounded-md border border-line bg-canvas-sunk px-4 py-3">
              <p className="text-overline mb-1.5 text-ink-muted">Your note</p>
              <p className="text-sm leading-relaxed text-ink-soft">
                {appointment.customerNotes}
              </p>
            </div>
          )}
        </div>

        {policy.canCancel || policy.canReschedule ? (
          <div className="flex flex-col gap-2 border-t border-line bg-canvas-sunk px-6 py-5 sm:flex-row sm:px-8">
            <Button asChild variant="secondary" className="flex-1">
              <Link href={manageUrl(appointment, "/reschedule")}>Reschedule</Link>
            </Button>
            <Button asChild variant="ghost" className="flex-1">
              <Link href={manageUrl(appointment, "/cancel")}>Cancel booking</Link>
            </Button>
          </div>
        ) : policy.block && policy.block !== "cancelled" ? (
          <div className="border-t border-line bg-canvas-sunk px-6 py-5 sm:px-8">
            <p className="text-sm font-medium text-ink">
              {manageBlockCopy(policy.block, settings).heading}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-ink-muted">
              {manageBlockCopy(policy.block, settings).body}
            </p>
          </div>
        ) : null}
      </div>

      <TimezoneNotice
        businessTimezone={timezone}
        businessZoneLabel={zoneLongName(appointment.startAt, timezone)}
        startAtIso={appointment.startAt.toISOString()}
      />

      {!cancelled && (
        <div className="mt-8 rounded-lg border border-line bg-surface px-5 py-4">
          <h2 className="text-overline mb-3 text-ink-muted">Before you come in</h2>
          <ul className="space-y-2 text-sm leading-relaxed text-ink-soft">
            <li className="flex gap-2.5">
              <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-accent" />
              Arrive five minutes early if you can — there&rsquo;s tea, and
              it gives us time to talk it through properly.
            </li>
            <li className="flex gap-2.5">
              <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-accent" />
              Free to change or cancel up to{" "}
              {settings.cancellationCutoffHours} hours beforehand.
            </li>
            <li className="flex gap-2.5">
              <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-accent" />
              Running late? Call us on {settings.phone} — we&rsquo;ll do what we
              can.
            </li>
          </ul>
        </div>
      )}

      <p className="mt-8 text-center text-sm text-ink-muted">
        <Link href="/" className="transition-colors hover:text-ink">
          Back to Lumen Studio
        </Link>
      </p>
    </main>
  );
}

function Row({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="mb-1 flex items-center gap-1.5 text-xs text-ink-muted">
        <Icon className="size-3" />
        {label}
      </dt>
      <dd className="text-sm text-ink">{children}</dd>
    </div>
  );
}
