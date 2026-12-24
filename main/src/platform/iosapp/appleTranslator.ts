/**
 * Apple Translation framework (ja -> en), available on iOS 26+.
 */

import { sendMessage } from "./messaging";

export type AppleTranslatorAvailability =
  | "unsupported"
  | "unavailable"
  | "downloadable"
  | "available";

export async function appleTranslatorAvailability(): Promise<AppleTranslatorAvailability> {
  return await sendMessage("appleTranslatorAvailability", null);
}

/**
 * Shows the system sheet to download translation models.
 * Can only be called in options page.
 */
export async function downloadAppleTranslator(): Promise<void> {
  await sendMessage("appleTranslatorDownload", null);
}
