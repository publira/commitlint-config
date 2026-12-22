import load from "@commitlint/load";
import preset from "@publira/commitlint-config";
import { expect, test } from "vitest";

test("commitlint resolves the preset by its public package name", async () => {
  const name = "@publira/commitlint-config";
  const config = await load({ extends: [name] }, { cwd: import.meta.dirname });

  expect(config.extends).toEqual([name]);
  expect(config.rules).toMatchObject(preset.rules ?? {});
  // Inherited from @commitlint/config-conventional.
  expect(config.rules).toHaveProperty("type-enum");
});
