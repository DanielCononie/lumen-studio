export {
  findNextAvailableDate,
  getDayAvailability,
  getRangeAvailability,
  mergeBusy,
  resolveBusinessDay,
  validateSlot,
  type ResolvedDay,
  type RangeRequest,
  type SlotRejection,
} from "./engine";

export {
  getAvailabilityForDate,
  getAvailabilityForRange,
  getNextAvailableDate,
  getSlotCountsByService,
  loadAvailabilityContext,
  toServiceRules,
  type AvailabilityContext,
} from "./query";

export type {
  AvailabilityRequest,
  BookingRules,
  BusyInterval,
  DateException,
  DayAvailability,
  DayStatus,
  ServiceRules,
  Slot,
  WeeklyHours,
} from "./types";
