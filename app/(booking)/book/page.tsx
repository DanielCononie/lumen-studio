import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";

import { db, services } from "@/db";
import { ServiceCard } from "@/components/booking/service-card";
import { StepIndicator } from "@/components/booking/step-indicator";
import type { ServiceCategory } from "@/db/schema";

export const metadata: Metadata = {
  title: "Book an appointment",
  description: "Choose a service to get started.",
};

/** Presentation order and copy for the category headings. */
const CATEGORIES: { key: ServiceCategory; title: string; blurb: string }[] = [
  {
    key: "cut",
    title: "Cutting",
    blurb: "Shape, weight and movement — dry-cut and finished in the chair.",
  },
  {
    key: "colour",
    title: "Colour",
    blurb: "From a single-process root to a full head of hand-painted lights.",
  },
  {
    key: "treatment",
    title: "Treatments",
    blurb: "Bond repair, scalp work and gloss. Often added to a cut or colour.",
  },
  {
    key: "styling",
    title: "Styling",
    blurb: "Blow-dries and occasion styling, in and out the same hour.",
  },
];

/** The three that carry the studio — surfaced with a badge. */
const POPULAR = new Set([
  "signature-cut-finish",
  "full-head-balayage",
  "gloss-tone",
]);

/**
 * Rendered per request.
 *
 * Every page that reads studio data renders fresh: services, prices and hours
 * are all editable from the dashboard, and a cached copy of them is a page
 * that sells a service the studio has already withdrawn. The queries are
 * indexed and sub-millisecond, so there is nothing to buy back by caching.
 */
export const dynamic = "force-dynamic";

export default async function ChooseServicePage() {
  const bookable = await db
    .select()
    .from(services)
    .where(eq(services.isActive, true))
    .orderBy(asc(services.sortOrder), asc(services.name));

  return (
    <main id="main" className="mx-auto w-full max-w-5xl px-5 py-10 sm:px-8 lg:py-14">
      <StepIndicator current={1} />

      <header className="mt-9 max-w-2xl">
        <h1 className="text-title text-ink">What are you booking?</h1>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-soft">
          Pick the service you&rsquo;d like. If you&rsquo;re not sure, choose
          the closest match — we&rsquo;ll confirm the details with you in the
          chair, and you can always call.
        </p>
      </header>

      <div className="mt-12 space-y-14">
        {CATEGORIES.map((category) => {
          const inCategory = bookable.filter((s) => s.category === category.key);
          if (inCategory.length === 0) return null;

          return (
            <section key={category.key}>
              <div className="mb-5 flex items-baseline gap-4">
                <h2 className="font-display text-[1.375rem] text-ink">
                  {category.title}
                </h2>
                <span aria-hidden className="rule h-px flex-1" />
              </div>
              <p className="mb-6 max-w-xl text-sm text-ink-muted">
                {category.blurb}
              </p>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {inCategory.map((service) => (
                  <ServiceCard
                    key={service.id}
                    service={service}
                    href={`/book/${service.slug}`}
                    popular={POPULAR.has(service.slug)}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}
