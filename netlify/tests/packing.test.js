import assert from "node:assert/strict";
import test from "node:test";
import handler, { transformPackingItem } from "../functions/packing.js";

function setup(t, env = {}) {
  const previous = globalThis.Netlify;
  globalThis.Netlify = { env: { get: key => env[key] || "" } };
  t.after(() => { if (previous === undefined) delete globalThis.Netlify; else globalThis.Netlify = previous; });
}

test("轉換行李欄位，未填選用欄位仍可顯示", () => {
  assert.deepEqual(transformPackingItem({ id: "passport", properties: {
    名稱: { title: [{ plain_text: "護" }, { plain_text: "照" }] },
    分類: { select: { name: " 證件 " } }, 備註: { rich_text: [{ plain_text: "出發前確認" }] }, 排序: { number: 0 }
  } }), { id: "passport", name: "護照", category: "證件", description: "出發前確認", order: 0 });
  assert.deepEqual(transformPackingItem(), { id: "", name: "未命名物品", category: "其他用品", description: "", order: null });
});

test("未設定資料庫回傳 204，不查詢 Notion", async t => {
  setup(t);
  const fetch = t.mock.method(globalThis, "fetch", () => { throw new Error("Unexpected fetch"); });
  const response = await handler();
  assert.equal(response.status, 204);
  assert.equal(fetch.mock.callCount(), 0);
});

test("分頁查詢僅讀取 Notion，依排序排列且不使用 Notion 勾選進度", async t => {
  setup(t, { NOTION_TOKEN: "test-token", NOTION_PACKINGLIST_DATABASE_ID: "packing-db" });
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    requests.push({ url, options });
    const next = requests.length === 2;
    return Response.json({ results: [{ id: next ? "passport" : "shirt", properties: {
      名稱: { title: [{ plain_text: next ? "護照" : "衣服" }] }, 排序: { number: next ? 1 : 2 }, 已帶: { checkbox: true }
    } }], has_more: !next, next_cursor: next ? null : "next" });
  });
  const response = await handler();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Netlify-CDN-Cache-Control"), "no-store");
  assert.deepEqual((await response.json()).map(item => item.id), ["passport", "shirt"]);
  assert.equal(requests.length, 2);
  assert.ok(requests.every(({ url, options }) => url === "https://api.notion.com/v1/databases/packing-db/query" && options.method === "POST" && options.headers.Authorization === "Bearer test-token"));
  assert.equal(JSON.parse(requests[1].options.body).start_cursor, "next");
});

test("Notion 失敗或缺少 Token 時回傳一般錯誤，不洩漏設定", async t => {
  setup(t, { NOTION_PACKINGLIST_DATABASE_ID: "packing-db" });
  t.mock.method(console, "error", () => {});
  assert.equal((await handler()).status, 500);
  globalThis.Netlify.env.get = key => key === "NOTION_TOKEN" ? "test-token" : "packing-db";
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 403 }));
  const response = await handler();
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: "行李清單資料載入失敗" });
});
