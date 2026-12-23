import {
  openDB,
  type DBSchema,
  type IDBPDatabase,
} from "idb";

import type { MatchSnapshot } from "../types/match";

const DB_NAME = "krikbuzz-offline";
const DB_VERSION = 1;
const STORE_NAME = "match-snapshots";

export interface SavedMatchSnapshot {
  matchId: string;
  snapshot: MatchSnapshot;
  savedAt: number;
}

interface KrikbuzzOfflineDB extends DBSchema {
  "match-snapshots": {
    key: string;
    value: SavedMatchSnapshot;
  };
}

let dbPromise:
  | Promise<IDBPDatabase<KrikbuzzOfflineDB>>
  | null = null;

function getDatabase() {
  if (!dbPromise) {
    dbPromise = openDB<KrikbuzzOfflineDB>(
      DB_NAME,
      DB_VERSION,
      {
        upgrade(db) {
          if (
            !db.objectStoreNames.contains(STORE_NAME)
          ) {
            db.createObjectStore(STORE_NAME, {
              keyPath: "matchId",
            });
          }
        },
      }
    ).catch((error) => {
      dbPromise = null;
      throw error;
    });
  }

  return dbPromise;
}

export async function saveMatchSnapshot(
  snapshot: MatchSnapshot
): Promise<boolean> {
  try {
    const db = await getDatabase();

    const transaction = db.transaction(
      STORE_NAME,
      "readwrite"
    );

    const existing = await transaction.store.get(
      snapshot.id
    );

    // Prevent older snapshots from overwriting
    // more recent match data.
    if (
      existing &&
      existing.snapshot.lastSeq >= snapshot.lastSeq
    ) {
      await transaction.done;
      return true;
    }

    await transaction.store.put({
      matchId: snapshot.id,
      snapshot,
      savedAt: Date.now(),
    });

    await transaction.done;

    return true;
  } catch (error) {
    console.warn(
      "Unable to save offline match snapshot:",
      error
    );

    return false;
  }
}

export async function loadMatchSnapshot(
  matchId: string
): Promise<SavedMatchSnapshot | null> {
  try {
    const db = await getDatabase();

    const saved = await db.get(
      STORE_NAME,
      matchId
    );

    return saved ?? null;
  } catch (error) {
    console.warn(
      "Unable to load offline match snapshot:",
      error
    );

    return null;
  }
}

export async function clearMatchSnapshot(
  matchId: string
): Promise<void> {
  try {
    const db = await getDatabase();

    await db.delete(STORE_NAME, matchId);
  } catch (error) {
    console.warn(
      "Unable to clear offline match snapshot:",
      error
    );
  }
}