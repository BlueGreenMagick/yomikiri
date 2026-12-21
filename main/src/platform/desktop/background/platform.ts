import type { LazyAsync } from "@/features/utils";
import { getTranslation } from "@/platform/shared/translate";
import type { TranslateResult } from "@/platform/types";
import { PLATFORM } from "consts";
import type { Database } from "./db";
import { translateInOffscreen } from "./offscreen";

export class DesktopPlatformBackground {
  constructor(public readonly db: LazyAsync<Database>) {}

  /**
   * In Chrome, tries Chrome built-in translator first.
   * Falls back to Google Translate if it is not available or fails.
   */
  async translate(text: string): Promise<TranslateResult> {
    if (PLATFORM === "chrome") {
      try {
        const translated = await translateInOffscreen(text);
        return { translated };
      } catch (err) {
        console.warn(
          "Chrome built-in translation failed. Falling back to Google Translate.",
          err,
        );
      }
    }
    return await getTranslation(text);
  }
}
