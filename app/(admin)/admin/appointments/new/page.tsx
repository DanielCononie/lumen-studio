import type { Metadata } from "next";
import Link from "next/link";
import { asc } from "drizzle-orm";
import { ArrowLeft, CalendarX2, Check } from "lucide-react";

import { db, services } from "@/db";
import { AdminBookingForm } from "@/components/admin/booking/admin-booking-form";
import { PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  STAFF_RULE_OVERRIDES,
  getAvailabilityForDate,
} from "@/lib/availability/query";
import { readDateParam, readTimeParam } from "@/lib/booking-params";
import { formatDuration, formatPrice } from "@/lib/format";
import { getBusinessSettings } from "@/lib/queries/settings";
import {
  addDays,
  formatDateFull,
  formatWallTime,
  todayInZone,
  toMinutes,
} from "@/lib/time";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "New appointment",
  robots: { index: false, follow: false },
};

/** Group the slot grid the way a receptionist reads a day. */
const PARTS = [
  { label: "Morning", until: 12 * 60 },
  { label: "Afternoon", until: 17 * 60 },
  { label: "Evening", until: 24 * 60 },
];

export default async function NewAppointmentPage(
  props: PageProps<"/admin/appointments/new">,
) {
  const searchParams = await props.searchParams;
  const settings = await getBusinessSettings();
  const { timezone } = settings;
  const now = new Date();
  const today = todayInZone(timezone, now);

  const bookable = await db
    .select()
    .from(services)
    .orderBy(asc(services.sortOrder), asc(services.name));

  const serviceId =
    typeof searchParams.service === "string"
      ? searchParams.service
      : undefined;
  const service = bookable.find((s) => s.id === serviceId) ?? null;

  const date = readDateParam(searchParams.date) ?? today;
  const time = readTimeParam(searchParams.time);

  // Staff aren't held to the customer lead time — see STAFF_RULE_OVERRIDES.
  const day = service
    ? await getAvailabilityForDate(service.id, date, {
        now,
        ruleOverrides: STAFF_RULE_OVERRIDES,
      })
    : null;

  const chosen = time && day ? day.slots.find((s) => s.time === time) : undefined;

  const href = (params: Record<string, string | undefined>) => {
    const search = new URLSearchParams();
    const merged = { service: serviceId, date, time: time ?? undefined, ...params };
    for (const [key, value] of Object.entries(merged)) {
      if (value) search.set(key, value);
    }
    return `/admin/appointments/new?${search.toString()}`;
  };

  const grouped = PARTS.map((part, index) => ({
    ...part,
    slots: (day?.slots ?? []).filter((slot) => {
      const minutes = toMinutes(slot.time);
      return minutes >= (index === 0 ? 0 : PARTS[index - 1].until) && minutes < part.until;
    }),
  })).filter((part) => part.slots.length > 0);

  return (
    <>
      <PageHeader
        title="New appointment"
        description="Booking on behalf of a client — by phone, or at the desk."
        action={
          <Button asChild variant="ghost" size="sm">
            <Link href="/admin/calendar">
              <ArrowLeft /> Back to calendar
            </Link>
          </Button>
        }
      />

      <div className="grid gap-6 px-5 py-6 sm:px-8 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          {/* ------------------------------------------------------ service */}
          <Card>
            <CardHeader>
              <CardTitle>1 · Service</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-2 sm:grid-cols-2">
                {bookable.map((option) => {
                  const active = option.id === service?.id;
                  return (
                    <Link
                      key={option.id}
                      href={href({ service: option.id, time: undefined })}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-md border px-3 py-2.5 transition-colors",
                        active
                          ? "border-accent bg-accent-soft"
                          : "border-line-strong bg-surface hover:border-ink-muted/50",
                      )}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">
                          {option.name}
                        </span>
                        <span className="tnum block text-xs text-ink-muted">
                          {formatDuration(option.durationMinutes)} ·{" "}
                          {formatPrice(option.priceCents)}
                        </span>
                      </span>
                      {!option.isActive && <Badge tone="neutral">Hidden</Badge>}
                      {active && <Check className="size-4 shrink-0 text-accent" />}
                    </Link>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* --------------------------------------------------- date & time */}
          <Card>
            <CardHeader>
              <CardTitle>2 · Date and time</CardTitle>
              {service && (
                <span className="tnum text-xs text-ink-muted">
                  {formatDateFull(date, timezone)}
                </span>
              )}
            </CardHeader>
            <CardContent className="space-y-5">
              {!service ? (
                <p className="py-6 text-center text-sm text-ink-muted">
                  Choose a service first.
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Forward only — the engine rejects past dates, so a
                        yesterday chip would always be a dead end. */}
                    {[0, 1, 2, 3, 4, 5, 6, 7].map((offset) => {
                      const candidate = addDays(today, offset);
                      const active = candidate === date;
                      return (
                        <Link
                          key={candidate}
                          href={href({ date: candidate, time: undefined })}
                          className={cn(
                            "tnum rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors",
                            active
                              ? "border-accent bg-accent text-ink-inverse"
                              : "border-line-strong bg-surface text-ink-soft hover:bg-sand",
                          )}
                        >
                          {offset === 0
                            ? "Today"
                            : offset === 1
                              ? "Tomorrow"
                              : formatDateFull(candidate, timezone)
                                  .split(",")[0]
                                  .slice(0, 3) +
                                " " +
                                candidate.slice(8)}
                        </Link>
                      );
                    })}
                  </div>

                  {grouped.length === 0 ? (
                    <div className="flex flex-col items-center rounded-md border border-dashed border-line-strong bg-canvas-sunk px-4 py-10 text-center">
                      <CalendarX2 className="size-5 text-ink-muted/60" />
                      <p className="mt-3 text-sm font-medium text-ink">
                        {day?.status === "closed" || day?.status === "holiday"
                          ? day.note ?? "The studio is closed"
                          : "Nothing free for this service"}
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">
                        Try another date, or a shorter service.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {grouped.map((part) => (
                        <div key={part.label}>
                          <p className="text-overline mb-2 text-ink-muted">
                            {part.label}
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {part.slots.map((slot) => (
                              <Link
                                key={slot.time}
                                href={href({ time: slot.time })}
                                className={cn(
                                  "tnum rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors",
                                  slot.time === time
                                    ? "border-accent bg-accent text-ink-inverse"
                                    : "border-line-strong bg-surface text-ink hover:border-accent hover:bg-accent-soft",
                                )}
                              >
                                {formatWallTime(slot.time)}
                              </Link>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {/* --------------------------------------------------------- client */}
          <Card>
            <CardHeader>
              <CardTitle>3 · Client</CardTitle>
            </CardHeader>
            <CardContent>
              {!service || !chosen ? (
                <p className="py-6 text-center text-sm text-ink-muted">
                  Pick a service and time first.
                </p>
              ) : (
                <AdminBookingForm
                  serviceId={service.id}
                  date={date}
                  time={chosen.time}
                />
              )}
            </CardContent>
          </Card>
        </div>

        {/* --------------------------------------------------------- summary */}
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <Card>
            <CardHeader>
              <CardTitle>Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <Row label="Service">
                {service ? service.name : <Muted>Not chosen</Muted>}
              </Row>
              <Row label="Date">{formatDateFull(date, timezone)}</Row>
              <Row label="Time">
                {chosen ? (
                  <span className="tnum">{formatWallTime(chosen.time)}</span>
                ) : (
                  <Muted>Not chosen</Muted>
                )}
              </Row>
              <Row label="Length">
                {service ? (
                  formatDuration(service.durationMinutes)
                ) : (
                  <Muted>—</Muted>
                )}
              </Row>
              <div className="flex items-center justify-between gap-4 border-t border-line pt-3">
                <span className="font-medium text-ink">Total</span>
                <span className="tnum font-display text-[1.25rem] font-semibold text-ink">
                  {service ? formatPrice(service.priceCents) : "—"}
                </span>
              </div>
            </CardContent>
          </Card>

          <p className="mt-3 px-1 text-xs leading-relaxed text-ink-muted">
            Studio bookings ignore the {settings.minLeadMinutes}-minute notice
            customers need online, so you can take a booking for later today.
          </p>
        </aside>
      </div>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="text-ink-muted">{label}</span>
      <span className="text-right text-ink">{children}</span>
    </div>
  );
}

function Muted({ children }: { children: React.ReactNode }) {
  return <span className="text-ink-muted/70">{children}</span>;
}
