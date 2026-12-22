import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { devNull, tmpdir } from "node:os";
import path from "node:path";

import { afterAll, beforeAll, expect, test } from "vitest";

import workspace from "../../../package.json" with { type: "json" };
import preset from "../package.json" with { type: "json" };
import configuration from "../src/index.ts";

const root = path.join(import.meta.dirname, "../../..");
const packagesDir = path.join(root, "packages");

const PUBLISHED_FILE =
  /^package\/(?:LICENSE|README\.md|package\.json|dist\/.+)$/u;

/**
 * The lowest version a `>=x.y.z` or `^x.y.z` range accepts. Renovate appends
 * new majors as in `^21.0.0 || ^22.0.0`, so the first alternative is the lowest.
 */
const lowest = (range: string) =>
  range.replace(/^(?:>=|\^)/u, "").replace(/ \|\| .+$/u, "");

/**
 * The environment of a person's terminal. The tests may run in CI, inside a
 * coding agent or in a Git hook, and `pnpm test` puts the commands of the
 * workspace, such as commitlint, on the PATH.
 */
const person: NodeJS.ProcessEnv = {
  ...Object.fromEntries(
    Object.entries(process.env).filter(
      ([name]) =>
        !/^(?:CI$|CLAUDE|CODEX|CURSOR|GIT_|GROK|LEFTHOOK|PUBLIRA_)/u.test(name)
    )
  ),
  GIT_AUTHOR_EMAIL: "jane@example.com",
  GIT_AUTHOR_NAME: "Jane Doe",
  GIT_COMMITTER_EMAIL: "jane@example.com",
  GIT_COMMITTER_NAME: "Jane Doe",
  GIT_CONFIG_GLOBAL: devNull,
  GIT_CONFIG_NOSYSTEM: "1",
  PATH: process.env.PATH?.split(path.delimiter)
    .filter((directory) => !directory.startsWith(root))
    .join(path.delimiter),
};
const CLAUDE_CODE = { CLAUDE_CODE_SESSION_ID: "0123" };
const CODEX_CLI = { CODEX_THREAD_ID: "0123" };

const run = (cwd: string, command: string, ...args: string[]) =>
  execFileSync(command, args, { cwd, encoding: "utf-8", env: person }).trim();

const readme = readFileSync(
  path.join(import.meta.dirname, "../README.md"),
  "utf-8"
);

/** The code block of the README that starts with the text. */
const example = (start: string): string => {
  for (const { groups } of readme.matchAll(
    /^(?<indent> *)```\w+\n(?<code>.*?)^\k<indent>```$/gmsu
  )) {
    const content = groups?.code?.replaceAll(
      new RegExp(`^${groups.indent}`, "gmu"),
      ""
    );
    if (content?.startsWith(start)) {
      return content;
    }
  }
  throw new Error(`The README has no example that starts with ${start}`);
};

const packageName = (directory: string): string =>
  JSON.parse(readFileSync(path.join(directory, "package.json"), "utf-8")).name;

let temporary: string;
/** The tarball of every workspace package by the name of the package. */
let tarballs: Record<string, string>;

beforeAll(() => {
  temporary = mkdtempSync(path.join(tmpdir(), "commitlint-config-"));
  // The release workflow tests the tarballs that it publishes.
  const packed = process.env.PUBLIRA_TARBALLS;
  tarballs = Object.fromEntries(
    readdirSync(packagesDir).map((directory) => {
      const cwd = path.join(packagesDir, directory);
      const name = packageName(cwd);
      const file = `${name.replace("@", "").replace("/", "-")}.tgz`;
      const tarball = path.join(packed ?? temporary, file);
      if (packed === undefined) {
        run(cwd, "pnpm", "pack", "--out", tarball);
      }
      return [name, tarball];
    })
  );
}, 120_000);

afterAll(() => rmSync(temporary, { force: true, recursive: true }));

test("the tarballs contain the license and nothing unexpected", () => {
  for (const tarball of Object.values(tarballs)) {
    const files = run(temporary, "tar", "-tzf", tarball).split("\n");
    expect(files, tarball).toContain("package/LICENSE");
    expect(
      files.filter((file) => !PUBLISHED_FILE.test(file)),
      `unexpected files in ${tarball}`
    ).toEqual([]);
  }
});

/** Sets up a repository as the README describes, but from the tarballs. */
const createConsumer = (
  name: string,
  versions: { commitlint: string; node: string }
) => {
  const cwd = path.join(temporary, name);
  mkdirSync(cwd);
  const write = (file: string, content: string) =>
    writeFileSync(path.join(cwd, file), content);
  write(".gitignore", "node_modules/\n");
  write(
    "package.json",
    JSON.stringify({
      devDependencies: {
        "@commitlint/cli": versions.commitlint,
        [preset.name]: `file:${tarballs[preset.name]}`,
        lefthook: workspace.devDependencies.lefthook,
      },
      devEngines: {
        runtime: { name: "node", onFail: "download", version: versions.node },
      },
      private: true,
    })
  );
  // The overrides take the packages the preset depends on from the tarballs,
  // not from npm. They do not install a package that the preset fails to list.
  // Neither does pnpm hide that by hoisting the dependencies of others.
  const overrides = Object.fromEntries(
    Object.entries(tarballs).map(([key, file]) => [key, `file:${file}`])
  );
  write(
    "pnpm-workspace.yaml",
    `${example("allowBuilds:")}hoist: false\noverrides: ${JSON.stringify(overrides)}\n`
  );
  write("lefthook.yml", example("commit-msg:"));
  write("commitlint.config.mjs", example("export default { extends:"));

  const spawn = (
    command: string,
    args: string[],
    markers: Record<string, string> = {},
    directory = cwd
  ) => {
    const { status, stderr, stdout } = spawnSync(command, args, {
      cwd: directory,
      encoding: "utf-8",
      env: { ...person, ...markers },
    });
    return { output: stdout + stderr, status };
  };
  const git = (...args: string[]) => run(cwd, "git", ...args);
  git("init", "--quiet", "--initial-branch=main");
  // Installing Lefthook activates the hook.
  run(cwd, "pnpm", "install", "--no-frozen-lockfile");
  git("add", "--all");

  return {
    /** Commits as a person, or as an agent if there are markers. */
    commit: (
      subject: string,
      trailers: string[] = [],
      markers: Record<string, string> = {},
      directory = cwd
    ) =>
      spawn(
        "git",
        [
          "commit",
          "--allow-empty",
          `--message=${subject}`,
          ...trailers.map((trailer) => `--trailer=${trailer}`),
        ],
        markers,
        directory
      ),
    exec: (...args: string[]) => run(cwd, "pnpm", "exec", ...args),
    git,
    /** Imports a package from where the preset is installed. */
    importFromPreset: (specifier: string) =>
      run(
        realpathSync(path.join(cwd, "node_modules", preset.name)),
        process.execPath,
        "--eval",
        `import(${JSON.stringify(specifier)})`
      ),
    shell: (command: string, markers: Record<string, string>) =>
      spawn("sh", ["-c", command], markers),
    write,
  };
};

test.each([
  {
    commitlint: lowest(preset.peerDependencies["@commitlint/cli"]),
    name: "lowest",
    node: lowest(preset.engines.node),
  },
  {
    commitlint: preset.peerDependencies["@commitlint/cli"],
    name: "latest",
    node: workspace.devEngines.runtime.version,
  },
])(
  "the packed preset checks commits through Lefthook on the $name supported versions",
  ({ commitlint, name, node }) => {
    // The spaces are part of the test.
    const consumer = createConsumer(`the ${name} versions`, {
      commitlint,
      node,
    });
    const { commit, exec, git, importFromPreset, shell, write } = consumer;
    expect(exec("node", "--version")).toBe(`v${node}`);
    if (name === "lowest") {
      expect(exec("commitlint", "--version")).toBe(
        `@commitlint/cli@${commitlint}`
      );
    }

    // commitlint also finds the packages that its CLI depends on, which would
    // hide that the preset does not list one of them.
    for (const specifier of [configuration.extends ?? []].flat()) {
      importFromPreset(specifier);
    }

    // A person commits without a disclosure.
    const first = commit("feat(viewer): add page spread toggle");
    expect(first.status, first.output).toBe(0);
    const human = git("rev-parse", "HEAD");
    git("update-ref", "refs/remotes/origin/main", human);

    const expectRejected = (
      result: ReturnType<typeof commit>,
      ...rules: string[]
    ) => {
      expect(result.status, result.output).toBe(1);
      for (const rule of rules) {
        expect(result.output).toContain(`[${rule}]`);
      }
      expect(result.output).toContain(`found ${rules.length} problems`);
      expect(git("rev-parse", "HEAD")).toBe(human);
    };
    expectRejected(commit("feature: add a page"), "type-enum");
    expectRejected(commit("feat: 見開き表示を追加"), "publira/header-cjk");
    const attributed = commit("feat: add a page", [
      "Assisted-by: Codex CLI:",
      "Co-authored-by: Claude <noreply@anthropic.com>",
      "Claude-Session: https://claude.ai/code/session_0123abcDEF",
    ]);
    expectRejected(
      attributed,
      "publira/agent-attribution",
      "publira/assisted-by-format"
    );
    expect(attributed.output).toContain("[session link removed]");

    // An agent has to disclose itself, and can then run the command again.
    const coAuthor = "Co-authored-by: Claude Monet <monet@example.com>";
    const disclosure = "Assisted-by: Claude Code:claude-opus-5-6";
    const missing = commit("feat: add a page", [coAuthor], CLAUDE_CODE);
    expectRejected(missing, "publira/agent-disclosure");
    expect(missing.output).toContain(
      '--trailer "Assisted-by: Claude Code:<model-id>"'
    );
    const retried = commit(
      "feat: add a page",
      [coAuthor, disclosure],
      CLAUDE_CODE
    );
    expect(retried.status, retried.output).toBe(0);
    expect(git("rev-parse", "HEAD~1")).toBe(human);
    expect(git("log", "-1", "--format=%(trailers)")).toBe(
      `${coAuthor}\n${disclosure}`
    );

    // The command from the CI example accepts the commit of the person and the
    // one of Claude Code, even if another agent runs it.
    const check = /run: (?<command>pnpm exec commitlint --from .+)/u.exec(
      example("steps:")
    )?.groups?.command;
    expect(check).toBeDefined();
    expect(commit("docs: describe the toggle").status).toBe(0);
    expect(shell(String(check), CODEX_CLI)).toEqual({ output: "", status: 0 });

    // In a linked worktree, Git gives the hook an absolute path, with spaces.
    const linked = path.join(temporary, `a linked worktree, ${name}`);
    git("worktree", "add", "--quiet", "--detach", linked);
    run(linked, "pnpm", "install", "--frozen-lockfile");
    expect(commit("feat: add a page", [], {}, linked).status).toBe(0);
    const inWorktree = commit("feature: add a page", [], {}, linked);
    expect(inWorktree.status).toBe(1);
    expect(inWorktree.output).toContain("[type-enum]");

    // The repository replaces rules of the preset and keeps the others.
    write("commitlint.config.mjs", example("export default {\n"));
    expect(commit("feat(viewer): add a page").status).toBe(0);
    const overridden = commit("feat(reader): add a page.");
    expect(overridden.status).toBe(1);
    expect(overridden.output).toContain("[scope-enum]");
    expect(overridden.output).toContain("[subject-full-stop]");
    expect(overridden.output).toContain("found 2 problems");
  },
  180_000
);
