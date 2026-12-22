import { spawn } from "node:child_process";
import { once } from "node:events";
import path from "node:path";
import { text } from "node:stream/consumers";

import { describe, expect, test } from "vitest";

const bin = path.join(import.meta.dirname, "../node_modules/.bin/commitlint");

/** Runs the commitlint CLI on a message with one of the fixture configs. */
const commitlint = async (message: string, fixture = "extends") => {
  const config = path.join(
    import.meta.dirname,
    `fixtures/${fixture}.config.js`
  );
  const child = spawn(bin, ["--config", config], {
    stdio: ["pipe", "pipe", "inherit"],
  });
  const closed = once(child, "close");
  child.stdin.end(message);
  const [[status], output] = await Promise.all([closed, text(child.stdout)]);
  return { output, status };
};

const LONG_LINE = "A pull request description is not wrapped. ".repeat(5);

describe.concurrent("accepted messages", () => {
  test.each([
    ["no scope", "docs: describe the release process"],
    ["a scope", "feat(viewer): add page spread toggle"],
    ["a scope with a slash", "fix(cmd/epub): report the failing file"],
    ["a breaking change", "feat(core)!: remove the core.css alias"],
    [
      "a dependency update",
      "chore(deps): update ghcr.io/publira/base-images/publira-dev:2026.12.20 docker digest to f22cae5",
    ],
    ["a squash merge", "fix(server): match the name literally (#8005)"],
    ["a Release Please commit", "chore(main): release 1.2.3"],
    ["a conventional revert", "revert: feat(viewer): add page spread toggle"],
    ["a disclosure", "fix: keep the page\n\nAssisted-by: Codex CLI:gpt-6"],
    ["long body lines", `fix: keep the page\n\n${LONG_LINE}`],
    [
      "long footer lines",
      `feat!: drop the alias\n\nBREAKING CHANGE: ${LONG_LINE}`,
    ],
  ])("%s", async (_, message) => {
    expect(await commitlint(message)).toEqual({ output: "", status: 0 });
  });
});

describe.concurrent("rejected messages", () => {
  test.each([
    ["type-empty", "add page spread toggle"],
    ["subject-empty", "feat(viewer):"],
    ["type-enum", "feature(viewer): add page spread toggle"],
    ["type-case", "Feat(viewer): add page spread toggle"],
    ["subject-case", "feat(viewer): Add page spread toggle"],
    ["subject-full-stop", "feat(viewer): add page spread toggle."],
    ["header-max-length", `feat(viewer): ${"a".repeat(87)}`],
    [
      "publira/agent-attribution",
      "feat: add a page\n\nCo-authored-by: Claude <noreply@anthropic.com>",
    ],
    ["publira/assisted-by-format", "feat: add a page\n\nAssisted-by: Codex:"],
    ["publira/header-cjk", "feat(viewer): 見開き表示を追加"],
  ])("%s", async (rule, message) => {
    const { output, status } = await commitlint(message);
    expect(status).toBe(1);
    expect(output).toContain(`[${rule}]`);
  });

  test("the output says what to change and where the rules are", async () => {
    const { output } = await commitlint("feature: 見開き表示を追加");
    expect(output).toContain("type must be one of [build, chore, ci, docs,");
    expect(output).toContain(
      'header must not contain CJK characters, found "見開き表示を追加"; write the header in English'
    );
    expect(output).toContain(
      "https://github.com/publira/commitlint-config/tree/main/packages/commitlint-config#readme"
    );
  });
});

describe.concurrent("messages exempt through commitlint's default ignores", () => {
  test.each([
    ["a merge", "Merge branch 'main' into feat/viewer"],
    ["a pull request merge", "Merge pull request #1 from publira/feat/viewer"],
    ["a Git revert", 'Revert "feat(viewer): 見開き表示を追加"'],
    ["a Git reapply", 'Reapply "feat(viewer): 見開き表示を追加"'],
    ["a fixup", "fixup! Add page spread toggle."],
    ["a squash", "squash! Add page spread toggle."],
    ["an amend", "amend! Add page spread toggle."],
    ["a bare version", "v1.2.3"],
  ])("%s", async (_, message) => {
    expect(await commitlint(message)).toEqual({ output: "", status: 0 });
  });
});

describe.concurrent("a consumer override", () => {
  test("replaces the one rule it names", async () => {
    const accepted = await commitlint("content: add a page", "override");
    expect(accepted).toEqual({ output: "", status: 0 });

    const rejected = await commitlint("docs: add a page", "override");
    expect(rejected.status).toBe(1);
    expect(rejected.output).toContain("[type-enum]");
  });

  test.each([
    ["subject-full-stop", "content: add a page."],
    ["publira/header-cjk", "content: ページを追加"],
    ["local/no-wip", "content: wip"],
  ])("keeps %s", async (rule, message) => {
    const { output, status } = await commitlint(message, "override");
    expect(status).toBe(1);
    expect(output).toContain(`[${rule}]`);
    expect(output).toContain("found 1 problems");
  });
});
