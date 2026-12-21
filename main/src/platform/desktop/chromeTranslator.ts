/**
 * Chrome built-in Translator API (ja -> en).
 *
 * The API is only available in window contexts, not in the background service worker.
 */

import { YomikiriError } from "@/features/error";

type TranslatorApiAvailability = "unavailable" | "downloadable" | "downloading" | "available";

interface TranslatorLanguages {
  sourceLanguage: string;
  targetLanguage: string;
}

interface TranslatorCreateMonitor {
  addEventListener(type: "downloadprogress", listener: (ev: ProgressEvent) => void): void;
}

interface TranslatorCreateOptions extends TranslatorLanguages {
  monitor?: (monitor: TranslatorCreateMonitor) => void;
}

interface TranslatorInstance {
  translate(input: string): Promise<string>;
  destroy(): void;
}

interface TranslatorApi {
  availability(options: TranslatorLanguages): Promise<TranslatorApiAvailability>;
  create(options: TranslatorCreateOptions): Promise<TranslatorInstance>;
}

export type ChromeTranslatorAvailability = TranslatorApiAvailability | "unsupported";

const LANGUAGES: TranslatorLanguages = { sourceLanguage: "ja", targetLanguage: "en" };

let translatorInstance: TranslatorInstance | null = null;

function translatorApi(): TranslatorApi | undefined {
  return (self as unknown as { Translator?: TranslatorApi }).Translator;
}

function requireTranslatorApi(): TranslatorApi {
  const api = translatorApi();
  if (api === undefined) {
    throw new YomikiriError("Chrome built-in translator is not supported in this browser");
  }
  return api;
}

export async function chromeTranslatorAvailability(): Promise<ChromeTranslatorAvailability> {
  const api = translatorApi();
  if (api === undefined) {
    return "unsupported";
  }
  return await api.availability(LANGUAGES);
}

/**
 * Downloads the translation model if needed.
 * Must be called from a user activation (e.g. click) if the model is not downloaded.
 *
 * `onProgress` receives download progress between 0 and 1.
 */
export async function downloadChromeTranslator(
  onProgress: (progress: number) => void,
): Promise<void> {
  const api = requireTranslatorApi();
  const translator = await api.create({
    ...LANGUAGES,
    monitor(m) {
      m.addEventListener("downloadprogress", (ev) => {
        onProgress(ev.loaded);
      });
    },
  });
  translator.destroy();
}

/** Throws if the translation model is not downloaded. */
export async function translateWithChromeTranslator(text: string): Promise<string> {
  if (translatorInstance === null) {
    const api = requireTranslatorApi();
    const availability = await api.availability(LANGUAGES);
    if (availability !== "available") {
      throw new YomikiriError(`Chrome built-in translator is not available: ${availability}`);
    }
    translatorInstance = await api.create(LANGUAGES);
  }
  const instance = translatorInstance;
  try {
    return await instance.translate(text);
  } catch (err) {
    // Instance may be broken. Create a new one on next request.
    if (translatorInstance === instance) {
      instance.destroy();
      translatorInstance = null;
    }
    throw err;
  }
}
