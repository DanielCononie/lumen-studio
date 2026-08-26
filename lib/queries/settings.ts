import { cache } from "react";

import { db, businessSettings } from "@/db";
import type { BusinessSettings } from "@/db/schema";

/**
 * The business settings singleton.
 *
 * Wrapped in React's `cache` so that a page rendering half a dozen server
 * components reads it once per request rather than once per component.
 */
export const getBusinessSettings = cache(async (): Promise<BusinessSettings> => {
  const [settings] = await db.select().from(businessSettings).limit(1);

  if (!settings) {
    throw new Error(
      "No business settings row found. Run `npm run db:seed` to initialise the studio.",
    );
  }
  return settings;
});

/** The studio's timezone — the argument almost every `lib/time` call needs. */
export async function getBusinessTimezone(): Promise<string> {
  return (await getBusinessSettings()).timezone;
}
