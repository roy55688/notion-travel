import assert from "node:assert/strict";
import test from "node:test";
import { SHOPPING_PROGRESS_PREFIX, readPurchasedIds, savePurchased, resetPurchased } from "./shoppingProgress.js";

function createStorage() {
  const values = new Map();
  return {
    get length() { return values.size; },
    key: index => [...values.keys()][index] ?? null,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
}

test("購買進度以商品 ID 保存，重新讀取、改名與取消勾選不影響其他項目", () => {
  const storage = createStorage();
  savePurchased("page-a", true, storage);
  savePurchased("page-b", true, storage);
  assert.deepEqual([...readPurchasedIds(storage)].sort(), ["page-a", "page-b"]);
  assert.equal(readPurchasedIds(storage).has("new-page"), false);
  savePurchased("page-a", false, storage);
  assert.deepEqual([...readPurchasedIds(storage)], ["page-b"]);
  assert.throws(() => savePurchased("", true, storage), /識別碼/);
});

test("重設清除所有購買進度，但保留其他本機資料", () => {
  const storage = createStorage();
  storage.setItem("other-setting", "keep");
  savePurchased("page-a", true, storage);
  savePurchased("page-b", true, storage);
  storage.setItem(`${SHOPPING_PROGRESS_PREFIX}invalid`, "invalid");
  resetPurchased(storage);
  assert.equal(readPurchasedIds(storage).size, 0);
  assert.equal(storage.getItem("other-setting"), "keep");
  assert.equal(storage.length, 1);
});

test("儲存失敗會回報錯誤，既有進度保留", () => {
  const storage = createStorage();
  savePurchased("page-a", true, storage);
  storage.setItem = () => { throw new Error("quota"); };
  assert.throws(() => savePurchased("page-b", true, storage), /quota/);
  assert.deepEqual([...readPurchasedIds(storage)], ["page-a"]);
});
