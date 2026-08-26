import Link from "next/link";

import { Logo } from "@/components/site/logo";
import { formatWallTime } from "@/lib/time";
import type { BusinessHour, BusinessSettings } from "@/db/schema";

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export function SiteFooter({
  settings,
  hours,
}: {
  settings: BusinessSettings;
  hours: BusinessHour[];
}) {
  const ordered = [...hours].sort(
    (a, b) => ((a.dayOfWeek + 6) % 7) - ((b.dayOfWeek + 6) % 7),
  );

  return (
    <footer className="mt-24 border-t border-line bg-canvas-sunk">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-muted">
            A small, considered hair studio. Six chairs, no rush, and a serious
            colour bench.
          </p>
        </div>

        <div>
          <h3 className="text-overline mb-4 text-ink-muted">Opening hours</h3>
          <dl className="space-y-1.5 text-sm">
            {ordered.map((day) => (
              <div key={day.dayOfWeek} className="flex justify-between gap-4">
                <dt className="text-ink-soft">{DAY_NAMES[day.dayOfWeek]}</dt>
                <dd className="tnum text-ink-muted">
                  {day.isClosed || !day.openTime || !day.closeTime
                    ? "Closed"
                    : `${formatWallTime(day.openTime)} – ${formatWallTime(day.closeTime)}`}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div>
          <h3 className="text-overline mb-4 text-ink-muted">Visit</h3>
          <address className="space-y-1.5 text-sm not-italic text-ink-soft">
            {settings.addressLine1 && <p>{settings.addressLine1}</p>}
            {settings.addressLine2 && <p>{settings.addressLine2}</p>}
          </address>
          <div className="mt-4 space-y-1.5 text-sm">
            {settings.phone && (
              <p>
                <a
                  href={`tel:${settings.phone.replace(/\s/g, "")}`}
                  className="text-ink-soft transition-colors hover:text-accent"
                >
                  {settings.phone}
                </a>
              </p>
            )}
            {settings.email && (
              <p>
                <a
                  href={`mailto:${settings.email}`}
                  className="text-ink-soft transition-colors hover:text-accent"
                >
                  {settings.email}
                </a>
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-5 py-5 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>© {new Date().getFullYear()} Lumen Studio. A portfolio project.</p>
          <div className="flex items-center gap-5">
            <Link href="/styleguide" className="transition-colors hover:text-ink">
              Design system
            </Link>
            <Link href="/admin" className="transition-colors hover:text-ink">
              Studio login
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
