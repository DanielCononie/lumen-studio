import type { Metadata } from "next";
import Link from "next/link";
import { Phone, Ticket } from "lucide-react";

import { LookupForm } from "@/components/booking/lookup-form";
import { getBusinessSettings } from "@/lib/queries/settings";

export const metadata: Metadata = {
  title: "Find your booking",
  description: "Look up an existing appointment to change or cancel it.",
  robots: { index: false, follow: false },
};

export default async function ManagePage() {
  const settings = await getBusinessSettings();

  return (
    <main id="main" className="mx-auto w-full max-w-md px-5 py-14 sm:px-8 lg:py-24">
      <div className="text-center">
        <span
          aria-hidden
          className="mx-auto mb-6 flex size-12 items-center justify-center rounded-full bg-accent-soft"
        >
          <Ticket className="size-5 text-accent" />
        </span>
        <h1 className="text-title text-ink">Find your booking</h1>
        <p className="mx-auto mt-3 max-w-sm text-[0.9375rem] leading-relaxed text-ink-soft">
          Enter the reference from your confirmation along with the surname it
          was booked under, and we&rsquo;ll bring it up.
        </p>
      </div>

      <div className="mt-10 rounded-lg border border-line bg-surface p-6 shadow-xs sm:p-7">
        <LookupForm />
      </div>

      <div className="mt-8 space-y-3 text-center text-sm text-ink-muted">
        {settings.phone && (
          <p className="flex items-center justify-center gap-2">
            <Phone className="size-3.5" />
            Lost the reference? Call us on{" "}
            <a
              href={`tel:${settings.phone.replace(/\s/g, "")}`}
              className="tnum font-medium text-ink-soft transition-colors hover:text-accent"
            >
              {settings.phone}
            </a>
          </p>
        )}
        <p>
          <Link href="/book" className="transition-colors hover:text-ink">
            Or book a new appointment
          </Link>
        </p>
      </div>
    </main>
  );
}
