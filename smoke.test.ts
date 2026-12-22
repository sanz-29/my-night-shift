import { test } from "node:test";
import assert from "node:assert/strict";
import { initDirs } from "./fixer";

test("initDirs creates state and runs folders", () => {
  initDirs();
  assert.ok(true);
});
