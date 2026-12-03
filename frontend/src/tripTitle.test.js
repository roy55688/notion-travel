import assert from "node:assert/strict";
import test from "node:test";
import { fetchTripTitle } from "./tripTitle.js";

test("取得旅程名稱；標題 API 無權限、格式異常或斷線時可沿用預設名稱", async t => {
  const cases = [
    { name: "正常名稱", response: () => Response.json({ title: " 2027/02仙台行! " }), title: "2027/02仙台行!" },
    { name: "無權限", response: () => Response.json({}, { status: 502 }), title: "" },
    { name: "錯誤格式", response: () => Response.json({ title: 123 }), title: "" },
    { name: "非 JSON", response: () => new Response("<html>"), title: "" },
    { name: "斷線", response: () => { throw new TypeError("offline"); }, title: "" }
  ];
  for (const scenario of cases) {
    await t.test(scenario.name, async sub => {
      sub.mock.method(globalThis, "fetch", scenario.response);
      assert.equal(await fetchTripTitle(), scenario.title);
    });
  }
});
