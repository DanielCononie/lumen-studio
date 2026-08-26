import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, count, eq, gt } from "drizzle-orm";
import { ArrowLeft, ExternalLink } from "lucide-react";

import { db, appointments, services } from "@/db";
import { DeleteService } from "@/components/admin/delete-service";
import { PageHeader } from "@/components/admin/page-header";
import { ServiceForm } from "@/components/admin/service-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoneyCompact } from "@/lib/format";

export const metadata: Metadata = {
  title: "Edit service",
  robots: { index: false, follow: false },
};

export default async function EditServicePage(
  props: PageProps<"/admin/services/[id]">,
) {
  const { id } = await props.params;

  const [service] = await db
    .select()
    .from(services)
    .where(eq(services.id, id))
    .limit(1);

  if (!service) notFound();

  const [[totals], [upcoming]] = await Promise.all([
    db
      .select({
        bookings: count(),
      })
      .from(appointments)
      .where(eq(appointments.serviceId, id)),
    db
      .select({ bookings: count() })
      .from(appointments)
      .where(
        and(
          eq(appointments.serviceId, id),
          eq(appointments.status, "confirmed"),
          gt(appointments.startAt, new Date()),
        ),
      ),
  ]);

  return (
    <>
      <PageHeader
        title={service.name}
        description="Changes apply to new bookings. Existing appointments keep the price and length they were booked at."
        action={
          <Button asChild variant="ghost" size="sm">
            <Link href="/admin/services">
              <ArrowLeft /> All services
            </Link>
          </Button>
        }
      />

      <div className="grid gap-6 px-5 py-6 sm:px-8 lg:grid-cols-[minmax(0,42rem)_18rem]">
        <Card>
          <CardContent className="p-6">
            <ServiceForm service={service} />
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>History</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <Row label="Total bookings">
                {totals.bookings.toLocaleString()}
              </Row>
              <Row label="Upcoming">{upcoming.bookings.toLocaleString()}</Row>
              <Row label="Current price">
                {formatMoneyCompact(service.priceCents)}
              </Row>
            </CardContent>
          </Card>

          {service.isActive && (
            <a
              href={`/book/${service.slug}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 px-1 text-xs text-ink-muted transition-colors hover:text-accent"
            >
              <ExternalLink className="size-3" />
              View the client booking page
            </a>
          )}

          <DeleteService
            id={service.id}
            name={service.name}
            bookings={totals.bookings}
          />
        </div>
      </div>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="text-ink-muted">{label}</span>
      <span className="tnum text-ink">{children}</span>
    </div>
  );
}
