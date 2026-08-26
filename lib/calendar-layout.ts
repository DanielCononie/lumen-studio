/**
 * Side-by-side placement for a time grid.
 *
 * The database forbids two *confirmed* appointments overlapping, but the
 * calendar shows more than confirmed ones — a cancelled slot that was rebooked
 * genuinely does sit on top of its replacement, and a reinstated cancellation
 * can land on an occupied slot. A grid that assumes no overlaps draws those
 * directly over each other, hiding one entirely.
 *
 * So instead: find clusters of items that overlap transitively, and split the
 * available width between the columns each cluster needs. Two overlapping
 * appointments each take half the column; three take a third. This is the same
 * approach a desktop calendar uses.
 */

export interface Placed<T> {
  item: T;
  /** Zero-based column within this item's cluster. */
  column: number;
  /** How many columns the cluster needs — the divisor for width. */
  columns: number;
}

/**
 * @param items      anything with a start and end
 * @param getStart   start, in minutes from the grid's origin
 * @param getEnd     end, exclusive
 */
export function layoutOverlapping<T>(
  items: readonly T[],
  getStart: (item: T) => number,
  getEnd: (item: T) => number,
): Placed<T>[] {
  if (items.length === 0) return [];

  const sorted = [...items].sort((a, b) => {
    const byStart = getStart(a) - getStart(b);
    // Longer items first on a tie, so the big one takes the left column and
    // short items stack to its right — which reads better than the reverse.
    return byStart !== 0 ? byStart : getEnd(b) - getEnd(a);
  });

  const placed: Placed<T>[] = [];

  // A cluster is a run of items connected by overlap. `clusterEnd` tracks the
  // furthest end seen so far: the moment an item starts at or after it, no
  // earlier item can reach it, so a new cluster begins.
  let cluster: { item: T; column: number }[] = [];
  let clusterEnd = -Infinity;

  const flush = () => {
    if (cluster.length === 0) return;
    const columns = Math.max(...cluster.map((entry) => entry.column)) + 1;
    for (const entry of cluster) {
      placed.push({ item: entry.item, column: entry.column, columns });
    }
    cluster = [];
  };

  for (const item of sorted) {
    const start = getStart(item);
    const end = getEnd(item);

    if (start >= clusterEnd) {
      flush();
      clusterEnd = -Infinity;
    }

    // First column whose last occupant has already finished.
    const occupied = new Set(
      cluster
        .filter((entry) => getEnd(entry.item) > start)
        .map((entry) => entry.column),
    );
    let column = 0;
    while (occupied.has(column)) column++;

    cluster.push({ item, column });
    clusterEnd = Math.max(clusterEnd, end);
  }

  flush();
  return placed;
}
