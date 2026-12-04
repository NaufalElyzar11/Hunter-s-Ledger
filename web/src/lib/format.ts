export function questCategoryLabel(category: string): string {
  switch (category) {
    case "assigned":
      return "Assigned";
    case "optional":
      return "Optional";
    case "special":
      return "Special Assignment";
    case "event":
      return "Event";
    case "arena":
      return "Arena";
    case "challenge":
      return "Challenge";
    default:
      return category;
  }
}

export function questRankLabel(rank: string, stars: number | null): string {
  return stars ? `${rank} ★${stars}` : rank;
}

/** Collapses [2,3,4,6] into "2-4, 6" for compact level ranges. */
export function formatLevelRanges(levels: number[]): string {
  const sorted = Array.from(new Set(levels)).sort((a, b) => a - b);
  const parts: string[] = [];
  let start: number | null = null;
  let prev: number | null = null;
  for (const lvl of sorted) {
    if (start === null) {
      start = lvl;
      prev = lvl;
      continue;
    }
    if (prev !== null && lvl === prev + 1) {
      prev = lvl;
      continue;
    }
    parts.push(start === prev ? `${start}` : `${start}-${prev}`);
    start = lvl;
    prev = lvl;
  }
  if (start !== null) parts.push(start === prev ? `${start}` : `${start}-${prev}`);
  return parts.join(", ");
}

export function freqLabel(freq: number): string {
  if (freq >= 3) return "Sering";
  if (freq === 2) return "Sedang";
  return "Jarang";
}
