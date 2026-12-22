import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

const packagesDir = path.join(import.meta.dirname, "../..");
const readManifest = (directory) =>
  JSON.parse(readFileSync(path.join(directory, "package.json"), "utf-8"));
const preset = readManifest(path.join(import.meta.dirname, ".."));

const PUBLISHED_FILE =
  /^package\/(?:LICENSE|README\.md|package\.json|src\/.+)$/u;

/** The lowest version a `>=x.y.z` or `^x.y.z` range accepts. */
const lowest = (range) => range.replace(/^(?:>=|\^)/u, "");

const pnpm = (cwd, ...args) =>
  execFileSync("pnpm", args, { cwd, encoding: "utf-8" });

/** Packs every workspace package and maps its name to the tarball. */
const packAll = (destination) =>
  Object.fromEntries(
    readdirSync(packagesDir).map((directory) => {
      const cwd = path.join(packagesDir, directory);
      pnpm(cwd, "pack", "--out", path.join(destination, `${directory}.tgz`));
      return [readManifest(cwd).name, `${directory}.tgz`];
    })
  );

test("the packed preset loads on the lowest supported versions", (t) => {
  const consumer = mkdtempSync(path.join(tmpdir(), "commitlint-config-"));
  t.after(() => rmSync(consumer, { force: true, recursive: true }));

  const tarballs = packAll(consumer);
  for (const tarball of Object.values(tarballs)) {
    const files = execFileSync("tar", ["-tzf", tarball], {
      cwd: consumer,
      encoding: "utf-8",
    })
      .trim()
      .split("\n");
    assert.ok(files.includes("package/LICENSE"), `${tarball} has no license`);
    assert.deepEqual(
      files.filter((file) => !PUBLISHED_FILE.test(file)),
      [],
      `${tarball} has unexpected files`
    );
  }

  const node = lowest(preset.engines.node);
  const write = (file, content) =>
    writeFileSync(path.join(consumer, file), content);
  write(
    "package.json",
    JSON.stringify({
      dependencies: {
        "@commitlint/cli": lowest(preset.peerDependencies["@commitlint/cli"]),
        [preset.name]: `file:${tarballs[preset.name]}`,
      },
      devEngines: {
        runtime: { name: "node", onFail: "download", version: node },
      },
      private: true,
      type: "module",
    })
  );
  // Take the packages the preset depends on from the tarballs, not from npm.
  write(
    "pnpm-workspace.yaml",
    JSON.stringify({
      overrides: Object.fromEntries(
        Object.entries(tarballs).map(([name, file]) => [name, `file:${file}`])
      ),
    })
  );
  write(
    "commitlint.config.js",
    `export default { extends: [${JSON.stringify(preset.name)}] };\n`
  );
  pnpm(consumer, "install", "--no-frozen-lockfile");

  assert.equal(pnpm(consumer, "exec", "node", "--version").trim(), `v${node}`);
  const config = JSON.parse(
    pnpm(consumer, "exec", "commitlint", "--print-config", "json")
  );
  assert.deepEqual(config.extends, [preset.name]);
});
