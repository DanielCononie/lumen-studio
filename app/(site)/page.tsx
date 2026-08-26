import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { ArrowRight, Clock, Sparkles } from "lucide-react";

import { db, businessHours, services } from "@/db";
import { Button } from "@/components/ui/button";
import { formatDuration, formatPrice } from "@/lib/format";
import { getBusinessSettings } from "@/lib/queries/settings";
import { formatWallTime } from "@/lib/time";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const FEATURED = ["signature-cut-finish", "full-head-balayage", "gloss-tone"];

/**
 * Rendered per request.
 *
 * Every page that reads studio data renders fresh: services, prices and hours
 * are all editable from the dashboard, and a cached copy of them is a page
 * that sells a service the studio has already withdrawn. The queries are
 * indexed and sub-millisecond, so there is nothing to buy back by caching.
 */
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, allServices, hours] = await Promise.all([
    getBusinessSettings(),
    db
      .select()
      .from(services)
      .where(eq(services.isActive, true))
      .orderBy(asc(services.sortOrder)),
    db.select().from(businessHours),
  ]);

  const featured = FEATURED.map((slug) =>
    allServices.find((s) => s.slug === slug),
  ).filter((s): s is NonNullable<typeof s> => Boolean(s));

  const priceFloor = Math.min(...allServices.map((s) => s.priceCents));

  return (
    <main id="main">
      {/* ------------------------------------------------------------ hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              "radial-gradient(120% 80% at 78% -10%, var(--color-accent-soft) 0%, transparent 55%), radial-gradient(90% 60% at 8% 0%, var(--color-sand) 0%, transparent 50%)",
          }}
        />

        <div className="mx-auto w-full max-w-6xl px-5 pb-20 pt-16 sm:px-8 lg:pb-28 lg:pt-24">
          <div className="grid items-center gap-14 lg:grid-cols-[1.15fr_1fr]">
            <div>
              <p className="text-overline mb-6 text-accent">
                Hudson Square · Est. 2016
              </p>

              <h1 className="text-display max-w-[15ch] text-ink">
                Hair that behaves the way you do.
              </h1>

              <p className="mt-7 max-w-lg text-[1.0625rem] leading-relaxed text-ink-soft">
                Six chairs, a serious colour bench, and no one rushing you out
                the door. We cut dry, so what you see in the chair is what you
                get on a Tuesday morning.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Button asChild size="lg">
                  <Link href="/book">
                    Book an appointment <ArrowRight />
                  </Link>
                </Button>
                <Button asChild variant="secondary" size="lg">
                  <Link href="/services">See the menu</Link>
                </Button>
              </div>

              <p className="mt-5 text-[0.8125rem] text-ink-muted">
                Online booking takes about a minute. From{" "}
                <span className="tnum">{formatPrice(priceFloor)}</span>.
              </p>
            </div>

            {/* An editorial hours card rather than stock photography. */}
            <div className="relative">
              <div className="rounded-xl border border-line bg-surface/80 p-7 shadow-lg backdrop-blur-sm sm:p-8">
                <p className="text-overline mb-5 text-ink-muted">This week</p>
                <dl className="space-y-3">
                  {[...hours]
                    .sort((a, b) => ((a.dayOfWeek + 6) % 7) - ((b.dayOfWeek + 6) % 7))
                    .map((day) => {
                      const closed = day.isClosed || !day.openTime || !day.closeTime;
                      return (
                        <div
                          key={day.dayOfWeek}
                          className="flex items-baseline justify-between gap-6 border-b border-line pb-3 last:border-0 last:pb-0"
                        >
                          <dt className="font-display text-[1.0625rem] text-ink">
                            {DAY_NAMES[day.dayOfWeek]}
                          </dt>
                          <dd
                            className={
                              closed
                                ? "text-sm text-ink-muted/70"
                                : "tnum text-sm text-ink-soft"
                            }
                          >
                            {closed
                              ? "Closed"
                              : `${formatWallTime(day.openTime!)} – ${formatWallTime(day.closeTime!)}`}
                          </dd>
                        </div>
                      );
                    })}
                </dl>

                <div className="mt-6 flex items-start gap-2.5 rounded-md bg-accent-soft px-3.5 py-3">
                  <Sparkles className="mt-0.5 size-3.5 shrink-0 text-accent" />
                  <p className="text-xs leading-relaxed text-accent-press">
                    Late nights Thursday and Friday — last colour appointment
                    at 6pm.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------- services */}
      <section className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl">
            <p className="text-overline mb-3 text-accent">What we do</p>
            <h2 className="text-title text-ink">
              A short menu, done properly
            </h2>
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-soft">
              Thirteen services rather than fifty. Every one of them is
              something the whole team does every week.
            </p>
          </div>
          <Link
            href="/services"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-accent transition-opacity hover:opacity-75"
          >
            Full menu and prices <ArrowRight className="size-4" />
          </Link>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {featured.map((service) => (
            <Link
              key={service.id}
              href={`/book/${service.slug}`}
              className="group flex flex-col rounded-lg border border-line bg-surface p-6 shadow-xs transition-[border-color,box-shadow,transform] duration-200 ease-(--ease-out-soft) hover:-translate-y-0.5 hover:border-line-strong hover:shadow-md"
            >
              <h3 className="font-display text-[1.25rem] leading-snug text-ink">
                {service.name}
              </h3>
              <p className="mt-2.5 flex-1 text-sm leading-relaxed text-ink-soft">
                {service.description}
              </p>
              <div className="mt-6 flex items-end justify-between border-t border-line pt-4">
                <div>
                  <p className="tnum font-display text-[1.5rem] font-semibold leading-none text-ink">
                    {formatPrice(service.priceCents)}
                  </p>
                  <p className="tnum mt-1.5 flex items-center gap-1.5 text-xs text-ink-muted">
                    <Clock className="size-3" />
                    {formatDuration(service.durationMinutes)}
                  </p>
                </div>
                <span className="inline-flex size-8 items-center justify-center rounded-full border border-line-strong text-ink-soft transition-colors group-hover:border-accent group-hover:bg-accent group-hover:text-ink-inverse">
                  <ArrowRight className="size-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------- studio */}
      <section id="studio" className="border-y border-line bg-canvas-sunk">
        <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:gap-20">
          <div>
            <p className="text-overline mb-3 text-accent">The studio</p>
            <h2 className="text-title max-w-[18ch] text-ink">
              We&rsquo;d rather do six heads well than twelve in a hurry.
            </h2>
          </div>

          <div className="space-y-5 text-[0.9375rem] leading-relaxed text-ink-soft">
            <p>
              Lumen opened in 2016 above a coffee roaster on Vandam Street, with
              two chairs and a second-hand colour trolley. We have four more
              chairs now and a proper back bar, but the way we work hasn&rsquo;t
              changed.
            </p>
            <p>
              Every appointment starts with a consultation in natural light,
              because colour that looks right under a bulb rarely does outside.
              We cut dry so we can see how your hair actually falls, and we book
              enough time that nobody is watching the clock.
            </p>
            <blockquote className="border-l-2 border-accent pl-5 font-display text-[1.125rem] leading-relaxed text-ink">
              &ldquo;The best compliment we get is when someone&rsquo;s
              hairdresser in another city asks who did it.&rdquo;
              <footer className="mt-2.5 text-[0.8125rem] font-sans not-italic text-ink-muted">
                Mara Ellison, founder
              </footer>
            </blockquote>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------- visit */}
      <section id="visit" className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
          <div>
            <p className="text-overline mb-3 text-accent">Visit</p>
            <h2 className="text-title text-ink">Find us</h2>
            <address className="mt-6 space-y-1 text-[0.9375rem] not-italic leading-relaxed text-ink-soft">
              <p>{settings.addressLine1}</p>
              <p>{settings.addressLine2}</p>
            </address>
            <div className="mt-5 space-y-1.5 text-[0.9375rem]">
              <p>
                <a
                  href={`tel:${settings.phone?.replace(/\s/g, "")}`}
                  className="text-accent underline decoration-accent-line underline-offset-4 transition-colors hover:decoration-accent"
                >
                  {settings.phone}
                </a>
              </p>
              <p>
                <a
                  href={`mailto:${settings.email}`}
                  className="text-ink-soft transition-colors hover:text-accent"
                >
                  {settings.email}
                </a>
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface p-7 shadow-sm sm:p-9">
            <h3 className="font-display text-[1.375rem] text-ink">
              Ready when you are
            </h3>
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-soft">
              Pick a service, choose a time that works, and you&rsquo;re done.
              No account, no deposit — just a reference number and a link to
              change things if life gets in the way.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/book">
                  Book now <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="ghost" size="lg">
                <Link href="/manage">Manage a booking</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
