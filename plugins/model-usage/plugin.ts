// The maker of the core's names: each is `fbraza.modelusage.<short>`. A module of its own that imports nothing of the
// plugin's, so every file declaring a name imports it without a cycle, and the contract another repository copies
// brings only this and the contract along.

import { plugin } from "@earendil-works/pi-roam/v1";

export const modelUsagePlugin = plugin("fbraza.modelusage");
