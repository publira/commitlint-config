import { parse } from "@commitlint/parse";
import plugin, {
  redactSessionLinks,
} from "@publira/commitlint-plugin-agent-attribution";
import { describe, expect, test } from "vitest";

const SESSION = "https://claude.ai/code/session_0123abcDEF";
const GENERATED =
  "🤖 Generated with [Claude Code](https://claude.com/claude-code)";
const SCISSORS = "# ------------------------ >8 ------------------------";
const DISCLOSURE = "Assisted-by: Claude Code:claude-opus-5-6";

/** Checks a message with these lines after the title. */
const check = async (...body: string[]) => {
  const rule = plugin.rules["publira/agent-attribution"];
  return await rule?.(
    await parse(["feat: add a page", "", ...body, ""].join("\n"))
  );
};

const PASSED = [true, expect.any(String)];
const failed = (...problems: string[]) => [
  false,
  `message ${problems.join(", ")}; remove it and disclose the agent only with "Assisted-by: <agent>:<model-id>"`,
];
const LINKS = "must not link to an agent session";
const IS_GENERATED = "must not have a generated-by footer for an AI agent";

const AGENTS = [
  "Claude <noreply@anthropic.com>",
  "Claude Code <claude@example.com>",
  "Claude Opus 5.5 <noreply@anthropic.com>",
  "Claude Opus 5.6 (1M context) <claude@example.com>",
  "Claude 4.5 <claude@example.com>",
  "claude[bot] <209825114+claude[bot]@users.noreply.github.com>",
  "Codex <codex@openai.com>",
  "Copilot <198982749+Copilot@users.noreply.github.com>",
  "Cursor <cursoragent@cursor.com>",
  "Cursor Agent <cursoragent@cursor.com>",
  "gemini-code-assist[bot] <bot@example.com>",
  "devin-ai-integration[bot] <bot@example.com>",
  "aider (gpt-5) <noreply@aider.chat>",
  "opencode <noreply@opencode.ai>",
  "ChatGPT",
];

const PEOPLE = [
  "Claude Monet <claude@example.com>",
  "Claude <claude@example.com>",
  "Claude 3rd <claude-1987@example.com>",
  "Devin Smith <devin@example.com>",
  "Gemini Jones <gemini@example.com>",
  "Jane Doe <jane@anthropic.com>",
  "John Doe <john@openai.com>",
  "Ada Lovelace <ada@cursor.com>",
  "Jane Doe <jane@codex.example>",
  "Jane Doe <jane.noreply@anthropic.com>",
  "renovate[bot] <29139614+renovate[bot]@users.noreply.github.com>",
];

describe.each(["Co-authored-by", "Signed-off-by"])("%s", (key) => {
  test.each(AGENTS)("rejects %s", async (agent) => {
    const name = agent.replace(/ <.*/u, "");
    expect(await check(`${key}: ${agent}`)).toEqual(
      failed(`must not name an AI agent in ${key}, found "${name}"`)
    );
  });

  test.each(PEOPLE)("accepts %s", async (person) => {
    expect(await check(`${key}: ${person}`, DISCLOSURE)).toEqual(PASSED);
  });

  test.each([key.toLowerCase(), key.toUpperCase()])(
    "is found among people when written as %s",
    async (written) => {
      expect(
        await check(
          "Body.",
          "",
          `${key}: Jane Doe <jane@example.com>`,
          `${written} : Claude <noreply@anthropic.com>`,
          DISCLOSURE
        )
      ).toEqual(failed(`must not name an AI agent in ${key}, found "Claude"`));
    }
  );
});

describe("session links", () => {
  test.each([
    ["a Claude-Session trailer", [`Claude-Session: ${SESSION}`]],
    ["a mixed-case key", [`claude-SESSION: ${SESSION}`]],
    ["a session ID", ["Claude-Session: 0123"]],
    ["an empty session", ["Claude-Session:"]],
    ["another trailer", ["Amp-Thread-ID: https://ampcode.com/threads/T-1"]],
    ["a line above the trailers", ["Body.", "", SESSION, "", DISCLOSURE]],
    ["the last line", [DISCLOSURE, "", SESSION]],
    ["a labeled line", ["Link to Devin run: https://app.devin.ai/sessions/1"]],
    ["a Markdown link", [`[View session](${SESSION})`]],
  ])("rejects %s without showing the link", async (_, body) => {
    expect(await check(...body)).toEqual(failed(LINKS));
  });

  test("accepts links to other pages", async () => {
    expect(
      await check(
        "See: https://claude.ai/code",
        "Link: https://chatgpt.com/codex/cloud/settings/general"
      )
    ).toEqual(PASSED);
  });

  test.each([
    "https://example.com/docs/claude.ai/code/session-format",
    "https://notclaude.ai/code/session_1",
    "https://docs.claude.ai/code/session_1",
    "not-claude.ai/code/session_1",
  ])("do not include %s", async (url) => {
    expect(await check(`Refs: ${url}`)).toEqual(PASSED);
    expect(redactSessionLinks(url)).toBe(url);
  });

  test.each([
    "claude.ai/code/session_1",
    "http://www.claude.ai/code/session_1",
    "<https://claude.ai/code/session_1>",
  ])("include %s", async (url) => {
    expect(await check(`Refs: ${url}`)).toEqual(failed(LINKS));
    expect(redactSessionLinks(url)).not.toContain("session_1");
  });

  test("are removed from a text", () => {
    expect(
      redactSessionLinks(
        `See ${SESSION}.\nClaude-Session: 0123\n\u001B[1m${SESSION}\u001B[22m`
      )
    ).toBe(
      "See [session link removed]\nClaude-Session: [session link removed]\n\u001B[1m[session link removed]\u001B[22m"
    );
    const other = `${GENERATED}\nSee https://claude.ai/code\n${DISCLOSURE}`;
    expect(redactSessionLinks(other)).toBe(other);
  });
});

describe("generated-by footers", () => {
  test.each([
    ["the last line", ["Body.", "", GENERATED]],
    ["a line above the trailers", ["Body.", "", GENERATED, "", DISCLOSURE]],
    ["a line next to other trailers", [GENERATED, DISCLOSURE]],
    ["a line next to a sign-off", [GENERATED, "Signed-off-by: Jane Doe"]],
    [
      "a line above the co-authors that GitHub adds",
      [GENERATED, "", "---------", "", "Co-authored-by: Jane <j@example.com>"],
    ],
    ["plain text", ["Generated with Claude Code"]],
    ["another agent", ["Made with [Cursor](https://cursor.com)"]],
    ["emphasis", ["_Generated by GitHub Copilot._"]],
    ["a trailer", ["Generated-by: Claude Code"]],
    ["a trailer of another agent", ["Made-with: Cursor"]],
  ])("rejects %s", async (_, body) => {
    expect(await check(...body)).toEqual(failed(IS_GENERATED));
  });

  test.each([
    [
      "other generators",
      ["Generated with protoc-gen-go", "", "Generated-by: buf"],
    ],
    ["people", ["Written by Claude", "", "Created-by: Devin"]],
    ["prose", ["Generated with Claude Code, then edited by hand."]],
  ])("accepts %s", async (_, body) => {
    expect(await check(...body)).toEqual(PASSED);
  });
});

describe("quoted examples", () => {
  const EXAMPLE = [
    GENERATED,
    "",
    "Co-Authored-By: Claude <noreply@anthropic.com>",
    `Claude-Session: ${SESSION}`,
  ];

  test.each([
    ["in the body", ["Reject these:", "", ...EXAMPLE, "", "They are noise."]],
    ["in a code block", ["```text", ...EXAMPLE, "```"]],
    ["in an indented block", EXAMPLE.map((line) => `    ${line}`)],
    ["in a quote", EXAMPLE.map((line) => `> ${line}`)],
    ["in a comment", EXAMPLE.map((line) => `# ${line}`)],
    ["below the scissors line", [SCISSORS, ...EXAMPLE]],
  ])("are accepted %s", async (_, body) => {
    expect(await check(...body)).toEqual(PASSED);
    if (!body.includes(SCISSORS)) {
      expect(await check(...body, "", DISCLOSURE)).toEqual(PASSED);
    }
  });
});

test("accepts code blocks next to or with a sign-off", async () => {
  const agent = "Signed-off-by: Claude Code <noreply@anthropic.com>";
  expect(await check("```text", agent, "```")).toEqual(PASSED);
  expect(
    await check("```", GENERATED, "```", "Signed-off-by: Jane Doe")
  ).toEqual(PASSED);
  expect(await check("```", "", agent)).toEqual(
    failed('must not name an AI agent in Signed-off-by, found "Claude Code"')
  );
});

test("reports every problem", async () => {
  expect(
    await check(
      GENERATED,
      "",
      "Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>",
      `Claude-Session: ${SESSION}`
    )
  ).toEqual(
    failed(
      'must not name an AI agent in Co-authored-by, found "Claude Opus 5"',
      LINKS,
      IS_GENERATED
    )
  );
});
