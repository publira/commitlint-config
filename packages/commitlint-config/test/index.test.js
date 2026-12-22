import assert from "node:assert/strict";
import { test } from "node:test";

import load from "@commitlint/load";
import preset from "@publira/commitlint-config";

test("commitlint resolves the preset by its public package name", async () => {
  const name = "@publira/commitlint-config";
  const config = await load({ extends: [name] }, { cwd: import.meta.dirname });

  assert.deepEqual(config.extends, [name]);
  assert.deepEqual(config.rules, preset.rules);
});
