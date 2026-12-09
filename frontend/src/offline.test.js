import assert from "node:assert/strict";
import test from "node:test";
import { readSnapshot } from "./offline.js";

test("舊離線版本沒有行李欄位仍可讀取，新版僅接受清單或未啟用狀態", async t => {
  let snapshot = { trips: [], shopping: [], notes: {}, savedAt: "2026-12-09T00:00:00Z", cacheName: "notion-travel-download-test" };
  const previous = globalThis.caches;
  globalThis.caches = { open: async () => ({ match: async () => Response.json(snapshot) }) };
  t.after(() => { if (previous === undefined) delete globalThis.caches; else globalThis.caches = previous; });
  assert.equal((await readSnapshot()).packing, undefined);
  for (const packing of [null, [], [{ id: "passport" }]]) {
    snapshot = { ...snapshot, packing };
    assert.deepEqual((await readSnapshot()).packing, packing);
  }
  snapshot.packing = { invalid: true };
  await assert.rejects(readSnapshot(), /格式不正確/);
});
