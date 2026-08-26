"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarCog,
  CalendarDays,
  ChartNoAxesColumn,
  Clock,
  Scissors,
  Settings,
  Users,
} from "lucide-react";

import { cn } from "@/lib/utils";

interface NavLink {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Match this path exactly — otherwise "/admin" highlights on every page. */
  exact?: boolean;
}

const LINKS: NavLink[] = [
  { href: "/admin", label: "Overview", icon: ChartNoAxesColumn, exact: true },
  { href: "/admin/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/admin/appointments", label: "Appointments", icon: Clock },
  { href: "/admin/customers", label: "Clients", icon: Users },
  { href: "/admin/services", label: "Services", icon: Scissors },
  { href: "/admin/availability", label: "Availability", icon: CalendarCog },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminNav({ orientation = "vertical" }: { orientation?: "vertical" | "horizontal" }) {
  const pathname = usePathname();

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  if (orientation === "horizontal") {
    return (
      <nav
        aria-label="Studio sections"
        className="flex gap-1 overflow-x-auto px-3 py-2"
      >
        {LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive(link.href, link.exact) ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-[0.8125rem] font-medium transition-colors",
              isActive(link.href, link.exact)
                ? "bg-accent-soft text-accent-press"
                : "text-ink-muted hover:bg-sand hover:text-ink",
            )}
          >
            <link.icon className="size-4" />
            {link.label}
          </Link>
        ))}
      </nav>
    );
  }

  return (
    <nav aria-label="Studio sections" className="space-y-0.5">
      {LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          aria-current={isActive(link.href, link.exact) ? "page" : undefined}
          className={cn(
            "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
            isActive(link.href, link.exact)
              ? "bg-accent-soft text-accent-press"
              : "text-ink-soft hover:bg-sand hover:text-ink",
          )}
        >
          <link.icon
            className={cn(
              "size-4 shrink-0",
              isActive(link.href, link.exact) ? "text-accent" : "text-ink-muted",
            )}
          />
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
