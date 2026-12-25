import { getStorage, removeStorage, setStorage } from "@/features/extension";
import Utils, { LazyAsync, nextTask, ProgressTask } from "@/features/utils";
import type { CommandOf, CommandResultOf, CommandTypes } from "@/platform/shared/invoke";
import { Backend as BackendWasm, dict_schema_ver } from "@yomikiri/yomikiri-backend-wasm";
import { fetchDictionary, loadWasm } from "../fetch";
import { Database, type FileName } from "./db";

const JMDICT_URL = "https://www.edrdg.org/pub/Nihongo/JMdict_e.gz";
const JMNEDICT_URL = "http://ftp.edrdg.org/pub/Nihongo/JMnedict.xml.gz";

/**
 * Must be initialized synchronously on background page load,
 * in order for message and connection handlers to be attached
 */
export class DesktopBackendBackground {
  private _wasm: LazyAsync<BackendWasm> = new LazyAsync(() => this.initializeWasm());

  constructor(private db: LazyAsync<Database>) {}

  private async initializeWasm(): Promise<BackendWasm> {
    Utils.bench("start");
    const BackendWasmConstructor = await loadWasm();
    // Must be called after loadWasm()
    const schema_ver = dict_schema_ver();
    const dictBytes = await this.loadDictionary(schema_ver);
    Utils.bench("loaded");
    const wasm = new BackendWasmConstructor(dictBytes);
    Utils.bench("backend created");
    return wasm;
  }

  async invoke<C extends CommandTypes>(
    command: CommandOf<C>,
  ): Promise<CommandResultOf<C>> {
    const wasm = await this._wasm.get();
    const jsonResult = wasm.invoke(JSON.stringify(command));
    return JSON.parse(jsonResult) as CommandResultOf<C>;
  }

  /** Returns `false` if already up-to-date. Otherwise, returns `true`. */
  updateDictionary(): ProgressTask<boolean, string> {
    return new ProgressTask("Updating dictionary...", (setProgress) => {
      return this._updateDictionary(setProgress);
    });
  }

  /** Returns `false` if already up-to-date. Otherwise, returns `true`. */
  private async _updateDictionary(
    progressFn: (msg: string) => Promise<void>,
  ): Promise<boolean> {
    const wasm = await this._wasm.get();
    await progressFn("Downloading JMdict file...");
    const jmdict_bytes = await this.fetchDictionaryFile(
      "JMdict_e.gz",
      JMDICT_URL,
      "dict.jmdict.etag",
    );
    await progressFn("Downloading JMnedict file...");
    const jmnedict_bytes = await this.fetchDictionaryFile(
      "JMnedict.xml.gz",
      JMNEDICT_URL,
      "dict.jmnedict.etag",
    );

    await progressFn("Creating dictionary file...");
    await nextTask();
    const { dict_bytes } = wasm.update_dictionary(jmdict_bytes, jmnedict_bytes);
    await progressFn("Saving dictionary file...");
    await this.saveDictionaryFile(dict_bytes);
    const dictSchemaVer = dict_schema_ver();
    await setStorage("dict.schema_ver", dictSchemaVer);
    return true;
  }

  private async fetchDictionaryFile(
    filename: FileName,
    url: string,
    etag_key: "dict.jmdict.etag" | "dict.jmnedict.etag",
  ): Promise<Uint8Array> {
    const db = await this.db.get();

    console.log(`Fetching ${filename} at ${url}`);
    const file_exists = await db.files.hasFile(filename);
    const prevEtag = file_exists ? await getStorage(etag_key) : undefined;
    const resp = await fetch(url, {
      headers: prevEtag ? { "If-None-Match": prevEtag } : {},
    });

    if (resp.status === 304) {
      console.log("Will use existing file as it is already up to date");
      const file = await db.files.readFile(filename);
      if (file !== undefined) return file;
      console.log("Existing dictionary file has disappeared.");
    }

    console.log("Saving downloaded file");
    const etag = resp.headers.get("ETag");
    // remove previous etag until file is written to idb
    await removeStorage("dict.jmdict.etag");
    const buffer = await resp.arrayBuffer();
    const content = new Uint8Array(buffer);
    await db.files.writeFile(filename, content);
    if (etag !== null) {
      await setStorage("dict.jmdict.etag", etag);
    }
    return content;
  }

  private async saveDictionaryFile(dict_bytes: Uint8Array): Promise<void> {
    const db = await this.db.get();
    await db.files.writeFiles([["yomikiri-dictionary", dict_bytes]]);
  }

  private async loadDictionary(schemaVer: number): Promise<Uint8Array> {
    const saved = await this.loadSavedDictionary(schemaVer);
    if (saved !== null) {
      return saved;
    }

    return fetchDictionary();
  }

  private async loadSavedDictionary(schemaVer: number): Promise<Uint8Array | null> {
    const user_dict_schema_ver = await getStorage("dict.schema_ver");
    if (user_dict_schema_ver === undefined) {
      return null;
    } else if (user_dict_schema_ver !== schemaVer) {
      await this.deleteSavedDictionary();
      return null;
    } else {
      const db = await this.db.get();
      return await db.files.readFile("yomikiri-dictionary") ?? null;
    }
  }

  async deleteSavedDictionary() {
    const db = await this.db.get();
    console.info("Will delete user-installed dictionary");
    await db.files.deleteFiles(["yomikiri-dictionary"]);
    await removeStorage("dict.schema_ver");
    await removeStorage("dict.jmdict.etag");
    console.info("Deleted user-installed dictionary");
  }
}
