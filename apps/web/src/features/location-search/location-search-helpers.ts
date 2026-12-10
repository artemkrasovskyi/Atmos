import type { Location } from "@atmos/contracts";

export const baseLabel = (l: Location) => [l.city, l.region, l.country].filter(Boolean).join(", ");

/** Keeps first occurrence of each ID, preserving Backend order. */
export const dedupeById = (locations: Location[]): Location[] => {
  const seen = new Set<number>();
  return locations.filter((l) => !seen.has(l.id) && seen.add(l.id));
};

/** Visible option text; appends the public ID only when labels would otherwise collide. */
export function optionLabels(results: Location[]): string[] {
  const full = results.map((l) => `${baseLabel(l)} · ${l.timeZone}`);
  return results.map((l, i) =>
    full.filter((f) => f === full[i]).length > 1 ? `${full[i]} · ID ${l.id}` : full[i],
  );
}
