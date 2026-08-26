import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Logo } from "@/components/site/logo";

const LINKS = [
  { href: "/services", label: "Services" },
  { href: "/#studio", label: "The studio" },
  { href: "/#visit", label: "Visit" },
  { href: "/manage", label: "My booking" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-6 px-5 sm:px-8">
        <Link href="/" className="rounded-sm" aria-label="Lumen Studio, home">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-[0.8125rem] font-medium text-ink-soft transition-colors hover:text-ink"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="md:hidden">
            <Link href="/manage">My booking</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/book">Book now</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
