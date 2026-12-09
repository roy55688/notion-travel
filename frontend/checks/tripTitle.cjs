// Run against the production build with Playwright available; no Notion credentials are used.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const { chromium } = require("playwright");
const { createReviewServer } = require("./styleReviewServer.cjs");

async function check() {
  const title = "2027/02仙台行!";
  const output = process.env.CHECK_OUTPUT_DIR || path.join(os.tmpdir(), "notion-travel-trip-title");
  await fs.mkdir(output, { recursive: true });
  const server = createReviewServer({ tripItems: [], tripTitle: title });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : { channel: "msedge" }) });
    for (const width of [320, 390, 768, 1440]) {
      server.scenario.tripTitle = title;
      server.scenario.titleError = false;
      const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "allow" });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      const expectTitle = async value => {
        await page.waitForFunction(expected => document.querySelector(".site-brand-title")?.textContent === expected, value);
        assert.equal(await page.title(), `${value}｜旅行行程、購物與行李清單`);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      };
      await page.goto(origin);
      await expectTitle(title);
      await page.screenshot({ path: path.join(output, `title-${width}.png`) });
      await page.getByRole("button", { name: "購物清單", exact: true }).click();
      await expectTitle(title);
      await page.reload();
      await expectTitle(title);

      server.scenario.tripTitle = "2027/02仙台行！和家人一起慢慢走的東北冬季旅行";
      await page.reload();
      await expectTitle(server.scenario.tripTitle);
      await page.screenshot({ path: path.join(output, `long-title-${width}.png`) });

      server.scenario.tripTitle = title;
      await page.reload();
      await expectTitle(title);
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.reload();
      await expectTitle(title);
      await page.locator(".site-brand").click();
      await page.getByRole("button", { name: "儲存供離線使用", exact: true }).click();
      await page.getByRole("status").filter({ hasText: "離線版本已保存" }).waitFor();
      await page.getByRole("button", { name: "離線使用", exact: true }).click();
      await context.setOffline(true);
      await page.reload();
      await expectTitle(title);

      // Old downloads have no title field and must continue to render.
      await page.evaluate(async () => {
        const cache = await caches.open("notion-travel-offline-v1");
        const snapshot = await (await cache.match("/__offline__/snapshot")).json();
        delete snapshot.tripTitle;
        await cache.put("/__offline__/snapshot", Response.json(snapshot));
      });
      await page.reload();
      await expectTitle("旅途之間");
      await context.setOffline(false);
      server.scenario.titleError = true;
      await page.locator(".site-brand").click();
      await page.getByRole("button", { name: "連線使用", exact: true }).click();
      await expectTitle("旅途之間");
      await page.reload();
      await expectTitle("旅途之間");
      assert.deepEqual(errors, []);
      await context.close();
      console.log(`${width}px: titles, navigation, rename, offline, old downloads and permission fallback passed`);
    }
    console.log(`Screenshots: ${output}`);
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
