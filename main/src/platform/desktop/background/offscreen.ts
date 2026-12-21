/**
 * Offscreen document is used to run Chrome built-in Translator API,
 * which is not available in background service worker.
 *
 * The offscreen document closes itself after a period of inactivity.
 * Only available in Chrome.
 */

import { YomikiriError } from "@/features/error";
import { handleResponseMessage, type ResponseMessage } from "@/features/utils";
import type { DesktopOffscreenMessage } from "../message";

const OFFSCREEN_DOCUMENT_PATH = "res/offscreen.html";

let ensuring: Promise<void> | null = null;

/** Create offscreen document if it does not exist. */
function ensureOffscreenDocument(): Promise<void> {
  ensuring ??= (async () => {
    if (!(await chrome.offscreen.hasDocument())) {
      await chrome.offscreen.createDocument({
        url: OFFSCREEN_DOCUMENT_PATH,
        reasons: [chrome.offscreen.Reason.DOM_SCRAPING],
        justification: "Translate Japanese text using Chrome built-in Translator API",
      });
    }
  })().finally(() => {
    ensuring = null;
  });
  return ensuring;
}

async function sendTranslateMessage(text: string): Promise<string> {
  const message: Omit<DesktopOffscreenMessage, "response"> = {
    key: "DesktopOffscreen.translate",
    request: text,
  };
  const resp = await chrome.runtime.sendMessage<
    typeof message,
    ResponseMessage<DesktopOffscreenMessage["response"]> | undefined
  >(message);
  if (resp === undefined) {
    throw new YomikiriError("Offscreen document did not respond");
  }
  return handleResponseMessage(resp);
}

/** Translate with Chrome built-in Translator API in offscreen document. */
export async function translateInOffscreen(text: string): Promise<string> {
  await ensureOffscreenDocument();
  try {
    return await sendTranslateMessage(text);
  } catch (err) {
    // The offscreen document may have closed itself before receiving the message.
    if (await chrome.offscreen.hasDocument()) {
      throw err;
    }
    await ensureOffscreenDocument();
    return await sendTranslateMessage(text);
  }
}
