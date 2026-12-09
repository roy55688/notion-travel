import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import { clearListCache, getCachedList, loadList } from "./listCache.js";

afterEach(clearListCache);

test("兩份清單分開快取，包含空清單；主動更新才重新請求", async t => {
  let version = 1;
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    requests.push(url);
    assert.equal(options.cache, "no-store");
    return Response.json(url.includes("shopping") ? [] : [{ id: version }]);
  });
  assert.equal(getCachedList("notion"), undefined);
  assert.deepEqual(await loadList("notion"), [{ id: 1 }]);
  assert.deepEqual(await loadList("shopping"), []);
  version++;
  assert.deepEqual(await loadList("notion"), [{ id: 1 }]);
  assert.deepEqual(await loadList("shopping"), []);
  assert.equal(requests.length, 2);
  assert.deepEqual(await loadList("notion", { refresh: true }), [{ id: 2 }]);
  assert.equal(requests.length, 3);
});

test("同一清單的並行載入與更新共用請求", async t => {
  let finish;
  const fetch = t.mock.method(globalThis, "fetch", () => new Promise(resolve => { finish = resolve; }));
  const first = loadList("notion");
  const second = loadList("notion", { refresh: true });
  assert.equal(first, second);
  assert.equal(fetch.mock.callCount(), 1);
  finish(Response.json([{ id: "a" }]));
  await first;
  assert.deepEqual(getCachedList("notion"), [{ id: "a" }]);
});

test("更新錯誤、格式異常及逾時都保留上次資料，之後可以重試", async t => {
  let response = () => Response.json([{ id: "old" }]);
  t.mock.method(globalThis, "fetch", async () => response());
  await loadList("notion");
  for (const failure of [
    () => new Response("{}", { status: 500 }),
    () => Response.json({ invalid: true }),
    () => { throw new DOMException("Timed out", "TimeoutError"); }
  ]) {
    response = failure;
    await assert.rejects(loadList("notion", { refresh: true }));
    assert.deepEqual(await loadList("notion"), [{ id: "old" }]);
  }
  response = () => Response.json([{ id: "new" }]);
  assert.deepEqual(await loadList("notion", { refresh: true }), [{ id: "new" }]);
});

test("購物清單未啟用的 204 會快取，200 的 null 視為格式錯誤", async t => {
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 204 }));
  assert.equal(await loadList("shopping"), null);
  assert.equal(await loadList("shopping"), null);
  assert.equal(fetch.mock.callCount(), 1);
  fetch.mock.mockImplementation(async () => Response.json(null));
  await assert.rejects(loadList("shopping", { refresh: true }));
  assert.equal(getCachedList("shopping"), null);
});

test("清除快取後會重抓，先前仍在進行的請求不會覆寫新快取", async t => {
  let finish;
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    if (calls === 1) return new Promise(resolve => { finish = resolve; });
    return Response.json([{ id: "new" }]);
  });
  const old = loadList("notion");
  clearListCache();
  await loadList("notion");
  finish(Response.json([{ id: "old" }]));
  await old;
  assert.deepEqual(getCachedList("notion"), [{ id: "new" }]);
});

test("行李清單有獨立快取，204 未啟用與無效回應不影響其他清單", async t => {
  let packing = () => Response.json([{ id: "passport" }]);
  t.mock.method(globalThis, "fetch", async url => url.includes("packing") ? packing() : Response.json([{ id: "tea" }]));
  await loadList("shopping");
  assert.deepEqual(await loadList("packing"), [{ id: "passport" }]);
  packing = () => Response.json(null);
  await assert.rejects(loadList("packing", { refresh: true }));
  assert.deepEqual(getCachedList("packing"), [{ id: "passport" }]);
  packing = () => new Response(null, { status: 204 });
  assert.equal(await loadList("packing", { refresh: true }), null);
  assert.equal(await loadList("packing"), null);
  assert.deepEqual(getCachedList("shopping"), [{ id: "tea" }]);
});
