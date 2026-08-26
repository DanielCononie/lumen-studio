import type { ServiceCategory } from "./schema";

/** A deterministic PRNG (mulberry32) so every seed run produces the same
 *  studio — screenshots stay reproducible and diffs stay meaningful. */
export function createRng(seed: number) {
  let a = seed >>> 0;

  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    /** Integer in [min, max] inclusive. */
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    float: (min: number, max: number) => min + next() * (max - min),
    bool: (probability: number) => next() < probability,
    pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)],
    /** Pick by relative weight. */
    weighted: <T>(items: readonly { value: T; weight: number }[]): T => {
      const total = items.reduce((sum, i) => sum + i.weight, 0);
      let roll = next() * total;
      for (const item of items) {
        roll -= item.weight;
        if (roll <= 0) return item.value;
      }
      return items[items.length - 1].value;
    },
    shuffle: <T>(items: T[]): T[] => {
      const out = [...items];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}

export type Rng = ReturnType<typeof createRng>;

/* ------------------------------------------------------------- services -- */

export type SeedService = {
  name: string;
  slug: string;
  description: string;
  category: ServiceCategory;
  durationMinutes: number;
  bufferAfterMinutes: number;
  priceCents: number;
  isActive: boolean;
  sortOrder: number;
  /** Relative booking frequency. Cuts carry a salon; balayage is rarer. */
  popularity: number;
};

export const SERVICES: SeedService[] = [
  {
    name: "Signature Cut & Finish",
    slug: "signature-cut-finish",
    description:
      "A precision cut shaped to how your hair actually moves, finished with a light blow-dry. Our most-booked service, and the best place to start if you're new to the studio.",
    category: "cut",
    durationMinutes: 60,
    bufferAfterMinutes: 10,
    priceCents: 9500,
    isActive: true,
    sortOrder: 1,
    popularity: 26,
  },
  {
    name: "Precision Dry Cut",
    slug: "precision-dry-cut",
    description:
      "Cut dry, so we shape what you'll actually see in the mirror. Ideal for curls, heavy textures, and anyone who styles their own hair.",
    category: "cut",
    durationMinutes: 45,
    bufferAfterMinutes: 10,
    priceCents: 7500,
    isActive: true,
    sortOrder: 2,
    popularity: 13,
  },
  {
    name: "Fringe Trim",
    slug: "fringe-trim",
    description:
      "A quick reshape between appointments. Complimentary within four weeks of a cut with us.",
    category: "cut",
    durationMinutes: 15,
    bufferAfterMinutes: 5,
    priceCents: 2500,
    isActive: true,
    sortOrder: 3,
    popularity: 8,
  },
  {
    name: "Gloss & Tone",
    slug: "gloss-tone",
    description:
      "A translucent gloss that evens out tone and brings back shine. No lift, no commitment — it softens out over six to eight weeks.",
    category: "colour",
    durationMinutes: 75,
    bufferAfterMinutes: 15,
    priceCents: 13000,
    isActive: true,
    sortOrder: 4,
    popularity: 14,
  },
  {
    name: "Root Colour",
    slug: "root-colour",
    description:
      "Single-process colour through the regrowth, blended so the line disappears. Booked every five to seven weeks by most of our colour clients.",
    category: "colour",
    durationMinutes: 90,
    bufferAfterMinutes: 15,
    priceCents: 14500,
    isActive: true,
    sortOrder: 5,
    popularity: 12,
  },
  {
    name: "Half-Head Balayage",
    slug: "half-head-balayage",
    description:
      "Hand-painted lightening through the top and face-framing sections. Grows out softly, so you can leave it three to four months.",
    category: "colour",
    durationMinutes: 150,
    bufferAfterMinutes: 15,
    priceCents: 24500,
    isActive: true,
    sortOrder: 6,
    popularity: 7,
  },
  {
    name: "Full-Head Balayage",
    slug: "full-head-balayage",
    description:
      "Full hand-painted lightening with a finishing gloss. Our longest appointment — bring something to read.",
    category: "colour",
    durationMinutes: 180,
    bufferAfterMinutes: 20,
    priceCents: 31000,
    isActive: true,
    sortOrder: 7,
    popularity: 4,
  },
  {
    name: "Toner Refresh",
    slug: "toner-refresh",
    description:
      "A top-up between colour appointments to knock back brass and re-set the tone.",
    category: "colour",
    durationMinutes: 45,
    bufferAfterMinutes: 10,
    priceCents: 8500,
    isActive: true,
    sortOrder: 8,
    popularity: 6,
  },
  {
    name: "Bond Repair Treatment",
    slug: "bond-repair-treatment",
    description:
      "An in-salon strengthening treatment for hair that's been lightened or heat-styled hard. Often added onto a colour appointment.",
    category: "treatment",
    durationMinutes: 45,
    bufferAfterMinutes: 5,
    priceCents: 9000,
    isActive: true,
    sortOrder: 9,
    popularity: 5,
  },
  {
    name: "Scalp Ritual",
    slug: "scalp-ritual",
    description:
      "A exfoliating scalp treatment and massage, finished with a blow-dry. Thirty minutes that fixes a lot of things.",
    category: "treatment",
    durationMinutes: 30,
    bufferAfterMinutes: 5,
    priceCents: 6500,
    isActive: true,
    sortOrder: 10,
    popularity: 3,
  },
  {
    name: "Blow-Dry & Style",
    slug: "blow-dry-style",
    description:
      "A proper blow-dry — smooth, with movement, and it holds for days.",
    category: "styling",
    durationMinutes: 45,
    bufferAfterMinutes: 5,
    priceCents: 6500,
    isActive: true,
    sortOrder: 11,
    popularity: 9,
  },
  {
    name: "Occasion Styling",
    slug: "occasion-styling",
    description:
      "Styling for a wedding, a shoot, or an evening you care about. Book a consultation first if it's a wedding.",
    category: "styling",
    durationMinutes: 75,
    bufferAfterMinutes: 10,
    priceCents: 12000,
    isActive: true,
    sortOrder: 12,
    popularity: 3,
  },
  {
    // Retired, kept to exercise the disabled-service state in the dashboard.
    name: "Keratin Smoothing",
    slug: "keratin-smoothing",
    description:
      "Long-form smoothing treatment. Currently paused while we reformulate — ask us about Bond Repair instead.",
    category: "treatment",
    durationMinutes: 240,
    bufferAfterMinutes: 20,
    priceCents: 42000,
    isActive: false,
    sortOrder: 13,
    popularity: 0,
  },
];

/* ------------------------------------------------------- business hours -- */

/**
 * Closed Mondays, as most studios are. Open Sunday, deliberately: it keeps
 * the dashboard populated on six days out of seven rather than five.
 * dayOfWeek: 0 = Sunday.
 */
export const BUSINESS_HOURS = [
  { dayOfWeek: 0, isClosed: false, openTime: "10:00", closeTime: "18:00" },
  { dayOfWeek: 1, isClosed: true, openTime: null, closeTime: null },
  { dayOfWeek: 2, isClosed: false, openTime: "10:00", closeTime: "18:00" },
  { dayOfWeek: 3, isClosed: false, openTime: "10:00", closeTime: "18:00" },
  { dayOfWeek: 4, isClosed: false, openTime: "10:00", closeTime: "20:00" },
  { dayOfWeek: 5, isClosed: false, openTime: "09:00", closeTime: "20:00" },
  { dayOfWeek: 6, isClosed: false, openTime: "09:00", closeTime: "18:00" },
] as const;

/**
 * Target chair utilisation by weekday, before growth and seasonality applies.
 * 0 = Sunday. Read as "what fraction of the open window is booked".
 */
export const WEEKDAY_DEMAND = [0.7, 0, 0.62, 0.69, 0.81, 0.9, 0.92];

/* -------------------------------------------------------------- people -- */

export const FIRST_NAMES = [
  "Nadia", "Marcus", "Priya", "Eleanor", "Tobias", "Amara", "Julien", "Sofia",
  "Dmitri", "Imani", "Clara", "Rafael", "Yuki", "Beatrice", "Omar", "Freya",
  "Lucas", "Ingrid", "Mateo", "Zara", "Hugo", "Delphine", "Kwame", "Rosalind",
  "Elias", "Noor", "Cormac", "Anneke", "Idris", "Colette", "Theo", "Marisol",
  "Anton", "Simone", "Devi", "Emmett", "Lucia", "Piotr", "Alma", "Rhys",
  "Yara", "Casper", "Ottilie", "Nikhil", "Greta", "Sebastián", "Maeve", "Levi",
  "Anika", "Jonah", "Camille", "Bo", "Esther", "Tariq", "Wren", "Isadora",
  "Kofi", "Lena", "Arthur", "Saskia", "Milo", "Thandi", "Viggo", "Perla",
];

export const LAST_NAMES = [
  "Whitfield", "Okonkwo", "Lindqvist", "Reyes", "Bhatt", "Moreau", "Kowalski",
  "Adeyemi", "Fairbanks", "Castellanos", "Nakamura", "Delacroix", "Halvorsen",
  "Mensah", "Ferreira", "Ashworth", "Vasquez", "Bergström", "Osei", "Marchetti",
  "Sandoval", "Thornbury", "Kaur", "Novak", "Ellery", "Bahri", "Lindgren",
  "Achebe", "Rosenthal", "Villanueva", "Draycott", "Iwu", "Pemberton", "Sato",
  "Kirilenko", "Amankwah", "Beaumont", "Nascimento", "Holloway", "Dubois",
  "Farrow", "Zeleny", "Nkemelu", "Ravenscroft", "Ibarra", "Stenhouse",
  "Chaudhry", "Winterbourne", "Solano", "Ekwueme",
];

export const CUSTOMER_NOTES = [
  "Running about ten minutes late, sorry!",
  "Would like to go a bit shorter than last time.",
  "Please keep the length — just tidy the ends.",
  "Sensitive scalp, gentler products if possible.",
  "First time here, recommended by a friend.",
  "Happy to go a shade cooler if you think it suits.",
  "Would love to see photos before we commit to the length.",
  "Have an event on Saturday, so nothing dramatic.",
  "Growing out a fringe — advice welcome.",
  "Can we build in time for a treatment as well?",
];

export const INTERNAL_NOTES = [
  "Regular — prefers Ana. Always books the 6pm slot.",
  "Uses 7N + 20 vol, 35 min. Goes brassy quickly.",
  "Very fine hair, keep heat low.",
  "Allergy noted: PPD. Patch test on file, renewed Jan.",
  "Tends to cancel late — take a card on file next time.",
  "Referred three clients this year. Worth a thank-you.",
  "Prefers minimal conversation. Note on the card.",
  "Wedding in June — planning a trial in April.",
];

export const CANCELLATION_REASONS = [
  "Something came up at work.",
  "Feeling unwell.",
  "Travelling that week after all.",
  "Need to move to a later date.",
  "Childcare fell through.",
  null,
  null,
];

export const TIME_BLOCK_REASONS = [
  "Lunch",
  "Colour stock delivery",
  "Team training",
  "Supplier visit",
  "Deep clean",
  "Consultation (walk-in)",
];
