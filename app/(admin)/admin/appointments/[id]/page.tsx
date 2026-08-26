import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, ExternalLink, Mail, Phone } from "lucide-react";

import {
  InternalNotes,
  StatusActions,
} from "@/components/admin/appointment-actions";
import { ActivityTimeline } from "@/components/admin/activity-timeline";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { manageUrl } from "@/lib/booking-access";
import {
  formatDuration,
  formatPhone,
  formatPrice,
  formatReference,
} from "@/lib/format";
import {
  findAppointmentById,
  listAppointmentEvents,
} from "@/lib/queries/appointments";
import { getBusinessSettings } from "@/lib/queries/settings";
import {
  formatDateFull,
  formatTime,
  toPlainDate,
  zoneAbbreviation,
} from "@/lib/time";

export const metadata: Metadata = {
  title: "Appointment",
  robots: { index: false, follow: false },
};

export default async function AppointmentDetailPage(
  props: PageProps<"/admin/appointments/[id]">,
) {
  const { id } = await props.params;

  const appointment = await findAppointmentById(id);
  if (!appointment) notFound();

  const [settings, events] = await Promise.all([
    getBusinessSettings(),
    listAppointmentEvents(appointment.id),
  ]);

  const { timezone } = settings;
  const now = new Date();
  const date = toPlainDate(appointment.startAt, timezone);
  const isPast = appointment.endAt <= now;

  return (
    <>
      <PageHeader
        title={`${appointment.firstName} ${appointment.lastName}`}
        description={`${appointment.serviceName} · ${formatReference(appointment.reference)}`}
        action={
          <Button asChild variant="ghost" size="sm">
            <Link href="/admin/appointments">
              <ArrowLeft /> All appointments
            </Link>
          </Button>
        }
      />

      <div className="grid gap-6 px-5 py-6 sm:px-8 lg:grid-cols-[1.4fr_1fr]">
        {/* ----------------------------------------------------- left column */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Appointment</CardTitle>
              <StatusBadge status={appointment.status} />
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <p className="font-display text-[1.375rem] leading-tight text-ink">
                  {formatDateFull(date, timezone)}
                </p>
                <p className="tnum mt-1 text-[1.0625rem] text-accent">
                  {formatTime(appointment.startAt, timezone)} –{" "}
                  {formatTime(
                    new Date(
                      appointment.startAt.getTime() +
                        appointment.durationMinutesAtBooking * 60_000,
                    ),
                    timezone,
                  )}{" "}
                  <span className="text-xs text-ink-muted">
                    {zoneAbbreviation(appointment.startAt, timezone)}
                  </span>
                </p>
              </div>

              <dl className="grid gap-x-8 gap-y-3 border-t border-line pt-4 text-sm sm:grid-cols-3">
                <Detail label="Service">{appointment.serviceName}</Detail>
                <Detail label="Length">
                  {formatDuration(appointment.durationMinutesAtBooking)}
                </Detail>
                <Detail label="Price">
                  <span className="tnum">
                    {formatPrice(appointment.priceCentsAtBooking)}
                  </span>
                </Detail>
                <Detail label="Booked via">
                  {appointment.source === "online" ? "Online" : "By the studio"}
                </Detail>
                <Detail label="Reference">
                  <span className="tnum">
                    {formatReference(appointment.reference)}
                  </span>
                </Detail>
                <Detail label="Booked on">
                  {formatDateFull(
                    toPlainDate(appointment.createdAt, timezone),
                    timezone,
                  )}
                </Detail>
              </dl>

              {appointment.customerNotes && (
                <div className="rounded-md border border-line bg-canvas-sunk px-4 py-3">
                  <p className="text-overline mb-1.5 text-ink-muted">
                    Note from the client
                  </p>
                  <p className="text-sm leading-relaxed text-ink-soft">
                    {appointment.customerNotes}
                  </p>
                </div>
              )}

              {appointment.status === "cancelled" &&
                appointment.cancellationReason && (
                  <div className="rounded-md border border-rose/20 bg-rose-soft px-4 py-3">
                    <p className="text-overline mb-1.5 text-rose">
                      Cancellation reason
                    </p>
                    <p className="text-sm leading-relaxed text-rose">
                      {appointment.cancellationReason}
                    </p>
                  </div>
                )}

              <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
                {appointment.status !== "cancelled" && (
                  <Button asChild variant="secondary" size="sm">
                    <Link href={`/admin/appointments/${appointment.id}/reschedule`}>
                      <CalendarClock /> Move
                    </Link>
                  </Button>
                )}
                <StatusActions
                  appointmentId={appointment.id}
                  status={appointment.status}
                  isPast={isPast}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Studio notes</CardTitle>
              <span className="text-xs text-ink-muted">Never shown to the client</span>
            </CardHeader>
            <CardContent>
              <InternalNotes
                appointmentId={appointment.id}
                defaultValue={appointment.internalNotes}
              />
            </CardContent>
          </Card>
        </div>

        {/* ---------------------------------------------------- right column */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Client</CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link href={`/admin/customers/${appointment.customerId}`}>
                  Profile
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="font-medium text-ink">
                {appointment.firstName} {appointment.lastName}
              </p>
              <a
                href={`mailto:${appointment.email}`}
                className="flex items-center gap-2 text-sm text-ink-soft transition-colors hover:text-accent"
              >
                <Mail className="size-3.5 shrink-0 text-ink-muted" />
                <span className="truncate">{appointment.email}</span>
              </a>
              {appointment.phone && (
                <a
                  href={`tel:${appointment.phone.replace(/\s/g, "")}`}
                  className="flex items-center gap-2 text-sm text-ink-soft transition-colors hover:text-accent"
                >
                  <Phone className="size-3.5 shrink-0 text-ink-muted" />
                  <span className="tnum">{formatPhone(appointment.phone)}</span>
                </a>
              )}
              <a
                href={manageUrl(appointment)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 border-t border-line pt-3 text-xs text-ink-muted transition-colors hover:text-accent"
              >
                <ExternalLink className="size-3" />
                Open the client&rsquo;s booking page
              </a>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Activity</CardTitle>
            </CardHeader>
            <ActivityTimeline events={events} timezone={timezone} />
          </Card>
        </div>
      </div>
    </>
  );
}

function Detail({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="mt-0.5 text-ink">{children}</dd>
    </div>
  );
}
