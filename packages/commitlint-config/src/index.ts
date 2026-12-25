import { fileURLToPath } from "node:url";

import type { UserConfig } from "@commitlint/types";
import agentAttribution from "@publira/commitlint-plugin-agent-attribution";
import agentDisclosure from "@publira/commitlint-plugin-agent-disclosure";
import assistedByFormat from "@publira/commitlint-plugin-assisted-by-format";
import headerCjk from "@publira/commitlint-plugin-header-cjk";

/** The shareable preset: Conventional Commits plus the Publira rules. */
const preset: UserConfig = {
  extends: ["@commitlint/config-conventional"],
  // commitlint would look up a relative path from the consumer's configuration.
  // Resolve the path only when it is read, because the lookup fails in a bundle
  // that runs without the preset in a reachable node_modules.
  get formatter() {
    // The commitlint CLI does not accept a file URL.
    return fileURLToPath(
      import.meta.resolve("@publira/commitlint-config/formatter")
    );
  },
  helpUrl:
    "https://github.com/publira/commitlint-config/tree/main/packages/commitlint-config#readme",
  // commitlint would look up a plugin name from its own location, where pnpm's
  // isolated node_modules hides the preset's dependencies. Pass the object.
  plugins: [agentAttribution, agentDisclosure, assistedByFormat, headerCjk],
  rules: {
    // A squash merge turns the pull request description, which is not wrapped,
    // into the commit message.
    "body-max-line-length": [0],
    "footer-max-line-length": [0],
    "publira/agent-attribution": [2, "never"],
    "publira/agent-disclosure": [2, "always"],
    "publira/assisted-by-format": [2, "always"],
    "publira/header-cjk": [2, "never"],
  },
};

export default preset;
