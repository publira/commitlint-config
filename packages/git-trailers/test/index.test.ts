import { execFileSync } from "node:child_process";
import { devNull } from "node:os";

import { parseMessage } from "@publira/git-trailers";
import { describe, expect, test } from "vitest";

const SCISSORS = "# ------------------------ >8 ------------------------";

/** The output of Git itself, without any configuration. */
const interpretTrailers = (message: string) =>
  execFileSync("git", ["interpret-trailers", "--parse", "--no-divider"], {
    encoding: "utf-8",
    env: {
      ...process.env,
      GIT_CONFIG_GLOBAL: devNull,
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_DIR: devNull,
    },
    input: message,
  });

const print = (message: string) =>
  parseMessage(message)
    .trailers.map(({ key, value }) => `${key}: ${value}\n`)
    .join("");

const lines = (...text: string[]) => `${text.join("\n")}\n`;

const BOTH = ["Assisted-by: Codex CLI", "Co-authored-by: A <a@example.com>"];

/** Each message with the number of trailers that Git finds. */
const MESSAGES: [name: string, count: number, message: string][] = [
  ["a title alone", 0, "feat: add a page"],
  ["a title that looks like a trailer", 0, "Assisted-by: Codex CLI"],
  ["one trailer", 1, lines("feat: a", "", "Assisted-by: Codex CLI")],
  ["no final line feed", 2, lines("feat: a", "", ...BOTH).trimEnd()],
  ["several trailers", 2, lines("feat: a", "", ...BOTH)],
  ["a multiline body", 2, lines("feat: a", "", "One", "two.", "", ...BOTH)],
  ["trailers above the last paragraph", 1, lines("a", "", "A: 1", "", "B: 2")],
  ["trailers above prose", 0, lines("feat: a", "", ...BOTH, "", "The end.")],
  ["prose next to the trailers", 0, lines("feat: a", "", "Prose", ...BOTH)],
  ["mixed-case keys", 1, lines("feat: a", "", "aSSISTED-bY: Codex CLI")],
  ["a space before the colon", 1, lines("feat: a", "", "Assisted-by : Codex")],
  ["no space after the colon", 1, lines("feat: a", "", "Assisted-by:Codex")],
  ["an empty value", 1, lines("feat: a", "", "Assisted-by:")],
  ["a key with a space", 0, lines("feat: a", "", "Assisted by: Codex")],
  ["an indented trailer", 0, lines("feat: a", "", "    Assisted-by: Codex")],
  ["a no-break space in a key", 0, lines("feat: a", "", "Key\u00A0: value")],
  ["a no-break space in a value", 1, lines("feat: a", "", "Key: \u00A0value")],
  [
    "a folded value",
    2,
    lines("feat: a", "", "A: one", "  two", "\tb: 3", "C: 4"),
  ],
  ["a sign-off next to prose", 1, lines("a", "", "Prose", "Signed-off-by: A")],
  [
    "a sign-off next to too much prose",
    0,
    lines("a", "", "1", "2", "3", "4", "Signed-off-by: A"),
  ],
  [
    "a cherry-pick line",
    1,
    lines("a", "", "A: 1", "(cherry picked from commit 772c6b4)"),
  ],
  ["comments", 2, lines("a", "", "A: 1", "# B: 2", "C: 3", "", "# Comment")],
  ["a comment in a folded value", 0, lines("a", "", "A: 1", "# B: 2", "  3")],
  ["a comment above the title", 1, lines("# Comment", "a", "", "A: 1")],
  ["a scissors line", 1, lines("a", "", "A: 1", SCISSORS, "diff", "", "B: 2")],
  ["a scissors line at the top", 0, lines(SCISSORS, "a", "", "A: 1")],
  ["a divider line", 1, lines("feat: a", "", "---", "", "A: 1")],
  [
    "old-style conflicts",
    1,
    lines("a", "", "A: 1", "", "Conflicts:", "\tb.ts"),
  ],
  ["CRLF", 2, lines("a", "", "One", "", ...BOTH).replaceAll("\n", "\r\n")],
  ["CRLF in a folded value", 1, "a\r\n\r\nA: one\r\n  two\r\n"],
  ["CRLF with comments", 1, "a\r\n\r\nA: 1\r\n\r\n# Comment\r\n"],
  [
    "LF comments that Git adds to a CRLF message",
    1,
    `a\r\n\r\nA: 1\r\n\n# Comment\n${SCISSORS}\ndiff\n\nB: 2\n`,
  ],
  ["empty lines alone", 0, "\n\n"],
];

test.each(MESSAGES)("reads %s as Git does", (_, count, message) => {
  expect(parseMessage(message).trailers).toHaveLength(count);
  expect(print(message)).toBe(interpretTrailers(message));
});

describe(parseMessage, () => {
  test("unfolds values and keeps the keys as written", () => {
    expect(
      parseMessage(lines("a", "", "aSSISTED-bY : Codex", "  CLI:gpt-6 "))
        .trailers
    ).toEqual([{ key: "aSSISTED-bY", value: "Codex CLI:gpt-6" }]);
  });

  test("returns the lines that are not trailers without comments", () => {
    expect(
      parseMessage(
        lines("a", "", "Body", "# Comment", "", "  Prose", "Signed-off-by: A")
      )
    ).toEqual({
      body: ["", "Body", ""],
      other: ["  Prose"],
      trailers: [{ key: "Signed-off-by", value: "A" }],
    });
  });

  test.each([
    ["backticks", "```text", "```"],
    ["tildes", "~~~", "~~~~"],
    ["CRLF", "```\r", "```\r"],
  ])("leaves out a code block with %s", (_, open, close) => {
    const code = [open, "Signed-off-by: A", "Prose", close];
    expect(parseMessage(lines("a", "", ...code)).trailers).toEqual([]);
    expect(
      parseMessage(lines("a", "", ...code, "Signed-off-by: B"))
    ).toMatchObject({
      other: [],
      trailers: [{ key: "Signed-off-by", value: "B" }],
    });
  });

  test.each([
    ["is never closed", "```"],
    ["is closed by a shorter fence", "````\ncode\n```"],
    ["is closed by another fence", "```\ncode\n~~~"],
    ["is inline code", "```code``` and\n```"],
  ])("keeps the trailers below a code block that %s", (_, code) => {
    expect(
      parseMessage(lines("a", "", code, "", "Signed-off-by: A")).trailers
    ).toHaveLength(1);
  });

  // Older versions of Git return the trailer `https: //example.com`.
  test("does not take a URL for a trailer", () => {
    expect(parseMessage(lines("a", "", "https://example.com"))).toEqual({
      body: ["", "https://example.com"],
      other: [],
      trailers: [],
    });
  });
});
