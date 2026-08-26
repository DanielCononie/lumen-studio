import type { Metadata } from "next";
import Link from "next/link";
import { asc, count, eq, sql } from "drizzle-orm";
import { Pencil, Plus, Scissors } from "lucide-react";

import { db, appointments, services } from "@/db";
import { EmptyState } from "@/components/admin/empty-state";
import { PageHeader } from "@/components/admin/page-header";
import { ServiceToggle } from "@/components/admin/service-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/booking/form-alert";
import { formatDuration, formatMoneyCompact, formatPrice } from "@/lib/format";
import type { ServiceCategory } from "@/db/schema";

export const metadata: Metadata = {
  title: "Services",
  robots: { index: false, follow: false },
};

const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  cut: "Cutting",
  colour: "Colour",
  treatment: "Treatment",
  styling: "Styling",
};

const ORDER: ServiceCategory[] = ["cut", "colour", "treatment", "styling"];

export default async function ServicesPage(props: PageProps<"/admin/services">) {
  const searchParams = await props.searchParams;

  /**
   * Booking counts come back with the services in one grouped query rather
   * than a count per row — with thirteen services that's thirteen round
   * trips saved, and it keeps the page a constant number of queries as the
   * menu grows.
   */
  const rows = await db
    .select({
      service: services,
      bookings: count(appointments.id),
      revenueCents: sql<number>`
        coalesce(sum(${appointments.priceCentsAtBooking})
          filter (where ${appointments.status} in ('completed', 'confirmed')), 0)
      `.mapWith(Number),
    })
    .from(services)
    .leftJoin(appointments, eq(appointments.serviceId, services.id))
    .groupBy(services.id)
    .orderBy(asc(services.sortOrder), asc(services.name));

  const notice =
    searchParams.created === "1"
      ? "Service created."
      : searchParams.saved === "1"
        ? "Changes saved."
        : searchParams.deleted === "1"
          ? "Service deleted."
          : null;

  const live = rows.filter((row) => row.service.isActive).length;

  return (
    <>
      <PageHeader
        title="Services"
        description={`${rows.length} on the menu · ${live} bookable online`}
        action={
          <Button asChild size="sm">
            <Link href="/admin/services/new">
              <Plus /> New service
            </Link>
          </Button>
        }
      />

      <div className="space-y-5 px-5 py-6 sm:px-8">
        {notice && <FormAlert tone="success">{notice}</FormAlert>}

        {rows.length === 0 ? (
          <EmptyState
            icon={Scissors}
            title="No services yet"
            body="Add what the studio offers — clients pick from this list when they book."
            action={
              <Button asChild size="sm">
                <Link href="/admin/services/new">
                  <Plus /> New service
                </Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-8">
            {ORDER.map((category) => {
              const inCategory = rows.filter(
                (row) => row.service.category === category,
              );
              if (inCategory.length === 0) return null;

              return (
                <section key={category}>
                  <h2 className="text-overline mb-3 text-ink-muted">
                    {CATEGORY_LABELS[category]}
                  </h2>

                  <ul className="overflow-hidden rounded-lg border border-line bg-surface">
                    {inCategory.map(({ service, bookings, revenueCents }) => (
                      <li
                        key={service.id}
                        className="flex flex-wrap items-center gap-4 border-b border-line px-4 py-3.5 last:border-0"
                      >
                        <div className="min-w-48 flex-1">
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/admin/services/${service.id}`}
                              className="font-medium text-ink transition-colors hover:text-accent"
                            >
                              {service.name}
                            </Link>
                            {!service.isActive && (
                              <Badge tone="neutral">Hidden</Badge>
                            )}
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-xs text-ink-muted">
                            {service.description}
                          </p>
                        </div>

                        <dl className="flex items-center gap-6 text-sm">
                          <Stat label="Length">
                            {formatDuration(service.durationMinutes)}
                            {service.bufferAfterMinutes > 0 && (
                              <span className="text-ink-muted">
                                {" "}
                                +{service.bufferAfterMinutes}
                              </span>
                            )}
                          </Stat>
                          <Stat label="Price">
                            {formatPrice(service.priceCents)}
                          </Stat>
                          <Stat label="Booked">{bookings.toLocaleString()}</Stat>
                          <Stat label="Revenue">
                            {formatMoneyCompact(revenueCents)}
                          </Stat>
                        </dl>

                        <div className="flex items-center gap-2">
                          <ServiceToggle
                            id={service.id}
                            name={service.name}
                            isActive={service.isActive}
                          />
                          <Button asChild variant="ghost" size="icon">
                            <Link
                              href={`/admin/services/${service.id}`}
                              aria-label={`Edit ${service.name}`}
                            >
                              <Pencil />
                            </Link>
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

function Stat({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="hidden text-right sm:block">
      <dt className="text-[0.625rem] uppercase tracking-wide text-ink-muted">
        {label}
      </dt>
      <dd className="tnum text-ink">{children}</dd>
    </div>
  );
}
