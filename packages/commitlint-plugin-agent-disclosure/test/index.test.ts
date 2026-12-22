import { parse } from "@commitlint/parse";
import plugin from "@publira/commitlint-plugin-agent-disclosure";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const SESSION = "01a29dd5-cd83-7a73-a4af-9018bd2fc830";

// The tests may run inside an agent themselves.
beforeEach(() => {
  for (const name of [
    "CLAUDE_CODE_SESSION_ID",
    "CODEX_THREAD_ID",
    "CURSOR_AGENT",
    "GROK_AGENT",
  ]) {
    vi.stubEnv(name, undefined);
  }
  vi.stubEnv("PUBLIRA_LOCAL_COMMIT", "1");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

const check = async (env: NodeJS.ProcessEnv, ...trailers: string[]) => {
  for (const [name, value] of Object.entries(env)) {
    vi.stubEnv(name, value);
  }
  const rule = plugin.rules["publira/agent-disclosure"];
  const message = ["feat: add a page", "", "Body.", "", ...trailers, ""];
  const [valid, problem] =
    (await rule?.(await parse(message.join("\n")))) ?? [];
  return { problem, valid };
};

describe.each([
  {
    env: { CLAUDE_CODE_SESSION_ID: SESSION },
    name: "Claude Code",
    names: ["Claude Code", "claude  code"],
    other: "Codex CLI",
  },
  {
    env: { CODEX_THREAD_ID: SESSION },
    name: "Codex CLI",
    names: ["Codex CLI", "Codex"],
    other: "Claude Code",
  },
  {
    env: { GROK_AGENT: "1" },
    name: "Grok Build",
    names: ["Grok Build", "Grok Build CLI", "Grok"],
    other: "Agents Window",
  },
  {
    env: { CURSOR_AGENT: "1" },
    name: "Agents Window",
    names: ["Agents Window", "Cursor", "Cursor CLI", "Grok Build"],
    other: "Codex CLI",
  },
])("a commit by $name", ({ env, name, names, other }) => {
  test.each(names)("accepts %s", async (disclosed) => {
    expect(await check(env, `Assisted-by: ${disclosed}`)).toMatchObject({
      valid: true,
    });
    expect(
      await check(
        env,
        `Assisted-by: ${other}:some-model`,
        `assisted-BY: ${disclosed}:some-model`
      )
    ).toMatchObject({ valid: true });
  });

  test.each([
    ["no trailer", []],
    ["another agent", [`Assisted-by: ${other}:some-model`]],
    ["another trailer", [`Reviewed-by: ${name}`]],
    ["a longer name", [`Assisted-by: ${name} Helper:some-model`]],
    ["the agent as the model", [`Assisted-by: Tool:${name}`]],
  ])("rejects %s", async (_, trailers) => {
    const { problem, valid } = await check(env, ...trailers);
    expect(valid).toBe(false);
    expect(problem).toContain(`must disclose ${name}, which runs this commit`);
    expect(problem).toContain(`--trailer "Assisted-by: ${name}:<model-id>"`);
    expect(problem).not.toContain(SESSION);
  });

  test.each([undefined, "", "0"])(
    "accepts no trailer when the local mode is %j",
    async (mode) => {
      vi.stubEnv("PUBLIRA_LOCAL_COMMIT", mode);
      expect(await check(env)).toMatchObject({ valid: true });
    }
  );
});

test("does not count a disclosure that the body quotes", async () => {
  vi.stubEnv("CODEX_THREAD_ID", SESSION);
  expect(
    await check({}, "Assisted-by: Codex CLI:gpt-6", "", "This is the end.")
  ).toMatchObject({ valid: false });
});

describe("with the markers of several agents", () => {
  // What Codex CLI passes on when Claude Code starts it.
  const env = { CLAUDE_CODE_SESSION_ID: SESSION, CODEX_THREAD_ID: SESSION };

  test.each(["Claude Code", "Codex CLI"])("accepts %s", async (name) => {
    expect(await check(env, `Assisted-by: ${name}`)).toMatchObject({
      valid: true,
    });
  });

  test("asks for one of them without choosing", async () => {
    const { problem, valid } = await check(env, "Assisted-by: Grok Build");
    expect(valid).toBe(false);
    expect(problem).toContain("the markers of Claude Code and Codex CLI");
    expect(problem).toContain(
      'the one that applies: --trailer "Assisted-by: Claude Code:<model-id>" or --trailer "Assisted-by: Codex CLI:<model-id>"'
    );
    expect(problem).not.toContain("must disclose Claude Code");
  });
});

test.each([
  ["a shell without markers", {}],
  ["empty markers", { CLAUDE_CODE_SESSION_ID: "", CODEX_THREAD_ID: "" }],
  // The IDE extensions of Claude Code set both in the integrated terminal.
  [
    "an integrated terminal with Claude Code's extension",
    { CLAUDECODE: "1", CLAUDE_CODE_SSE_PORT: "18538", TERM_PROGRAM: "vscode" },
  ],
  ["a configured Grok agent", { GROK_AGENT: "my-custom-agent" }],
  ["a hook of Grok Build", { GROK_SESSION_ID: SESSION }],
  ["credentials", { ANTHROPIC_API_KEY: "key", CURSOR_API_KEY: "key" }],
])("accepts a commit from %s", async (_, env) => {
  expect(await check(env)).toMatchObject({ valid: true });
});
