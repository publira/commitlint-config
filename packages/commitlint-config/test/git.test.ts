import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { devNull, tmpdir } from "node:os";
import path from "node:path";

import { expect, onTestFinished, test } from "vitest";

const bin = path.join(import.meta.dirname, "../node_modules/.bin/commitlint");
const config = path.join(import.meta.dirname, "fixtures/extends.config.js");

const SESSION = "https://claude.ai/code/session_0123abcDEF";

const env = {
  ...process.env,
  GIT_AUTHOR_EMAIL: "jane@example.com",
  GIT_AUTHOR_NAME: "Jane Doe",
  GIT_COMMITTER_EMAIL: "jane@example.com",
  GIT_COMMITTER_NAME: "Jane Doe",
  GIT_CONFIG_GLOBAL: devNull,
  GIT_CONFIG_NOSYSTEM: "1",
};

/** Creates an empty repository. */
const createRepository = () => {
  const cwd = mkdtempSync(path.join(tmpdir(), "commitlint-config-git-"));
  onTestFinished(() => rmSync(cwd, { force: true, recursive: true }));
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd, encoding: "utf-8", env });
  git("init", "--quiet");
  return {
    commit: (...trailers: string[]) =>
      git(
        "commit",
        "--allow-empty",
        "--quiet",
        "--message=feat: add a page",
        "--message=Keep the body apart from the trailers.",
        ...trailers.map((trailer) => `--trailer=${trailer}`)
      ),
    cwd,
    lint: (...args: string[]) => {
      const { status, stdout } = spawnSync(bin, ["--config", config, ...args], {
        cwd,
        encoding: "utf-8",
        env,
      });
      return { output: stdout, status };
    },
  };
};

test("checks the trailers that `git commit --trailer` writes", () => {
  const { commit, lint } = createRepository();
  commit();
  commit(
    "Co-authored-by: Claude Monet <claude@example.com>",
    "Assisted-by: Claude Code:claude-opus-5-6",
    "Assisted-by: Codex CLI"
  );
  // The hook reads the message from the file, CI from the history.
  expect(lint("--edit")).toEqual({ output: "", status: 0 });
  expect(lint("--from=HEAD~1")).toEqual({ output: "", status: 0 });

  commit(
    "Assisted-by: Claude Code:",
    "Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>",
    `Claude-Session: ${SESSION}`
  );
  const edit = lint("--edit");
  expect(edit.status).toBe(1);
  expect(edit.output).toContain("[publira/agent-attribution]");
  expect(edit.output).toContain("[publira/assisted-by-format]");
  expect(edit.output).toContain("found 2 problems");
  expect(edit.output).not.toContain("session_");

  const history = lint("--from=HEAD~1");
  expect(history.status).toBe(1);
  expect(history.output).toContain("found 2 problems");
  expect(history.output).not.toContain("session_");
}, 30_000);

test("ignores the comments and the diff in the message file", () => {
  const { cwd, lint } = createRepository();
  writeFileSync(
    path.join(cwd, "message"),
    [
      "feat: add a page",
      "",
      "Assisted-by: Codex CLI:gpt-6",
      "# Co-authored-by: Claude <noreply@anthropic.com>",
      "# ------------------------ >8 ------------------------",
      "diff --git a/a b/a",
      "",
      "Co-authored-by: Claude <noreply@anthropic.com>",
      "",
    ].join("\n")
  );
  expect(lint("--edit", "message")).toEqual({ output: "", status: 0 });
});
