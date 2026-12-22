import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, onTestFinished, test } from "vitest";

import preset from "../package.json" with { type: "json" };

const packagesDir = path.join(import.meta.dirname, "../..");

const PUBLISHED_FILE =
  /^package\/(?:LICENSE|README\.md|package\.json|dist\/.+)$/u;

/**
 * The lowest version a `>=x.y.z` or `^x.y.z` range accepts. Renovate appends
 * new majors as in `^21.0.0 || ^22.0.0`, so the first alternative is the lowest.
 */
const lowest = (range: string) =>
  range.replace(/^(?:>=|\^)/u, "").replace(/ \|\| .+$/u, "");

const run = (cwd: string, command: string, ...args: string[]) =>
  execFileSync(command, args, { cwd, encoding: "utf-8" }).trim();

const packageName = (directory: string): string =>
  JSON.parse(readFileSync(path.join(directory, "package.json"), "utf-8")).name;

/** Packs every workspace package and maps its name to a `file:` specifier. */
const packAll = (destination: string): Record<string, string> =>
  Object.fromEntries(
    readdirSync(packagesDir).map((directory) => {
      const cwd = path.join(packagesDir, directory);
      const tarball = `${directory}.tgz`;
      run(cwd, "pnpm", "pack", "--out", path.join(destination, tarball));
      return [packageName(cwd), `file:${tarball}`];
    })
  );

test("the packed preset loads on the lowest supported versions", () => {
  const consumer = mkdtempSync(path.join(tmpdir(), "commitlint-config-"));
  onTestFinished(() => rmSync(consumer, { force: true, recursive: true }));

  const packages = packAll(consumer);
  for (const specifier of Object.values(packages)) {
    const tarball = specifier.replace("file:", "");
    const files = run(consumer, "tar", "-tzf", tarball).split("\n");
    expect(files, tarball).toContain("package/LICENSE");
    expect(
      files.filter((file) => !PUBLISHED_FILE.test(file)),
      `unexpected files in ${tarball}`
    ).toEqual([]);
  }

  const node = lowest(preset.engines.node);
  const commitlint = lowest(preset.peerDependencies["@commitlint/cli"]);
  const write = (file: string, content: string) =>
    writeFileSync(path.join(consumer, file), content);
  write(
    "package.json",
    JSON.stringify({
      dependencies: {
        "@commitlint/cli": commitlint,
        [preset.name]: packages[preset.name],
      },
      devEngines: {
        runtime: { name: "node", onFail: "download", version: node },
      },
      private: true,
      type: "module",
    })
  );
  // Take the packages the preset depends on from the tarballs, not from npm.
  write("pnpm-workspace.yaml", JSON.stringify({ overrides: packages }));
  write(
    "commitlint.config.js",
    `export default { extends: [${JSON.stringify(preset.name)}] };\n`
  );
  run(consumer, "pnpm", "install", "--no-frozen-lockfile");

  expect(run(consumer, "pnpm", "exec", "node", "--version")).toBe(`v${node}`);
  expect(run(consumer, "pnpm", "exec", "commitlint", "--version")).toBe(
    `@commitlint/cli@${commitlint}`
  );
  const config = JSON.parse(
    run(consumer, "pnpm", "exec", "commitlint", "--print-config", "json")
  );
  expect(config.extends).toEqual([preset.name]);

  const lint = (input: string, env = process.env) =>
    spawnSync("pnpm", ["exec", "commitlint"], {
      cwd: consumer,
      encoding: "utf-8",
      env,
      input,
    });
  expect(lint("feat(viewer): add page spread toggle")).toMatchObject({
    status: 0,
    stdout: "",
  });
  const rejected = lint(
    "feature(viewer): 見開き表示を追加\n\nAssisted-by: Codex CLI:\nClaude-Session: 0123"
  );
  expect(rejected.status).toBe(1);
  expect(rejected.stdout).toContain("[type-enum]");
  expect(rejected.stdout).toContain("[publira/agent-attribution]");
  expect(rejected.stdout).toContain("[publira/assisted-by-format]");
  expect(rejected.stdout).toContain("[publira/header-cjk]");
  expect(rejected.stdout).toContain("Claude-Session: [session link removed]");

  const undisclosed = lint("feat(viewer): add page spread toggle", {
    ...process.env,
    CODEX_THREAD_ID: "0123",
    PUBLIRA_LOCAL_COMMIT: "1",
  });
  expect(undisclosed.status).toBe(1);
  expect(undisclosed.stdout).toContain("[publira/agent-disclosure]");
}, 120_000);
