import assert from "node:assert/strict";
import test from "node:test";
import { PACKING_PROGRESS_PREFIX, readPackingProgress, savePackingState, resetPacked } from "./packingProgress.js";

function createStorage() {
  const values = new Map();
  return {
    get length() { return values.size; },
    key: index => [...values.keys()][index] ?? null,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key)
  };
}

test("每個物品只有一種狀態，略過後放回必須重新勾選", () => {
  const storage = createStorage();
  savePackingState("passport", "packed", storage);
  savePackingState("lens", "skipped", storage);
  savePackingState("passport", "skipped", storage);
  assert.equal(readPackingProgress(storage).get("passport"), "skipped");
  savePackingState("passport", null, storage);
  assert.deepEqual([...readPackingProgress(storage)], [["lens", "skipped"]]);
  assert.throws(() => savePackingState("", "packed", storage), /識別碼/);
  assert.throws(() => savePackingState("passport", "unknown", storage), /狀態/);
});

test("重設只清除已帶，保留略過、購物進度與其他資料", () => {
  const storage = createStorage();
  storage.setItem("notion-travel-shopping-purchased-v1:tea", "1");
  storage.setItem(`${PACKING_PROGRESS_PREFIX}invalid`, "bad");
  savePackingState("passport", "packed", storage);
  savePackingState("lens", "skipped", storage);
  resetPacked(storage);
  assert.deepEqual([...readPackingProgress(storage)], [["lens", "skipped"]]);
  assert.equal(storage.getItem("notion-travel-shopping-purchased-v1:tea"), "1");
});

test("儲存失敗不會先清除原狀態，讀取或重設失敗會向呼叫端回報", () => {
  const storage = createStorage();
  savePackingState("passport", "packed", storage);
  storage.setItem = () => { throw new Error("quota"); };
  assert.throws(() => savePackingState("passport", "skipped", storage), /quota/);
  assert.equal(readPackingProgress(storage).get("passport"), "packed");
  storage.removeItem = () => { throw new Error("blocked"); };
  assert.throws(() => resetPacked(storage), /blocked/);
  storage.getItem = () => { throw new Error("blocked"); };
  assert.throws(() => readPackingProgress(storage), /blocked/);
});
