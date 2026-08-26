import { describe, expect, it } from "vitest";

import { layoutOverlapping } from "./calendar-layout";

interface Slot {
  id: string;
  start: number;
  end: number;
}

const slot = (id: string, start: number, end: number): Slot => ({ id, start, end });

function layout(slots: Slot[]) {
  return layoutOverlapping(
    slots,
    (s) => s.start,
    (s) => s.end,
  ).map((p) => ({ id: p.item.id, column: p.column, columns: p.columns }));
}

describe("layoutOverlapping", () => {
  it("returns nothing for an empty list", () => {
    expect(layout([])).toEqual([]);
  });

  it("gives a lone item the full width", () => {
    expect(layout([slot("a", 0, 60)])).toEqual([
      { id: "a", column: 0, columns: 1 },
    ]);
  });

  it("keeps sequential items at full width", () => {
    expect(layout([slot("a", 0, 60), slot("b", 60, 120)])).toEqual([
      { id: "a", column: 0, columns: 1 },
      { id: "b", column: 0, columns: 1 },
    ]);
  });

  it("treats touching items as non-overlapping", () => {
    // Half-open intervals: an item ending at 60 does not overlap one starting
    // at 60, matching the availability engine's rule.
    const result = layout([slot("a", 0, 60), slot("b", 60, 120)]);
    expect(result.every((r) => r.columns === 1)).toBe(true);
  });

  it("splits two overlapping items into two columns", () => {
    expect(layout([slot("a", 0, 60), slot("b", 30, 90)])).toEqual([
      { id: "a", column: 0, columns: 2 },
      { id: "b", column: 1, columns: 2 },
    ]);
  });

  it("splits three mutually overlapping items into three columns", () => {
    const result = layout([
      slot("a", 0, 90),
      slot("b", 10, 90),
      slot("c", 20, 90),
    ]);
    expect(result.map((r) => r.column)).toEqual([0, 1, 2]);
    expect(result.every((r) => r.columns === 3)).toBe(true);
  });

  it("reuses a column once its occupant has finished", () => {
    // a: 0–30 and b: 0–120 start together, so b takes column 0 (longer first)
    // and a takes column 1. c: 40–70 still overlaps b, but a has finished —
    // so c should reuse a's column rather than opening a third.
    const result = layout([slot("a", 0, 30), slot("b", 0, 120), slot("c", 40, 70)]);
    const byId = Object.fromEntries(result.map((r) => [r.id, r]));

    expect(byId.b.column).toBe(0);
    expect(byId.a.column).toBe(1);
    expect(byId.c.column).toBe(1);
    // Two columns, not three — the width isn't wasted on a vacated slot.
    expect(result.every((r) => r.columns === 2)).toBe(true);
  });

  it("puts the longer item first when two start together", () => {
    const result = layout([slot("short", 0, 30), slot("long", 0, 120)]);
    const byId = Object.fromEntries(result.map((r) => [r.id, r]));
    expect(byId.long.column).toBe(0);
    expect(byId.short.column).toBe(1);
  });

  it("keeps separate clusters independent", () => {
    // Morning pair overlaps; afternoon item is alone and must stay full width.
    const result = layout([
      slot("a", 0, 60),
      slot("b", 30, 90),
      slot("c", 200, 260),
    ]);
    const byId = Object.fromEntries(result.map((r) => [r.id, r]));
    expect(byId.a.columns).toBe(2);
    expect(byId.b.columns).toBe(2);
    expect(byId.c.columns).toBe(1);
  });

  it("links a cluster transitively through a long item", () => {
    // a and c never touch, but b spans both — so all three share a cluster
    // and all three must be narrowed, or b would be drawn over one of them.
    const result = layout([
      slot("a", 0, 40),
      slot("b", 30, 130),
      slot("c", 120, 180),
    ]);
    expect(result.every((r) => r.columns === 2)).toBe(true);
  });

  it("does not lose or duplicate items", () => {
    const slots = [
      slot("a", 0, 60),
      slot("b", 30, 90),
      slot("c", 60, 120),
      slot("d", 200, 230),
      slot("e", 210, 240),
    ];
    const result = layout(slots);
    expect(result).toHaveLength(slots.length);
    expect(new Set(result.map((r) => r.id)).size).toBe(slots.length);
  });

  it("never places two overlapping items in the same column", () => {
    const slots = [
      slot("a", 0, 100),
      slot("b", 10, 50),
      slot("c", 20, 120),
      slot("d", 45, 60),
      slot("e", 55, 200),
    ];
    const placed = layoutOverlapping(
      slots,
      (s) => s.start,
      (s) => s.end,
    );

    for (const x of placed) {
      for (const y of placed) {
        if (x === y || x.column !== y.column) continue;
        const overlaps =
          x.item.start < y.item.end && y.item.start < x.item.end;
        expect(
          overlaps,
          `${x.item.id} and ${y.item.id} share column ${x.column} but overlap`,
        ).toBe(false);
      }
    }
  });

  it("accepts input in any order", () => {
    const forwards = layout([slot("a", 0, 60), slot("b", 30, 90)]);
    const backwards = layout([slot("b", 30, 90), slot("a", 0, 60)]);
    expect(backwards).toEqual(forwards);
  });
});
