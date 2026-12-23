<script lang="ts">
  import type { AppCtx, DesktopCtx } from "@/features/ctx";
  import Utils from "@/features/utils";
  import type { ChromeTranslatorAvailability } from "@/platform/desktop";
  import GroupedOptions from "../GroupedOptions.svelte";
  import OptionButton from "../items/OptionButton.svelte";

  export let ctx: AppCtx<DesktopCtx>;

  let availability: ChromeTranslatorAvailability | "loading" = "loading";
  let downloadProgress: number | null = null;
  let downloadError = "";

  $: downloadEnabled =
    downloadProgress === null &&
    (availability === "downloadable" || downloadError !== "");

  async function updateAvailability() {
    availability = await ctx.platform.chromeTranslatorAvailability();
  }

  /** Must be called on user activation to start model download. */
  async function download() {
    downloadError = "";
    downloadProgress = 0;
    try {
      await ctx.platform.downloadChromeTranslator((progress) => {
        downloadProgress = progress;
      });
    } catch (err) {
      downloadError = Utils.getErrorMessage(err);
    } finally {
      downloadProgress = null;
      await updateAvailability();
    }
  }

  void updateAvailability();
</script>

<GroupedOptions title="Translation">
  <OptionButton
    title="Chrome built-in translation"
    buttonText="Download"
    buttonDisabled={!downloadEnabled}
    onClicked={() => {
      void download();
    }}
  >
    {#if downloadError !== ""}
      <span class="warning">Download failed: {downloadError}</span>
    {:else if downloadProgress !== null}
      Downloading... {Math.round(downloadProgress * 100)}%
    {:else if availability === "loading"}
      Loading...
    {:else if availability === "unsupported"}
      This feature requires Chrome 138 or later
    {:else if availability === "unavailable"}
      Chrome's built-in translation feature is not available on this device
    {:else if availability === "downloadable"}
      <b>Download required</b>
    {:else if availability === "downloading"}
      Downloading...
    {:else}
      <span class="success">Ready to use</span>
    {/if}
  </OptionButton>
</GroupedOptions>
