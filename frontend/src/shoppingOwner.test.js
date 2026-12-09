import assert from "node:assert/strict";
import test from "node:test";
import { SHOPPING_OWNER_KEY, readOwnerPreference, getShoppingOwners, getActiveOwner } from "./shoppingOwner.js";

test("從整份清單收集不重複名稱，空值與舊版離線商品不列入", () => {
  const owners = getShoppingOwners([{ owner: "小明" }, { owner: "小華" }, { owner: "小明" }, { owner: "" }, {}]);
  assert.equal(owners.length, 2);
  assert.ok(owners.includes("小明"));
  assert.ok(owners.includes("小華"));
});

test("單一或多位擁有者都套用記住的選項；第一次、全部與不存在的名稱都顯示全部", () => {
  assert.equal(getActiveOwner([], "小明"), "");
  assert.equal(getActiveOwner(["小明"], "小明"), "小明");
  assert.equal(getActiveOwner(["小明"], ""), "");
  assert.equal(getActiveOwner(["小明", "小華"], "小明"), "小明");
  assert.equal(getActiveOwner(["小明", "小華"], ""), "");
  assert.equal(getActiveOwner(["小明", "小華"], "小美"), "");
});

test("讀取瀏覽器記住的擁有者，未儲存或儲存空間無法讀取時預設全部", t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  });
  let stored = null;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem(key) { assert.equal(key, SHOPPING_OWNER_KEY); return stored; }
  } });
  assert.equal(readOwnerPreference(), "");
  stored = "小明";
  assert.equal(readOwnerPreference(), "小明");
  stored = "";
  assert.equal(readOwnerPreference(), "");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, get() { throw new Error("blocked"); } });
  assert.equal(readOwnerPreference(), "");
});
