/*
  Steam library collections, read from the local Steam client.

  The client mirrors the user's collections into
  <steam>/userdata/<accountId>/config/cloudstorage/cloud-storage-namespace-1.json
  as an array of [key, entry] pairs. Static collections ("user-collections.uc-…")
  carry an `added` list of appids; dynamic ones carry a `filterSpec` instead and
  cannot be copied as a fixed list. The file is only read, never written.
*/

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { envString } from '../env';

export interface SteamCollection {
  name: string;
  appids: string[];
}

export interface SteamCollectionsFile {
  collections: SteamCollection[];
  /** names of dynamic collections (filter based), which are not imported */
  dynamic: string[];
}

const STEAMID64_BASE = 76561197960265728n;
/** Steam's own system collections: favourites and hidden games. */
const SYSTEM_KEYS = new Set(['favorite', 'hidden']);

export function parseSteamCollections(raw: string): SteamCollectionsFile {
  const result: SteamCollectionsFile = { collections: [], dynamic: [] };
  let entries: unknown;
  try {
    entries = JSON.parse(raw);
  } catch {
    return result;
  }
  if (!Array.isArray(entries)) return result;

  for (const pair of entries) {
    if (!Array.isArray(pair) || typeof pair[0] !== 'string' || !pair[0].startsWith('user-collections.')) continue;
    const key = pair[0].slice('user-collections.'.length);
    const entry = pair[1] as { is_deleted?: boolean; value?: string } | undefined;
    if (SYSTEM_KEYS.has(key) || !entry || entry.is_deleted || typeof entry.value !== 'string') continue;
    let value: { name?: unknown; added?: unknown; filterSpec?: unknown };
    try {
      value = JSON.parse(entry.value);
    } catch {
      continue;
    }
    const name = typeof value.name === 'string' ? value.name.trim() : '';
    if (!name) continue;
    if (value.filterSpec) {
      result.dynamic.push(name);
      continue;
    }
    const appids = Array.isArray(value.added)
      ? [...new Set(value.added.filter((id) => Number.isInteger(id) && (id as number) > 0).map(String))]
      : [];
    result.collections.push({ name, appids });
  }
  result.collections.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
  return result;
}

function steamRoots(): string[] {
  const configured = envString('ZENKURI_STEAM_PATH');
  if (configured) return [configured];
  const home = homedir();
  return [
    'C:/Program Files (x86)/Steam',
    'C:/Program Files/Steam',
    join(home, '.steam', 'steam'),
    join(home, '.local', 'share', 'Steam'),
    join(home, 'Library', 'Application Support', 'Steam'),
  ];
}

/** SteamID64 → the 32-bit account id used as the userdata folder name. */
export function accountIdOf(steamid64: string): string | null {
  if (!/^\d{17}$/.test(steamid64)) return null;
  const id = BigInt(steamid64) - STEAMID64_BASE;
  return id > 0n ? id.toString() : null;
}

/**
  Path of the collections file for the given Steam account. Without a linked
  account (or when its folder is missing) it falls back to the only profile on
  the machine; with several profiles and no match it returns null.
*/
export function findSteamCollectionsFile(steamid64: string | null): string | null {
  const accountId = steamid64 ? accountIdOf(steamid64) : null;
  for (const root of steamRoots()) {
    const userdata = join(root, 'userdata');
    if (!existsSync(userdata)) continue;
    const fileOf = (id: string) => join(userdata, id, 'config', 'cloudstorage', 'cloud-storage-namespace-1.json');
    if (accountId && existsSync(fileOf(accountId))) return fileOf(accountId);
    const profiles = readdirSync(userdata).filter((name) => /^\d+$/.test(name) && existsSync(fileOf(name)));
    if (profiles.length === 1) return fileOf(profiles[0]);
  }
  return null;
}

export function readSteamCollections(path: string): SteamCollectionsFile & { modifiedAt: string } {
  return { ...parseSteamCollections(readFileSync(path, 'utf8')), modifiedAt: statSync(path).mtime.toISOString() };
}
