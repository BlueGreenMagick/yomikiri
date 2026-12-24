<script lang="ts">
  import Utils from "@/features/utils";
  import {
    type AppleTranslatorAvailability,
    appleTranslatorAvailability,
    downloadAppleTranslator,
  } from "@/platform/iosapp";
  import GroupedOptions from "../GroupedOptions.svelte";
  import OptionButton from "../items/OptionButton.svelte";

  let availability: AppleTranslatorAvailability | "loading" = "loading";
  let downloading = false;
  let downloadError = "";

  $: downloadEnabled = !downloading &&
    (availability === "downloadable" || downloadError !== "");

  async function updateAvailability() {
    availability = await appleTranslatorAvailability();
  }

  async function download() {
    downloadError = "";
    downloading = true;
    try {
      await downloadAppleTranslator();
    } catch (err) {
      downloadError = Utils.getErrorMessage(err);
    } finally {
      downloading = false;
      await updateAvailability();
    }
  }

  void updateAvailability();
</script>

<GroupedOptions title="Translation">
  <OptionButton
    title="Apple's on-device translation"
    buttonText="Download"
    buttonDisabled={!downloadEnabled}
    onClicked={() => {
      void download();
    }}
  >
    {#if downloadError !== ""}
      <span class="warning">Download failed: {downloadError}</span>
    {:else if downloading}
      Downloading...
    {:else if availability === "loading"}
      Loading...
    {:else if availability === "unsupported"}
      This feature requires iOS 26 or later
    {:else if availability === "unavailable"}
      This feature is not available on this device
    {:else if availability === "downloadable"}
      <b>Download required</b>
    {:else}
      <span class="success">Ready to use</span>
    {/if}
  </OptionButton>
</GroupedOptions>
