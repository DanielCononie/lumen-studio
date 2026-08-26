import type { Metadata } from "next";
import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { ArrowRight } from "lucide-react";

import { db, services } from "@/db";
import { Button } from "@/components/ui/button";
import { formatDuration, formatPrice } from "@/lib/format";
import type { ServiceCategory } from "@/db/schema";

export const metadata: Metadata = {
  title: "Services & prices",
  description:
    "Cutting, colour, treatments and styling at Lumen Studio — durations and prices in full.",
};

const CATEGORIES: { key: ServiceCategory; title: string; blurb: string }[] = [
  {
    key: "cut",
    title: "Cutting",
    blurb: "Cut dry, so we can see how your hair actually falls.",
  },
  {
    key: "colour",
    title: "Colour",
    blurb: "Consulted in natural light. Patch test required for first-time colour.",
  },
  {
    key: "treatment",
    title: "Treatments",
    blurb: "Add to a cut or colour, or book on their own.",
  },
  { key: "styling", title: "Styling", blurb: "In and out inside the hour." },
];

/**
 * Rendered per request.
 *
 * Every page that reads studio data renders fresh: services, prices and hours
 * are all editable from the dashboard, and a cached copy of them is a page
 * that sells a service the studio has already withdrawn. The queries are
 * indexed and sub-millisecond, so there is nothing to buy back by caching.
 */
export const dynamic = "force-dynamic";

export default async function ServicesPage() {
  const menu = await db
    .select()
    .from(services)
    .where(eq(services.isActive, true))
    .orderBy(asc(services.sortOrder), asc(services.name));

  return (
    <main id="main" className="mx-auto w-full max-w-4xl px-5 py-16 sm:px-8 lg:py-24">
      <header className="max-w-2xl">
        <p className="text-overline mb-3 text-accent">Menu</p>
        <h1 className="text-display text-ink">Services &amp; prices</h1>
        <p className="mt-5 text-[1.0625rem] leading-relaxed text-ink-soft">
          Prices are for the service itself — we&rsquo;ll always tell you before
          adding anything. If you&rsquo;re between two options, book the shorter
          one and we&rsquo;ll sort it out in the chair.
        </p>
      </header>

      <div className="mt-16 space-y-16">
        {CATEGORIES.map((category) => {
          const items = menu.filter((s) => s.category === category.key);
          if (items.length === 0) return null;

          return (
            <section key={category.key}>
              <div className="mb-2 flex items-baseline gap-4">
                <h2 className="font-display text-[1.5rem] text-ink">
                  {category.title}
                </h2>
                <span aria-hidden className="rule h-px flex-1" />
              </div>
              <p className="mb-7 text-sm text-ink-muted">{category.blurb}</p>

              <ul className="divide-y divide-line border-y border-line">
                {items.map((service) => (
                  <li key={service.id}>
                    <Link
                      href={`/book/${service.slug}`}
                      className="group flex items-baseline gap-5 py-5 transition-colors hover:bg-surface-hover sm:gap-8"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-[1.125rem] text-ink">
                          {service.name}
                        </p>
                        <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-ink-soft">
                          {service.description}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="tnum font-display text-[1.25rem] font-semibold text-ink">
                          {formatPrice(service.priceCents)}
                        </p>
                        <p className="tnum mt-1 text-xs text-ink-muted">
                          {formatDuration(service.durationMinutes)}
                        </p>
                      </div>

                      <span
                        aria-hidden
                        className="hidden shrink-0 self-center text-ink-muted transition-all group-hover:translate-x-0.5 group-hover:text-accent sm:block"
                      >
                        <ArrowRight className="size-4" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <div className="mt-16 rounded-xl border border-line bg-canvas-sunk px-7 py-8 text-center sm:px-10">
        <h2 className="font-display text-[1.375rem] text-ink">
          Not sure what to book?
        </h2>
        <p className="mx-auto mt-2.5 max-w-md text-[0.9375rem] leading-relaxed text-ink-soft">
          Book the closest match and mention it in the notes — or call and
          we&rsquo;ll talk it through. Nothing is charged until you&rsquo;re in
          the chair.
        </p>
        <Button asChild size="lg" className="mt-6">
          <Link href="/book">
            Start booking <ArrowRight />
          </Link>
        </Button>
      </div>
    </main>
  );
}
