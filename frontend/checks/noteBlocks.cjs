// Run with the production preview on 127.0.0.1:5173.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

async function check() {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 }, serviceWorkers: "block" });
    page.setDefaultTimeout(7000);
    const requests = [];
    const data = {
      root: [
        { type: "heading_1", text: "票價" },
        { type: "table", columnHeader: true, handle: "table" },
        { type: "toggle", text: "路線", handle: "route" }
      ],
      table: [{ type: "table_row", cells: Array.from({ length: 8 }, (_, i) => [{ text: "車站" + i }]) }],
      route: [
        { type: "paragraph", rich: [{ text: "車票", bold: true, href: "https://example.com" }], text: "車票" },
        { type: "heading_2", toggle: true, text: "備案", handle: "other" }
      ],
      other: [{ type: "to_do", checked: true, text: "預訂" }]
    };
    await page.route("**/.netlify/functions/notion?*", route => route.fulfill({ json: [
      { id: "abc", name: "大阪", date: "2026-10-15", order: 1 }
    ] }));
    await page.route("**/.netlify/functions/page?*", route => {
      const key = new URL(route.request().url()).searchParams.get("child") || "root";
      requests.push(key);
      return route.fulfill({ json: { content: data[key] } });
    });
    await page.goto("http://127.0.0.1:5173/2026-10-15");
    const trip = page.getByRole("button", { name: "大阪", exact: true });
    await trip.waitFor();
    assert.deepEqual(await page.locator(".site-nav button").allTextContents(), ["行程", "購物", "行李"]);
    assert.deepEqual(requests, []);
    await trip.click();
    await page.locator("th").first().waitFor();
    assert.deepEqual(requests, ["root", "table"]);
    assert.ok(await page.locator(".note-table[role]").evaluate(el => el.scrollWidth > el.clientWidth));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const toggle = page.getByText("路線", { exact: true });
    await toggle.click();
    await page.locator("a strong").waitFor();
    assert.deepEqual(requests, ["root", "table", "route"]);
    await page.getByText("備案", { exact: true }).click();
    assert.ok(await page.getByRole("checkbox").isChecked());
    await toggle.click();
    await toggle.click();
    await trip.click();
    await trip.click();
    await toggle.click();
    await page.locator("a strong").waitFor();
    assert.deepEqual(requests, ["root", "table", "route", "other"]);
    console.log("Note blocks passed");
  } finally {
    await browser.close();
  }
}

check().catch(error => { console.error(error); process.exitCode = 1; });
