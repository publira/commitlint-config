import type { Plugin, SyncRule } from "@commitlint/types";

/**
 * Runs of Chinese, Japanese and Korean text. The ranges add the punctuation,
 * enclosed, compatibility and full-width forms that Unicode assigns to no
 * single script.
 */
const CJK =
  /[\p{Script=Bopomofo}\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\u3000-\u33FF\uFE30-\uFE4F\uFF00-\uFFEF]+/u;

const headerCjk: SyncRule = ({ header }, when = "never") => {
  const found = header?.match(CJK)?.[0];
  if (when === "always") {
    return [found !== undefined, "header must contain CJK characters"];
  }
  return [
    found === undefined,
    `header must not contain CJK characters, found "${found}"; write the header in English`,
  ];
};

/** A commitlint plugin object, to be listed as is under `plugins`. */
const plugin: Plugin = {
  rules: { "publira/header-cjk": headerCjk },
};

export default plugin;
