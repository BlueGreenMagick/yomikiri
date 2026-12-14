import { migrateConfigObject } from "@/features/compat";
import type { StoredCompatConfiguration } from "@/features/compat";
import type { StoredConfig } from "@/features/config";
import { getTranslation } from "../shared/translate";
import type { IPlatform, TranslateResult, TTSRequest, TTSVoice, VersionInfo } from "../types";
import { invokeApp, sendMessage } from "./messaging";

export class AndroidPlatform implements IPlatform {
  readonly type = "android";

  async getConfig(): Promise<StoredCompatConfiguration> {
    const result = await invokeApp({ type: "GetConfig", args: null });
    if (result === null) {
      return {};
    } else {
      return JSON.parse(result) as StoredCompatConfiguration;
    }
  }

  /** TODO */
  subscribeConfig(_subscriber: (config: StoredConfig) => void): void {}

  async migrateConfig(): Promise<StoredConfig> {
    const migrated = migrateConfigObject(await this.getConfig());
    await this.saveConfig(migrated);
    return migrated;
  }

  async saveConfig(config: StoredConfig): Promise<void> {
    await invokeApp({ type: "SetConfig", args: JSON.stringify(config) });
  }

  openOptionsPage(): void {
    throw new Error("Unimplemented");
  }

  async versionInfo(): Promise<VersionInfo> {
    const version = await sendMessage("versionInfo", null);
    return { version };
  }

  async japaneseTTSVoices(): Promise<TTSVoice[]> {
    await Promise.resolve();
    throw new Error("Unimplemented");
  }

  async playTTS(_req: TTSRequest): Promise<void> {
    await Promise.resolve();
    throw new Error("Unimplemented");
  }

  async translate(text: string): Promise<TranslateResult> {
    return getTranslation(text);
  }

  openExternalLink(_url: string): void {
    throw new Error("Unimplemented");
  }
}
