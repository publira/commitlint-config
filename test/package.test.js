import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

const root = path.join(import.meta.dirname, "..");
const manifest = JSON.parse(
  readFileSync(path.join(root, "package.json"), "utf-8")
);

/** The lowest version a `>=x.y.z` or `^x.y.z` range accepts. */
const lowest = (range) => range.replace(/^(?:>=|\^)/u, "");

const pnpm = (cwd, ...args) =>
  execFileSync("pnpm", args, { cwd, encoding: "utf-8" });

test("the packed preset loads on the lowest supported versions", (t) => {
  const consumer = mkdtempSync(path.join(tmpdir(), "commitlint-config-"));
  t.after(() => rmSync(consumer, { force: true, recursive: true }));

  const tarball = path.join(consumer, "preset.tgz");
  pnpm(root, "pack", "--out", tarball);

  const files = execFileSync("tar", ["-tzf", tarball], { encoding: "utf-8" });
  assert.deepEqual(files.trim().split("\n").toSorted(), [
    "package/LICENSE",
    "package/README.md",
    "package/package.json",
    "package/src/index.js",
  ]);

  const node = lowest(manifest.engines.node);
  writeFileSync(
    path.join(consumer, "package.json"),
    JSON.stringify({
      dependencies: {
        "@commitlint/cli": lowest(manifest.peerDependencies["@commitlint/cli"]),
        [manifest.name]: "file:preset.tgz",
      },
      devEngines: {
        runtime: { name: "node", onFail: "download", version: node },
      },
      private: true,
      type: "module",
    })
  );
  writeFileSync(
    path.join(consumer, "commitlint.config.js"),
    `export default { extends: [${JSON.stringify(manifest.name)}] };\n`
  );
  pnpm(consumer, "install", "--no-frozen-lockfile");

  assert.equal(pnpm(consumer, "exec", "node", "--version").trim(), `v${node}`);
  const config = JSON.parse(
    pnpm(consumer, "exec", "commitlint", "--print-config", "json")
  );
  assert.deepEqual(config.extends, [manifest.name]);
});
