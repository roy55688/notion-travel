import assert from "node:assert/strict";
import test from "node:test";
import shoppingHandler, {
  isIncludedShoppingItem,
  transformShoppingItem
} from "../functions/shopping.js";

test("轉換購物清單的完整欄位", () => {
  const item = transformShoppingItem({
    id: "shopping-id",
    last_edited_time: "2026-08-04T03:51:00.000Z",
    properties: {
      名稱: { title: [{ plain_text: "封口夾" }] },
      擁有者: { select: { name: " 小明 " } },
      商品類型: { rich_text: [{ plain_text: "試用包" }, { plain_text: "封口夾" }] },
      商店類型: { select: { name: "日常用品" } },
      購買商店: { rich_text: [{ plain_text: "Seria" }] },
      商品說明: { rich_text: [{ plain_text: "避免內容物外漏" }] },
      是否要買: { checkbox: true },
      已購買: { checkbox: false }
    }
  });

  assert.deepEqual(item, {
    id: "shopping-id",
    lastEditedTime: "2026-08-04T03:51:00.000Z",
    name: "封口夾",
    owner: "小明",
    productType: "試用包封口夾",
    storeType: "日常用品",
    store: "Seria",
    description: "避免內容物外漏",
    shouldBuy: true
  });
  assert.equal(isIncludedShoppingItem(item), true);
});

test("只依是否要買列入清單，忽略舊 Notion 已購買狀態", () => {
  assert.equal(isIncludedShoppingItem({ shouldBuy: true, purchased: false }), true);
  assert.equal(isIncludedShoppingItem({ shouldBuy: false, purchased: false }), false);
  assert.equal(isIncludedShoppingItem({ shouldBuy: true, purchased: true }), true);
  assert.equal(isIncludedShoppingItem(transformShoppingItem({ properties: {
    是否要買: { checkbox: true }, 已購買: { checkbox: true }
  } })), true);
});

test("缺少購物清單屬性時提供安全預設值", () => {
  assert.deepEqual(transformShoppingItem(), {
    id: "",
    lastEditedTime: "",
    name: "未命名商品",
    owner: "",
    productType: "",
    storeType: "",
    store: "",
    description: "",
    shouldBuy: false
  });
});

test("擁有者為空或未設定時提供空字串，移除已購買欄位仍能使用", () => {
  for (const owner of [undefined, { select: null }, { select: { name: " " } }]) {
    const item = transformShoppingItem({ properties: {
      擁有者: owner, 是否要買: { checkbox: true }
    } });
    assert.equal(item.owner, "");
    assert.equal(isIncludedShoppingItem(item), true);
    assert.equal("purchased" in item, false);
  }
});

test("未設定購買清單資料庫時回傳尚未啟用", async () => {
  globalThis.Netlify = {
    env: {
      get: name => name === "NOTION_TOKEN" ? "test-token" : ""
    }
  };

  try {
    const response = await shoppingHandler();
    assert.equal(response.status, 204);
  } finally {
    delete globalThis.Netlify;
  }
});

test("查詢只讀取 Notion，已勾選舊已購買欄位的商品仍會列入", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.Netlify = { env: { get: name => name === "NOTION_TOKEN" ? "test-token" : "test-database" } };
  globalThis.fetch = async (url, options) => {
    assert.match(String(url), /databases\/test-database\/query$/);
    assert.equal(options.method, "POST");
    return Response.json({ results: [
      { id: "already-bought", properties: { 是否要買: { checkbox: true }, 已購買: { checkbox: true } } },
      { id: "no-purchased-column", properties: { 是否要買: { checkbox: true } } },
      { id: "excluded", properties: { 是否要買: { checkbox: false } } },
    ], has_more: false });
  };
  try {
    const response = await shoppingHandler();
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.deepEqual(data.map(item => item.id), ["already-bought", "no-purchased-column"]);
    assert.ok(data.every(item => !("purchased" in item)));
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis.Netlify;
  }
});
