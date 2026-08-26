import { Badge, Dot } from "@/components/ui/badge";
import type { AppointmentStatus } from "@/db/schema";

const TONES = {
  confirmed: { tone: "confirmed", label: "Confirmed" },
  completed: { tone: "completed", label: "Completed" },
  cancelled: { tone: "cancelled", label: "Cancelled" },
  no_show: { tone: "pending", label: "No-show" },
} as const;

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const { tone, label } = TONES[status];
  return (
    <Badge tone={tone}>
      <Dot />
      {label}
    </Badge>
  );
}

export const STATUS_LABELS = Object.fromEntries(
  Object.entries(TONES).map(([key, value]) => [key, value.label]),
) as Record<AppointmentStatus, string>;
