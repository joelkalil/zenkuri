/*
  Manual collections are grouped by a prefix on the name, the same convention
  used in the Steam library: "!" genre, "@" studio, "#" status, no prefix =
  franchise or series. The prefix stays in the stored name (so a round trip
  with Steam keeps it) and is hidden on display.
*/

export type CollectionGroup = 'franchise' | 'studio' | 'genre' | 'status';

export const COLLECTION_GROUPS: CollectionGroup[] = ['franchise', 'studio', 'genre', 'status'];

const PREFIX: Record<string, CollectionGroup> = { '!': 'genre', '@': 'studio', '#': 'status' };

export function collectionGroupOf(name: string): CollectionGroup {
  return PREFIX[name.trim().charAt(0)] ?? 'franchise';
}

/** Name without the group prefix ("##Platinando" → "Platinando"). */
export function collectionDisplayName(name: string): string {
  const trimmed = name.trim();
  if (collectionGroupOf(trimmed) === 'franchise') return trimmed;
  return trimmed.replace(/^[!@#]+\s*/, '') || trimmed;
}
