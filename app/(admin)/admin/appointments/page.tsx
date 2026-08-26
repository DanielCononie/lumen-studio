import type { Metadata } from "next";
import Link from "next/link";
import { asc } from "drizzle-orm";
import { CalendarSearch, Plus } from "lucide-react";

import { db, services } from "@/db";
import { AppointmentFilters } from "@/components/admin/appointment-filters";
import { AppointmentTable } from "@/components/admin/appointment-table";
import { EmptyState } from "@/components/admin/empty-state";
import { PageHeader } from "@/components/admin/page-header";
import { Pagination } from "@/components/admin/pagination";
import { Button } from "@/components/ui/button";
import { readDateParam } from "@/lib/booking-params";
import { listAppointments } from "@/lib/queries/appointments";
import { getBusinessSettings } from "@/lib/queries/settings";
import type { AppointmentStatus } from "@/db/schema";

export const metadata: Metadata = {
  title: "Appointments",
  robots: { index: false, follow: false },
};

const STATUSES: AppointmentStatus[] = [
  "confirmed",
  "completed",
  "cancelled",
  "no_show",
];

function readStatus(value: string | string[] | undefined) {
  return typeof value === "string" && STATUSES.includes(value as AppointmentStatus)
    ? (value as AppointmentStatus)
    : "all";
}

function readPage(value: string | string[] | undefined) {
  const parsed = typeof value === "string" ? Number.parseInt(value, 10) : 1;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

export default async function AppointmentsPage(
  props: PageProps<"/admin/appointments">,
) {
  const searchParams = await props.searchParams;
  const settings = await getBusinessSettings();
  const now = new Date();

  const query = typeof searchParams.q === "string" ? searchParams.q : undefined;
  const status = readStatus(searchParams.status);
  const serviceId =
    typeof searchParams.service === "string" ? searchParams.service : "all";
  const from = readDateParam(searchParams.from) ?? undefined;
  const to = readDateParam(searchParams.to) ?? undefined;
  const page = readPage(searchParams.page);

  const [result, allServices] = await Promise.all([
    listAppointments({
      query,
      status,
      serviceId,
      from,
      to,
      page,
      perPage: 25,
      timezone: settings.timezone,
    }),
    db.select().from(services).orderBy(asc(services.sortOrder), asc(services.name)),
  ]);

  const hrefFor = (nextPage: number) => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (status !== "all") params.set("status", status);
    if (serviceId !== "all") params.set("service", serviceId);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (nextPage > 1) params.set("page", String(nextPage));
    const search = params.toString();
    return search ? `/admin/appointments?${search}` : "/admin/appointments";
  };

  const filtered = Boolean(query || status !== "all" || serviceId !== "all" || from || to);

  return (
    <>
      <PageHeader
        title="Appointments"
        description={`${result.total.toLocaleString()} ${result.total === 1 ? "booking" : "bookings"}${filtered ? " matching your filters" : " on the books"}`}
        action={
          <Button asChild size="sm">
            <Link href="/admin/appointments/new">
              <Plus /> New appointment
            </Link>
          </Button>
        }
      />

      <div className="space-y-5 px-5 py-6 sm:px-8">
        <AppointmentFilters services={allServices} />

        {result.rows.length === 0 ? (
          <EmptyState
            icon={CalendarSearch}
            title={filtered ? "Nothing matches those filters" : "No appointments yet"}
            body={
              filtered
                ? "Try widening the date range, or clearing the search."
                : "Bookings made online or added here will appear in this list."
            }
            action={
              filtered ? (
                <Button asChild variant="secondary" size="sm">
                  <Link href="/admin/appointments">Clear filters</Link>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <AppointmentTable
              rows={result.rows}
              timezone={settings.timezone}
              now={now}
            />
            <Pagination
              page={result.page}
              pageCount={result.pageCount}
              total={result.total}
              perPage={result.perPage}
              hrefFor={hrefFor}
            />
          </>
        )}
      </div>
    </>
  );
}
