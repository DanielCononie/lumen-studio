import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail, Phone } from "lucide-react";

import { AppointmentTable } from "@/components/admin/appointment-table";
import { EmptyState } from "@/components/admin/empty-state";
import { PageHeader } from "@/components/admin/page-header";
import { StatTile } from "@/components/admin/stat-tile";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoneyCompact, formatPhone, initials } from "@/lib/format";
import { listAppointments } from "@/lib/queries/appointments";
import {
  customerFavouriteServices,
  findCustomerById,
} from "@/lib/queries/customers";
import { getBusinessSettings } from "@/lib/queries/settings";
import { formatDateFull, toPlainDate } from "@/lib/time";
import { CalendarRange } from "lucide-react";

export const metadata: Metadata = {
  title: "Client",
  robots: { index: false, follow: false },
};

export default async function CustomerDetailPage(
  props: PageProps<"/admin/customers/[id]">,
) {
  const { id } = await props.params;

  const customer = await findCustomerById(id);
  if (!customer) notFound();

  const settings = await getBusinessSettings();
  const now = new Date();

  const [history, favourites] = await Promise.all([
    listAppointments({
      customerId: customer.id,
      timezone: settings.timezone,
      perPage: 50,
      order: "desc",
    }),
    customerFavouriteServices(customer.id),
  ]);

  const since = formatDateFull(
    toPlainDate(customer.createdAt, settings.timezone),
    settings.timezone,
  );

  return (
    <>
      <PageHeader
        title={`${customer.firstName} ${customer.lastName}`}
        description={`Client since ${since}`}
        action={
          <Button asChild variant="ghost" size="sm">
            <Link href="/admin/customers">
              <ArrowLeft /> All clients
            </Link>
          </Button>
        }
      />

      <div className="space-y-6 px-5 py-6 sm:px-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatTile label="Visits" value={customer.visits} hint="Kept appointments" />
          <StatTile
            label="Lifetime value"
            value={formatMoneyCompact(customer.lifetimeValueCents)}
            hint="Booked and completed"
          />
          <StatTile
            label="Cancellations"
            value={customer.cancellations}
            hint={
              customer.visits + customer.cancellations > 0
                ? `${Math.round((customer.cancellations / (customer.visits + customer.cancellations)) * 100)}% of bookings`
                : "None"
            }
          />
          <StatTile
            label="Next visit"
            value={
              customer.nextVisitAt
                ? formatDateFull(
                    toPlainDate(customer.nextVisitAt, settings.timezone),
                    settings.timezone,
                  ).replace(/,? \d{4}$/, "")
                : "—"
            }
            hint={customer.nextVisitAt ? "Confirmed" : "Nothing booked"}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
          <div className="min-w-0 space-y-4">
            <h2 className="font-display text-[1.25rem] text-ink">
              Appointment history
            </h2>
            {history.rows.length === 0 ? (
              <EmptyState
                icon={CalendarRange}
                title="No appointments yet"
                body="This client hasn't booked anything."
              />
            ) : (
              <AppointmentTable
                rows={history.rows}
                timezone={settings.timezone}
                now={now}
                hideClient
              />
            )}
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Contact</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden
                    className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sand text-sm font-semibold text-ink-soft"
                  >
                    {initials(customer.firstName, customer.lastName)}
                  </span>
                  <p className="font-medium text-ink">
                    {customer.firstName} {customer.lastName}
                  </p>
                </div>
                <a
                  href={`mailto:${customer.email}`}
                  className="flex items-center gap-2 text-sm text-ink-soft transition-colors hover:text-accent"
                >
                  <Mail className="size-3.5 shrink-0 text-ink-muted" />
                  <span className="truncate">{customer.email}</span>
                </a>
                {customer.phone && (
                  <a
                    href={`tel:${customer.phone.replace(/\s/g, "")}`}
                    className="flex items-center gap-2 text-sm text-ink-soft transition-colors hover:text-accent"
                  >
                    <Phone className="size-3.5 shrink-0 text-ink-muted" />
                    <span className="tnum">{formatPhone(customer.phone)}</span>
                  </a>
                )}
              </CardContent>
            </Card>

            {favourites.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Usually books</CardTitle>
                </CardHeader>
                <ul className="divide-y divide-line">
                  {favourites.map((service) => (
                    <li
                      key={service.serviceId}
                      className="flex items-baseline justify-between gap-4 px-5 py-2.5 text-sm"
                    >
                      <span className="min-w-0 truncate text-ink">
                        {service.name}
                      </span>
                      <span className="tnum shrink-0 text-ink-muted">
                        {service.bookings}×
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            {customer.notes && (
              <Card>
                <CardHeader>
                  <CardTitle>Studio notes</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-ink-soft">
                    {customer.notes}
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
