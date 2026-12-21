/**
 * Offscreen document for Chrome.
 *
 * Runs Chrome built-in Translator API, which is not available in background service worker.
 * Closes itself after a period of inactivity.
 */

import { ExtensionMessageListener } from "@/features/extension/message";
import { translateWithChromeTranslator } from "@/platform/desktop/chromeTranslator";
import type { DesktopOffscreenMessage } from "@/platform/desktop/message";

const INACTIVITY_TIMEOUT_MS = 60 * 1000;

let runningRequests = 0;
let closeTimeout: number | null = null;

function onRequestStart() {
  runningRequests += 1;
  if (closeTimeout !== null) {
    clearTimeout(closeTimeout);
    closeTimeout = null;
  }
}

function onRequestEnd() {
  runningRequests -= 1;
  scheduleClose();
}

function scheduleClose() {
  if (runningRequests > 0) return;
  closeTimeout = window.setTimeout(() => {
    window.close();
  }, INACTIVITY_TIMEOUT_MS);
}

ExtensionMessageListener.init<DesktopOffscreenMessage>()
  .on("DesktopOffscreen.translate", async (text) => {
    onRequestStart();
    try {
      return await translateWithChromeTranslator(text);
    } finally {
      onRequestEnd();
    }
  })
  .done()
  .verify();

scheduleClose();
