import { deleteDB, type IDBPDatabase, openDB } from "idb";
import { FilesDB } from "./filesDB";
import type { YomikiriDBSchema } from "./types";

const DB_NAME = "yomikiri";

const DB_FILES_STORE = "files";

export class Database {
  private constructor(
    private db: IDBPDatabase<YomikiriDBSchema>,
    public files = new FilesDB(this.db),
  ) {}

  static async init(): Promise<Database> {
    const db = await openFilesDB();
    return new Database(db);
  }
}

async function openFilesDB(): Promise<IDBPDatabase<YomikiriDBSchema>> {
  return await openDB<YomikiriDBSchema>(DB_NAME, 1, {
    upgrade(db) {
      let has_files_store = false;
      for (const name of db.objectStoreNames) {
        if (name === DB_FILES_STORE) {
          has_files_store = true;
        } else {
          db.deleteObjectStore(name);
        }
      }
      if (!has_files_store) {
        db.createObjectStore(DB_FILES_STORE);
      }

      void deleteUnusedDBs();
    },
  });
}

/** Deletes unused idb databases */
async function deleteUnusedDBs(): Promise<void> {
  const dbs = await indexedDB.databases();
  for (const db of dbs) {
    if (db.name !== undefined && db.name !== DB_NAME) {
      await deleteDB(db.name);
    }
  }
}
