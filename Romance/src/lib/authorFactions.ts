/**
 * Author factions: form <-> data single source.
 * Editable table = creation.startFactions
 `* content.factions is legacy fallback; startFactions wins on same id
 * Nameless rows are excluded from selects / start / cond heal
 */
export type AuthorFaction = {
  id: string;
  name: string;
  desc?: string;
  tags?: string[];
  rooms?: string[];
};

type Factionish = {
  id?: string;
  name?: string;
  desc?: string;
  tags?: string[];
  rooms?: string[];
};

type FactionContent = {
  factions?: Factionish[] | null;
  creation?: { startFactions?: Factionish[] | null } | null;
};

function rowOf(raw: Factionish | null | undefined): AuthorFaction | null {
  if (!raw || typeof raw !== "object") return null;
  const id = typeof raw.id === "string" ? raw.id.trim() : "";
  const name = String(raw.name ?? "").trim();
  if (!id || !name) return null;
  return {
    id,
    name,
    desc: raw.desc,
    tags: Array.isArray(raw.tags) ? raw.tags : undefined,
    rooms: Array.isArray(raw.rooms) ? raw.rooms.filter(Boolean) : undefined,
  };
}

/** Named factions usable by selects / boot / heal / audit */
export function authorFactionsOf(content: FactionContent | null | undefined): AuthorFaction[] {
  const byId = new Map<string, AuthorFaction>();
  for (const raw of Array.isArray(content?.factions) ? content!.factions! : []) {
    const row = rowOf(raw);
    if (row) byId.set(row.id, row);
  }
  for (const raw of Array.isArray(content?.creation?.startFactions) ? content!.creation!.startFactions! : []) {
    const row = rowOf(raw);
    if (row) byId.set(row.id, row);
  }
  return [...byId.values()];
}

/** Named faction id set */
export function authorFactionIds(content: FactionContent | null | undefined): Set<string> {
  return new Set(authorFactionsOf(content).map((f) => f.id));
}
