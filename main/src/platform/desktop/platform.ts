import type { StoredCompatConfiguration } from "@/features/compat";
import type { StoredConfig } from "@/features/config";
import {
  extensionManifest,
  getStorage,
  handleStorageChange,
  japaneseTtsVoices,
  setStorage,
} from "@/features/extension";
import type { IPlatform, TTSRequest, TTSVoice, VersionInfo } from "../types";
import type { DesktopPlatformBackground } from "./background/platform";
import { chromeTranslatorAvailability, downloadChromeTranslator } from "./chromeTranslator";
import { sendDesktopExtensionMessage } from "./message";
import type { DesktopPlatformPage } from "./page/platform";

/** Must be initialized synchronously on page load */
export class DesktopPlatform implements IPlatform {
  readonly type = "desktop";

  private constructor(
    private page: DesktopPlatformPage | null,
    private background: DesktopPlatformBackground | null,
  ) {}

  static content(): DesktopPlatform {
    return new DesktopPlatform(null, null);
  }

  static page(page: DesktopPlatformPage): DesktopPlatform {
    return new DesktopPlatform(page, null);
  }

  static background(
    page: DesktopPlatformPage,
    background: DesktopPlatformBackground,
  ): DesktopPlatform {
    return new DesktopPlatform(page, background);
  }

  async getConfig(): Promise<StoredCompatConfiguration> {
    return await getStorage("config", {});
  }

  /** subscriber is called when config is changed. */
  subscribeConfig(subscriber: (config: StoredConfig) => void): void {
    handleStorageChange("config", (change) => {
      subscriber(change.newValue as StoredConfig);
    });
  }

  saveConfig(config: StoredConfig): Promise<void> {
    console.debug("config saved");
    return setStorage("config", config);
  }

  openOptionsPage(): Promise<void> {
    return chrome.runtime.openOptionsPage();
  }

  versionInfo(): VersionInfo {
    const manifest = extensionManifest();
    return {
      version: manifest.version,
    };
  }

  /** This function is and only should be called in options page */
  async japaneseTTSVoices(): Promise<TTSVoice[]> {
    return japaneseTtsVoices();
  }

  playTTS(req: TTSRequest) {
    if (this.page) {
      return this.page.playTTS(req);
    } else {
      return sendDesktopExtensionMessage("DesktopPlatform.playTTS", req);
    }
  }

  readonly chromeTranslatorAvailability = chromeTranslatorAvailability;
  readonly downloadChromeTranslator = downloadChromeTranslator;

  /** Translation is always done in background. */
  translate(text: string) {
    if (this.background) {
      return this.background.translate(text);
    } else {
      return sendDesktopExtensionMessage("DesktopPlatform.translate", text);
    }
  }

  openExternalLink(url: string): void {
    window.open(url, "_blank")?.focus();
  }

  migrateConfig(): Promise<StoredConfig> {
    if (this.page) {
      return this.page.migrateConfig();
    } else {
      return sendDesktopExtensionMessage("DesktopPlatform.migrateConfig", undefined);
    }
  }
}
