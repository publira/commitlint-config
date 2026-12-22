import { parse } from "@commitlint/parse";
import plugin from "@publira/commitlint-plugin-assisted-by-format";
import { expect, test } from "vitest";

const check = async (...trailers: string[]) => {
  const rule = plugin.rules["publira/assisted-by-format"];
  const message = ["feat: add a page", "", "Body.", "", ...trailers, ""];
  return await rule?.(await parse(message.join("\n")));
};

test.each([
  ["no disclosure", []],
  ["other trailers", ["Co-authored-by: Jane Doe <jane@example.com>"]],
  ["an agent with a model", ["Assisted-by: Claude Code:claude-opus-5-6"]],
  ["an agent alone", ["Assisted-by: Codex CLI"]],
  ["a mixed-case key", ["assisted-BY: Codex CLI:gpt-6"]],
  ["an unknown agent and model", ["Assisted-by: Some Tool:any/model@2030"]],
  ["a model ID with a colon", ["Assisted-by: Tool:llama3:8b"]],
  ["a model ID with brackets", ["Assisted-by: Claude Code:claude-opus-5[1m]"]],
  [
    "several agents",
    ["Assisted-by: Claude Code:claude-opus-5-6", "Assisted-by: Codex CLI"],
  ],
])("accepts %s", async (_, trailers) => {
  expect(await check(...trailers)).toEqual([true, expect.any(String)]);
});

test.each([
  ["an empty value", "Assisted-by:", "must not be empty"],
  ["an empty agent", "Assisted-by: :gpt-6", "must name the agent"],
  ["a colon alone", "Assisted-by: :", "must name the agent"],
  ["an empty model", "Assisted-by: Codex CLI:", "must have a model ID"],
  ["a mixed-case key", "ASSISTED-BY: Codex CLI:", "must have a model ID"],
  ["a marketing name", "Assisted-by: Claude Code:Claude Opus 5", "spaces"],
  ["a space after the colon", "Assisted-by: Codex CLI: gpt-6", "spaces"],
  ["a space before the colon", "Assisted-by: Codex CLI :gpt-6", "spaces"],
  [
    "an address",
    "Assisted-by: Claude <noreply@anthropic.com>",
    "angle brackets",
  ],
  ["a placeholder", "Assisted-by: <agent>:<model-id>", "angle brackets"],
])("rejects %s", async (_, trailer, problem) => {
  expect(await check(trailer)).toEqual([
    false,
    expect.stringMatching(
      new RegExp(`${problem}.*; write "Assisted-by: <agent>:<model-id>"`, "u")
    ),
  ]);
});

test.each([
  ["the same trailer", "Codex CLI:gpt-6", "Codex CLI:gpt-6"],
  ["another model", "Codex CLI:gpt-6", "Codex CLI:gpt-6.2"],
  ["no model", "Codex CLI:gpt-6", "Codex CLI"],
  ["another spelling", "Codex CLI:gpt-6", "codex  cli:gpt-6"],
])("rejects a second trailer with %s", async (_, first, second) => {
  expect(
    await check(`Assisted-by: ${first}`, `Assisted-by: ${second}`)
  ).toEqual([
    false,
    'Assisted-by must name each agent once, found "Codex CLI" more than once; keep one trailer for it',
  ]);
});

test("ignores a trailer that is quoted in the body", async () => {
  expect(
    await check("Assisted-by: Codex CLI:", "", "Assisted-by: Codex CLI")
  ).toEqual([true, expect.any(String)]);
});
