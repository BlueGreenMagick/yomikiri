<script lang="ts">
  import { PLATFORM } from "consts";
  import type { AndroidCtx, AppCtx, DesktopCtx, IosAppCtx } from "../ctx";
  import GroupAbout from "./groups/GroupAbout.svelte";
  import GroupAnki from "./groups/GroupAnki.svelte";
  import GroupAppearance from "./groups/GroupAppearance.svelte";
  import GroupAppleTranslation from "./groups/GroupAppleTranslation.svelte";
  import GroupChromeTranslation from "./groups/GroupChromeTranslation.svelte";
  import GroupDictionary from "./groups/GroupDictionary.svelte";

  export let ctx: AppCtx<DesktopCtx | IosAppCtx | AndroidCtx>;
</script>

<div>
  <GroupAppearance {ctx} />
  <GroupAnki {ctx} />
  {#if ctx.platformType === "desktop" || ctx.platformType === "iosapp"}
    <GroupDictionary {ctx} />
  {/if}
  {#if ctx.platformType === "desktop" && PLATFORM === "chrome"}
    <GroupChromeTranslation {ctx} />
  {/if}
  {#if ctx.platformType === "iosapp"}
    <GroupAppleTranslation />
  {/if}
  <GroupAbout {ctx} />
</div>
