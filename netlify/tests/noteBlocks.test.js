import assert from "node:assert/strict";
import test from "node:test";
import { handler } from "../functions/page.js";
import { convertBlocks, readHandle } from "../lib/notionBlocks.js";

const db = "a".repeat(32);
const page = "b".repeat(32);
const id = "c".repeat(32);
const context = [db, page, "secret"];
const toggle = { type: "toggle", id, has_children: true, toggle: { rich_text: [{ plain_text: "路線" }] } };

test("只接受指定行程簽發的有效子區塊，拒絕竄改、跨頁及過期連結", t => {
  const [item] = convertBlocks([toggle], context, 0);
  assert.equal(item.text, "路線");
  assert.deepEqual(readHandle(item.handle, context), { id, depth: 1 });
  assert.equal(readHandle(item.handle.replace(id, db), context), null);
  assert.equal(readHandle(item.handle, [db, id, "secret"]), null);
  assert.equal(convertBlocks([toggle], context, 12)[0].truncated, true);
  const future = Date.now() + 3600001;
  t.mock.method(Date, "now", () => future);
  assert.equal(readHandle(item.handle, context), null);
});

test("保留表頭、儲存格樣式、超連結、提示圖示與勾選狀態", () => {
  const rich = [{ plain_text: "車票", annotations: { bold: true, color: "red" }, href: "https://example.com" }];
  const blocks = convertBlocks([
    { type: "table", table: { has_column_header: true } },
    { type: "table_row", table_row: { cells: [rich] } },
    { type: "to_do", to_do: { checked: true } },
    { type: "callout", callout: { icon: { emoji: "💡" } } },
    { type: "child_page", has_children: true }
  ], context, 0);
  assert.equal(blocks[0].columnHeader, true);
  assert.deepEqual(blocks[1].cells[0][0], { text: "車票", bold: true, color: "red", href: "https://example.com" });
  assert.equal(blocks[2].checked, true);
  assert.equal(blocks[3].icon, "💡");
  assert.deepEqual(blocks[4], { type: "unsupported" });
});

test("開啟行程不預抓 Toggle，展開才取得子內容", async t => {
  const previous = { ...process.env };
  t.after(() => { process.env = previous; });
  process.env.NOTION_DATABASE_ID = db;
  process.env.NOTION_TOKEN = "secret";
  const calls = [];
  t.mock.method(globalThis, "fetch", async url => {
    calls.push(url);
    if (url.includes("/pages/")) return Response.json({ parent: { database_id: db } });
    return Response.json({ results: url.includes(id) ? [{ type: "divider" }] : [toggle] });
  });
  const request = child => handler({ queryStringParameters: { id: page, child } });
  const root = await request();
  const child = JSON.parse(root.body).content[0].handle;
  assert.equal((await request(id)).statusCode, 403);
  assert.equal(calls.length, 2);
  const result = await request(child);
  assert.equal(calls.length, 3);
  assert.ok(calls[2].includes(id));
  assert.equal(result.headers["Netlify-CDN-Cache-Control"], "no-store");
  assert.equal(JSON.parse(result.body).content[0].type, "divider");
});
