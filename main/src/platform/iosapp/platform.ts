import { migrateConfigObject, type StoredCompatConfiguration } from "@/features/compat";
import { type StoredConfig } from "@/features/config";
import { YomikiriError } from "@/features/error";
import { LazyAsync, log } from "@/features/utils";
import { getTranslation } from "../shared/translate";
import type { IPlatform, TranslateResult, TTSRequest, TTSVoice, VersionInfo } from "../types";
import { sendMessage } from "./messaging";

declare global {
  interface Window {
    iosConfigUpdated: () => Promise<void>;
  }
}

export class IosAppPlatform implements IPlatform {
  readonly type = "iosapp";

  private readonly _configSubscribers: ((
    config: StoredConfig,
  ) => void)[] = [];

  private readonly configMigration = new LazyAsync<StoredConfig>(
    async () => {
      return await this.migrateConfigInner();
    },
  );

  constructor() {
    window.iosConfigUpdated = async () => {
      const config = (await this.getConfig()) as StoredConfig;
      for (const subscriber of this._configSubscribers) {
        // TODO: migrate config for iosapp
        subscriber(config);
      }
    };
  }

  async getConfig(): Promise<StoredCompatConfiguration> {
    const config = await sendMessage("loadConfig", null);
    if (typeof config !== "object") {
      log("ERROR: Invalid configuration stored in app. Resetting.");
      log(config);
      console.error("Invalid configuration stored in app. Resetting.");
      return {};
    }
    return config;
  }

  /** Does nothiing in iosapp */
  subscribeConfig(subscriber: (config: StoredConfig) => void): void {
    this._configSubscribers.push(subscriber);
  }

  async saveConfig(config: StoredConfig) {
    await sendMessage("saveConfig", config);

    // trigger update for this execution context
    for (const subscriber of this._configSubscribers) {
      subscriber(config);
    }
  }

  openOptionsPage(): void {
    throw new YomikiriError("Not implemented for iosapp");
  }

  async versionInfo(): Promise<VersionInfo> {
    return await sendMessage("versionInfo", null);
  }

  async japaneseTTSVoices(): Promise<TTSVoice[]> {
    return await sendMessage("ttsVoices", null);
  }

  async playTTS({ text, voice }: TTSRequest): Promise<void> {
    const req: TTSRequest = { text, voice };
    await sendMessage("tts", req);
  }

  /**
   * Tries Apple translation (iOS 26+) first.
   * Falls back to Google Translate if it is not available or fails.
   */
  async translate(text: string): Promise<TranslateResult> {
    try {
      const translated = await sendMessage("appleTranslate", text);
      return { translated };
    } catch (err) {
      console.warn("Apple translation failed. Falling back to Google Translate.", err);
    }
    return await getTranslation(text);
  }

  /** Currently only works in options page */
  openExternalLink(url: string): void {
    sendMessage("openLink", url).catch((err: unknown) => {
      console.error(err);
    });
  }

  async migrateConfig(): Promise<StoredConfig> {
    return await this.configMigration.get();
  }

  private async migrateConfigInner(): Promise<StoredConfig> {
    const configObject = await this.getConfig();
    const migrated = migrateConfigObject(configObject);
    const continueMigration = await sendMessage("migrateConfig", null);
    if (continueMigration) {
      await this.saveConfig(migrated);
    }
    return migrated;
  }

  closeWindow(): Promise<void> {
    return sendMessage("close", null);
  }
}
