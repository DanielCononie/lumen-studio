import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { formatDuration, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Service } from "@/db/schema";

export function ServiceCard({
  service,
  href,
  popular = false,
  availabilityNote,
}: {
  service: Service;
  href: string;
  popular?: boolean;
  availabilityNote?: string | null;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group relative flex flex-col rounded-lg border border-line bg-surface p-5 text-left shadow-xs",
        "transition-[border-color,box-shadow,transform] duration-200 ease-(--ease-out-soft)",
        "hover:-translate-y-0.5 hover:border-line-strong hover:shadow-md",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display text-[1.0625rem] leading-snug text-ink">
          {service.name}
        </h3>
        {popular && <Badge tone="accent">Popular</Badge>}
      </div>

      <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-soft">
        {service.description}
      </p>

      <div className="mt-5 flex items-end justify-between gap-4 border-t border-line pt-4">
        <div>
          <p className="tnum font-display text-[1.375rem] font-semibold leading-none text-ink">
            {formatPrice(service.priceCents)}
          </p>
          <p className="tnum mt-1.5 flex items-center gap-1.5 text-xs text-ink-muted">
            <Clock className="size-3" />
            {formatDuration(service.durationMinutes)}
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-accent">
          {availabilityNote ?? "Choose"}
          <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}
