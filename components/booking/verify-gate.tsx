import Link from "next/link";
import { Lock, Phone } from "lucide-react";

import { LookupForm } from "@/components/booking/lookup-form";
import { formatReference } from "@/lib/format";

/**
 * Shown when someone reaches a booking without a valid manage token.
 *
 * Deliberately not a 404. The reference may well be theirs — they've just
 * arrived from a stale link, or a link that lost its query string. Asking for
 * the surname is a low-friction way to let the right person through while
 * telling a stranger nothing: the page looks identical whether or not the
 * reference exists.
 */
export function VerifyGate({
  reference,
  phone,
}: {
  reference: string;
  phone: string | null;
}) {
  return (
    <main className="mx-auto w-full max-w-md px-5 py-14 sm:px-8 lg:py-24">
      <div className="text-center">
        <span
          aria-hidden
          className="mx-auto mb-6 flex size-12 items-center justify-center rounded-full bg-sand"
        >
          <Lock className="size-5 text-ink-muted" />
        </span>
        <h1 className="text-title text-ink">Confirm it&rsquo;s you</h1>
        <p className="mx-auto mt-3 max-w-sm text-[0.9375rem] leading-relaxed text-ink-soft">
          For booking{" "}
          <span className="tnum font-medium text-ink">
            {formatReference(reference)}
          </span>
          , enter the surname it was made under.
        </p>
      </div>

      <div className="mt-10 rounded-lg border border-line bg-surface p-6 shadow-xs sm:p-7">
        <LookupForm defaultReference={reference} lockReference />
      </div>

      <div className="mt-8 space-y-3 text-center text-sm text-ink-muted">
        {phone && (
          <p className="flex items-center justify-center gap-2">
            <Phone className="size-3.5" />
            <a
              href={`tel:${phone.replace(/\s/g, "")}`}
              className="tnum transition-colors hover:text-ink"
            >
              {phone}
            </a>
          </p>
        )}
        <p>
          <Link href="/manage" className="transition-colors hover:text-ink">
            Look up a different booking
          </Link>
        </p>
      </div>
    </main>
  );
}
