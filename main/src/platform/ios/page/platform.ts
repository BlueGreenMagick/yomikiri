import { migrateConfigObject, type StoredCompatConfiguration } from "@/features/compat";
import type { StoredConfig } from "@/features/config";
import { getStorage, setStorage } from "@/features/extension";
import { LazyAsync } from "@/features/utils";
import { getTranslation } from "@/platform/shared/translate";
import type { TranslateResult } from "@/platform/types";
import type { IosMessaging } from "../messaging";

export class IosPlatformPage {
  // config migration is done only once even if requested multiple times
  private readonly configMigration = new LazyAsync<StoredConfig>(
    async () => {
      return await this.migrateConfigInner();
    },
  );

  constructor(readonly messaging: IosMessaging) {}

  migrateConfig(): Promise<StoredConfig> {
    return this.configMigration.get();
  }

  private async migrateConfigInner(): Promise<StoredConfig> {
    const configObject = await this.getConfig();
    const migrated = migrateConfigObject(configObject);
    await this.saveConfig(migrated);
    return migrated;
  }

  async getConfig(): Promise<StoredCompatConfiguration> {
    return this.updateConfig();
  }

  async saveConfig(config: StoredConfig) {
    await this.messaging.send("saveConfig", config);
    await setStorage("config", config);
  }

  // App config is the source of truth
  async updateConfig(): Promise<StoredCompatConfiguration> {
    const webConfigP = getStorage("config", {});

    const appConfigP = this.messaging.send("loadConfig", null);
    const [webConfig, appConfig] = await Promise.all([webConfigP, appConfigP]);
    if (webConfig != appConfig) {
      await setStorage("config", appConfig);
    }
    return appConfig;
  }

  /**
   * Tries Apple translation (iOS 26+) first.
   * Falls back to Google Translate if it is not available or fails.
   */
  async translate(text: string): Promise<TranslateResult> {
    try {
      const translated = await this.messaging.send("appleTranslate", text);
      return { translated };
    } catch (err) {
      console.warn("Apple translation failed. Falling back to Google Translate.", err);
    }
    return await getTranslation(text);
  }
}
