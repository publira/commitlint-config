import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import preset from "@publira/commitlint-config";
import { build } from "rolldown";
import { afterAll, beforeAll, expect, test } from "vitest";

let temporary: string;

beforeAll(() => {
  // No node_modules is reachable from here.
  temporary = mkdtempSync(path.join(tmpdir(), "commitlint-config-bundle-"));
});

afterAll(() => rmSync(temporary, { force: true, recursive: true }));

test("a bundle uses the rules without the preset in node_modules", async () => {
  const entry = path.join(temporary, "entry.js");
  writeFileSync(
    entry,
    `import preset from "@publira/commitlint-config";
const { plugins, rules } = preset;
console.log(JSON.stringify({ plugins: plugins.length, rules }));`
  );
  const file = path.join(temporary, "bundle.mjs");
  await build({
    input: entry,
    output: { file },
    platform: "node",
    resolve: {
      alias: {
        "@publira/commitlint-config": path.join(
          import.meta.dirname,
          "../src/index.ts"
        ),
      },
    },
  });

  const output = execFileSync(process.execPath, [file], {
    cwd: temporary,
    encoding: "utf-8",
    // pnpm runs Vitest with a NODE_PATH that contains the preset.
    env: { ...process.env, NODE_PATH: undefined },
  });
  expect(JSON.parse(output)).toEqual({
    plugins: preset.plugins?.length,
    rules: preset.rules,
  });
});
