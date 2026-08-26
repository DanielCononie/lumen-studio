import type { AppointmentStatus } from "@/db/schema";

/**
 * What a customer is allowed to do to their own booking, and why not.
 *
 * Kept pure and separate from the actions so the same rule drives three
 * things that must never disagree: whether the buttons render, whether the
 * cancel/reschedule pages let you proceed, and whether the server action
 * accepts the request. A rule enforced in only two of those three places is
 * the classic way a "disabled" button turns out to be bypassable.
 */

export type ManageBlock =
  /** Already cancelled — nothing left to do. */
  | "cancelled"
  /** Already happened and was honoured. */
  | "completed"
  /** Already happened and was missed. */
  | "no_show"
  /** Start time has passed but it was never closed off. */
  | "past"
  /** Too close to the appointment for self-service. */
  | "inside_cutoff";

export interface Manageability {
  canCancel: boolean;
  canReschedule: boolean;
  /** Why not, when either is false. `null` when both are allowed. */
  block: ManageBlock | null;
  /** The moment self-service closes. */
  cutoffAt: Date;
  /** Negative once the appointment has started. */
  hoursUntilStart: number;
}

export function getManageability({
  status,
  startAt,
  cancellationCutoffHours,
  now,
}: {
  status: AppointmentStatus;
  startAt: Date;
  cancellationCutoffHours: number;
  now: Date;
}): Manageability {
  const cutoffAt = new Date(
    startAt.getTime() - cancellationCutoffHours * 60 * 60 * 1000,
  );
  const hoursUntilStart = (startAt.getTime() - now.getTime()) / (60 * 60 * 1000);

  const blocked = (block: ManageBlock): Manageability => ({
    canCancel: false,
    canReschedule: false,
    block,
    cutoffAt,
    hoursUntilStart,
  });

  if (status === "cancelled") return blocked("cancelled");
  if (status === "completed") return blocked("completed");
  if (status === "no_show") return blocked("no_show");

  if (startAt.getTime() <= now.getTime()) return blocked("past");
  if (now.getTime() >= cutoffAt.getTime()) return blocked("inside_cutoff");

  return {
    canCancel: true,
    canReschedule: true,
    block: null,
    cutoffAt,
    hoursUntilStart,
  };
}

/**
 * Customer-facing copy for each block.
 *
 * Deliberately never a dead end: every message says what to do instead. A
 * customer who can't self-serve should reach for the phone, not give up.
 */
export function manageBlockCopy(
  block: ManageBlock,
  { cancellationCutoffHours, phone }: { cancellationCutoffHours: number; phone: string | null },
): { heading: string; body: string } {
  const call = phone ? ` Give us a call on ${phone} and we'll sort it.` : "";

  switch (block) {
    case "cancelled":
      return {
        heading: "This booking is already cancelled",
        body: "Nothing is being held for you. You're welcome to book again whenever suits.",
      };
    case "completed":
      return {
        heading: "This appointment has already happened",
        body: "We hope it went well. Book your next one whenever you're ready.",
      };
    case "no_show":
      return {
        heading: "This appointment was missed",
        body: `It's marked as a no-show, so there's nothing left to change.${call}`,
      };
    case "past":
      return {
        heading: "This appointment has already started",
        body: `It's too late to change it online.${call}`,
      };
    case "inside_cutoff":
      return {
        heading: `Changes close ${cancellationCutoffHours} hours before`,
        body: `We're inside that window now, so it can't be changed online.${call}`,
      };
  }
}
