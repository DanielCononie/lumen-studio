import Link from "next/link";
import { Phone } from "lucide-react";

import { Logo } from "@/components/site/logo";
import { getBusinessSettings } from "@/lib/queries/settings";

/**
 * A deliberately stripped-back shell for the booking flow.
 *
 * No navigation, no footer: once someone has started booking, every link out
 * of the flow is a way to lose them. The only escape hatches are the logo and
 * a phone number, which is what a real studio would want.
 */
export default async function BookingLayout({ children }: LayoutProps<"/">) {
  const settings = await getBusinessSettings();

  return (
    <>
      <header className="border-b border-line bg-canvas">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-6 px-5 sm:px-8">
          <Link href="/" className="rounded-sm" aria-label="Lumen Studio, home">
            <Logo />
          </Link>
          {settings.phone && (
            <a
              href={`tel:${settings.phone.replace(/\s/g, "")}`}
              className="inline-flex items-center gap-2 text-[0.8125rem] text-ink-muted transition-colors hover:text-ink"
            >
              <Phone className="size-3.5" />
              <span className="hidden sm:inline">Prefer to call?</span>
              <span className="tnum font-medium text-ink-soft">{settings.phone}</span>
            </a>
          )}
        </div>
      </header>
      <div className="flex-1">{children}</div>
    </>
  );
}
