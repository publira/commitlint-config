import type { UserConfig } from "@commitlint/types";
import headerCjk from "@publira/commitlint-plugin-header-cjk";

/** The shareable preset: Conventional Commits plus the Publira rules. */
const preset: UserConfig = {
  extends: ["@commitlint/config-conventional"],
  helpUrl:
    "https://github.com/publira/commitlint-config/tree/main/packages/commitlint-config#readme",
  // commitlint would look up a plugin name from its own location, where pnpm's
  // isolated node_modules hides the preset's dependencies. Pass the object.
  plugins: [headerCjk],
  rules: {
    // A squash merge turns the pull request description, which is not wrapped,
    // into the commit message.
    "body-max-line-length": [0],
    "footer-max-line-length": [0],
    "publira/header-cjk": [2, "never"],
  },
};

export default preset;
