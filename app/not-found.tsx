import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Logo } from "@/components/site/logo";

export default function NotFound() {
  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center px-5 py-24 text-center">
      <Logo className="mb-10" />
      <p className="text-overline mb-4 text-accent">404</p>
      <h1 className="text-title max-w-md text-ink">
        We couldn&rsquo;t find that page
      </h1>
      <p className="mt-3 max-w-sm text-[0.9375rem] leading-relaxed text-ink-soft">
        The link may be out of date, or the booking reference may have been
        mistyped. Everything below still works.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link href="/book">Book an appointment</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/">Back to the studio</Link>
        </Button>
      </div>
    </main>
  );
}
