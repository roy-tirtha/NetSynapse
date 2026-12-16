import { NetworkTopology } from './types';

export const STORAGE_KEY = 'netsynapse:topology:v2';
export const THEME_KEY = 'netsynapse:theme:v1';

export function isValidSavedTopology(raw: unknown): raw is NetworkTopology {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || typeof obj.name !== 'string') return false;
  if (!Array.isArray(obj.departments) || !Array.isArray(obj.devices) || !Array.isArray(obj.links)) {
    return false;
  }
  for (const d of obj.devices) {
    if (!d || typeof d !== 'object') return false;
    const dev = d as Record<string, unknown>;
    if (
      typeof dev.id !== 'string' ||
      typeof dev.name !== 'string' ||
      typeof dev.type !== 'string' ||
      typeof dev.x !== 'number' ||
      typeof dev.y !== 'number' ||
      !Array.isArray(dev.interfaces)
    ) {
      return false;
    }
  }
  for (const l of obj.links) {
    if (!l || typeof l !== 'object') return false;
    const link = l as Record<string, unknown>;
    if (
      typeof link.id !== 'string' ||
      typeof link.sourceDeviceId !== 'string' ||
      typeof link.targetDeviceId !== 'string' ||
      typeof link.cost !== 'number'
    ) {
      return false;
    }
  }
  return true;
}

export function saveTopologyToStorage(
  topology: NetworkTopology,
  storage: Pick<Storage, 'setItem'> = localStorage
): { ok: true } | { ok: false; error: string } {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(topology));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to write to LocalStorage.',
    };
  }
}

export function loadTopologyFromStorage(
  storage: Pick<Storage, 'getItem'> = localStorage
): { ok: true; topology: NetworkTopology } | { ok: false; error: string } {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ok: false, error: 'No saved topology found in LocalStorage.' };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isValidSavedTopology(parsed)) {
      return { ok: false, error: 'Saved topology data is malformed or incompatible.' };
    }
    return { ok: true, topology: parsed };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to parse saved topology.',
    };
  }
}
