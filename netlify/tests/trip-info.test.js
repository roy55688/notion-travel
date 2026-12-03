import assert from "node:assert/strict";
import test from "node:test";
import handler from "../functions/trip-info.js";

test("旅程名稱只取設定資料庫的直屬上層頁面，並安全處理無權限與失敗", async t => {
  const originalNetlify = globalThis.Netlify;
  t.after(() => { globalThis.Netlify = originalNetlify; });
  globalThis.Netlify = { env: { get: name => name === "NOTION_TOKEN" ? "test-token" : "trip-database" } };
  const parent = { parent: { type: "page_id", page_id: "trip-page" } };
  const cases = [
    { name: "合併完整標題，回傳不包含頁面其他內容", database: parent, page: { properties: {
      Name: { type: "title", title: [{ plain_text: "2027/02" }, { plain_text: "仙台行!" }] },
      secret: { type: "rich_text", rich_text: [{ plain_text: "private" }] }
    } }, title: "2027/02仙台行!", status: 200 },
    { name: "沒有上層頁面時不改用資料庫名稱", database: { parent: { workspace: true }, title: [{ plain_text: "行程規劃" }] }, title: "", status: 200 },
    { name: "未命名頁面提供空標題", database: parent, page: { properties: { title: { type: "title", title: [] } } }, title: "", status: 200 },
    { name: "上層未授權", database: parent, pageStatus: 404, status: 502 },
    { name: "資料庫讀取失敗", databaseStatus: 403, status: 502 },
    { name: "連線失敗", networkError: true, status: 502 }
  ];
  for (const scenario of cases) {
    await t.test(scenario.name, async sub => {
      const calls = [];
      sub.mock.method(globalThis, "fetch", async (url, options) => {
        calls.push(url);
        assert.equal(options.headers.Authorization, "Bearer test-token");
        assert.equal(options.headers["Notion-Version"], "2022-06-28");
        if (scenario.networkError) throw new TypeError("fetch failed");
        const database = url.endsWith("/databases/trip-database");
        return Response.json((database ? scenario.database : scenario.page) ?? {}, {
          status: (database ? scenario.databaseStatus : scenario.pageStatus) ?? 200
        });
      });
      const response = await handler();
      assert.equal(response.status, scenario.status);
      assert.equal(response.headers.get("Cache-Control"), "no-store");
      const body = await response.json();
      if (scenario.status === 200) assert.deepEqual(body, { title: scenario.title });
      else assert.deepEqual(body, { error: "旅程標題載入失敗" });
      assert.equal(calls[0], "https://api.notion.com/v1/databases/trip-database");
      if (calls.length > 1) assert.equal(calls[1], "https://api.notion.com/v1/pages/trip-page");
      else assert.ok(!scenario.page && !scenario.pageStatus);
    });
  }
  await t.test("缺少設定時不呼叫 Notion", async sub => {
    globalThis.Netlify = { env: { get: () => "" } };
    const fetchMock = sub.mock.method(globalThis, "fetch", () => { throw new Error("不應呼叫"); });
    assert.equal((await handler()).status, 502);
    assert.equal(fetchMock.mock.callCount(), 0);
  });
});
