import { parse } from "@commitlint/parse";
import type { RuleConfigCondition } from "@commitlint/types";
import plugin from "@publira/commitlint-plugin-header-cjk";
import { expect, test } from "vitest";

const check = async (message: string, when?: RuleConfigCondition) => {
  const rule = plugin.rules["publira/header-cjk"];
  return await rule?.(await parse(message), when);
};

test.each([
  ["Han", "docs: update the 漫画 guide", "漫画"],
  ["Hiragana", "docs: explain ふりがな", "ふりがな"],
  ["Katakana", "docs: explain ルビー", "ルビー"],
  ["half-width Katakana", "docs: explain ﾙﾋﾞ", "ﾙﾋﾞ"],
  ["Hangul", "docs: add 한국어", "한국어"],
  ["Bopomofo", "docs: explain ㄅㄆ", "ㄅㄆ"],
  ["CJK punctuation", "docs: quote「this」", "「"],
  ["a full-width colon", "docs： update the guide", "："],
  ["the scope", "docs(漫画): update the guide", "漫画"],
])("rejects %s", async (_, message, found) => {
  expect(await check(message)).toEqual([
    false,
    `header must not contain CJK characters, found "${found}"; write the header in English`,
  ]);
});

test.each([
  ["ascii", "feat(viewer): add page spread toggle"],
  ["other non-ASCII text", "fix(api): don’t drop “café” · 10 µs → 5 µs 🎉"],
  ["CJK text in the body", "docs: update the guide\n\n漫画のガイドを更新"],
])("accepts %s", async (_, message) => {
  expect(await check(message)).toEqual([true, expect.any(String)]);
});

test("`always` inverts the rule", async () => {
  expect(await check("docs: 漫画", "always")).toEqual([
    true,
    expect.any(String),
  ]);
  expect(await check("docs: comics", "always")).toEqual([
    false,
    "header must contain CJK characters",
  ]);
});
