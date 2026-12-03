export type LocationRow = {
  id: string;
  name: string;
  parentId: string | null;
  active?: boolean;
  sortOrder?: number;
  children?: LocationRow[];
};

export function locationShortName(loc: LocationRow, parent?: LocationRow | null): string {
  if (parent && loc.name.startsWith(`${parent.name} › `)) {
    return loc.name.slice(parent.name.length + 3);
  }
  if (loc.name.includes(" › ")) {
    return loc.name.split(" › ").pop() || loc.name;
  }
  return loc.name;
}

export function locationPathLabel(
  loc: LocationRow,
  byId: Map<string, LocationRow>
): string {
  if (!loc.parentId) return loc.name;
  const parent = byId.get(loc.parentId);
  if (!parent) return loc.name;
  if (loc.name.includes(" › ")) return loc.name;
  return `${parent.name} › ${loc.name}`;
}

export function indexLocations(rows: LocationRow[]) {
  return new Map(rows.map((r) => [r.id, r]));
}

/** Parents first, then children under each parent for optgroup UI. */
export function groupLocations(rows: LocationRow[]) {
  const active = rows.filter((r) => r.active !== false);
  const byId = indexLocations(active);
  const roots = active
    .filter((r) => !r.parentId || !byId.has(r.parentId))
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || a.name.localeCompare(b.name));
  return roots.map((root) => ({
    root,
    children: active
      .filter((r) => r.parentId === root.id)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || a.name.localeCompare(b.name)),
  }));
}
