import test from "node:test";
import assert from "node:assert/strict";
import { expandNote, loadChildren } from "./noteChildren.js";

test("捨棄已離開筆記的排隊請求，重新開啟仍能讀取並共用結果", async t => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ content: [] }));
  const block = { handle: "id" };
  const controller = new AbortController();
  const first = loadChildren(block, "page", { signal: controller.signal });
  controller.abort();
  await assert.rejects(first, { name: "AbortError" });
  assert.equal(fetch.mock.callCount(), 0);
  await Promise.all([loadChildren(block, "page"), loadChildren(block, "page")]);
  assert.equal(fetch.mock.callCount(), 1);
});

test("超過層級限制時阻止發布不完整的離線筆記", async () => {
  await assert.rejects(expandNote([{ truncated: true }], "page", "download"), /層級過深/);
});
