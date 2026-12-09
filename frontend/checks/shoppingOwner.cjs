// Production-build checks using demonstration shopping data, never real Notion credentials.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const { chromium } = require("playwright");
const { createReviewServer } = require("./styleReviewServer.cjs");
const { pullToRefresh } = require("./pullToRefresh.cjs");

async function check() {
  const items = [
    { id: "a", name: "小明的保溫杯", owner: "小明", storeType: "日用品" },
    { id: "b", name: "小華的手套", owner: "小華", storeType: "日用品" },
    { id: "c", name: "旅途備用袋", owner: "", storeType: "日用品" },
    { id: "d", name: "小明的巧克力", owner: "小明", storeType: "零食" }
  ];
  const output = process.env.CHECK_OUTPUT_DIR || path.join(os.tmpdir(), "notion-travel-shopping-owner");
  await fs.mkdir(output, { recursive: true });
  const server = createReviewServer({ tripItems: [], shoppingItems: items });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : { channel: "msedge" }) });
    for (const width of [320, 390, 768, 1440]) {
      server.scenario.shoppingItems = items;
      const context = await browser.newContext({ viewport: { width, height: 1000 }, serviceWorkers: "allow" });
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      const owner = page.getByLabel("擁有者", { exact: true });
      const store = page.getByLabel("商店類型", { exact: true });
      const cards = page.locator(".shopping-card-title");
      const expectCards = async names => {
        await page.waitForFunction(expected => JSON.stringify([...document.querySelectorAll(".shopping-card-title")].map(el => el.textContent)) === JSON.stringify(expected), names);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      };
      await page.goto(`${origin}/shopping`);
      await expectCards(items.map(item => item.name));
      assert.equal(await owner.inputValue(), "");
      assert.deepEqual(new Set(await owner.locator("option").allTextContents()), new Set(["全部", "小明", "小華"]));
      assert.equal(await page.locator(".shopping-toolbar button").count(), 0);
      const ownerBox = await owner.boundingBox();
      const storeBox = await store.boundingBox();
      assert.equal(ownerBox.height, 44);
      assert.equal(ownerBox.y, storeBox.y);
      assert.ok(ownerBox.x > storeBox.x);
      await page.screenshot({ path: path.join(output, `all-${width}.png`) });
      await owner.selectOption("小明");
      await expectCards([items[0].name, items[3].name]);
      assert.equal(await page.getByRole("button", { name: /^未購買/ }).locator("span").textContent(), "2");
      await page.reload();
      await expectCards([items[0].name, items[3].name]);
      assert.equal(await owner.inputValue(), "小明");
      await page.screenshot({ path: path.join(output, `selected-${width}.png`) });
      await store.selectOption("日用品");
      await expectCards([items[0].name]);
      await page.getByRole("checkbox", { name: `已購買：${items[0].name}` }).click();
      await expectCards([]);
      await page.getByRole("button", { name: /^已購買/ }).click();
      await expectCards([items[0].name]);
      await page.getByRole("checkbox", { name: `已購買：${items[0].name}` }).click();
      await page.getByRole("button", { name: /^未購買/ }).click();
      await store.selectOption("全部商店類型");
      await owner.selectOption("");
      await page.reload();
      await expectCards(items.map(item => item.name));
      assert.equal(await owner.inputValue(), "");
      await owner.selectOption("小明");

      for (const single of [items.filter(item => item.owner !== "小華"), items.map(({ owner: ignored, ...item }) => item)]) {
        server.scenario.shoppingItems = single;
        await pullToRefresh(page);
        const hasOwner = single.some(item => item.owner);
        await expectCards(single.filter(item => !hasOwner || item.owner === "小明").map(item => item.name));
        assert.equal(await owner.isVisible(), true);
        assert.equal(await owner.inputValue(), hasOwner ? "小明" : "");
        assert.deepEqual(await owner.locator("option").allTextContents(), hasOwner ? ["全部", "小明"] : ["全部"]);
        if (hasOwner) {
          await owner.selectOption("");
          await expectCards(single.map(item => item.name));
          await owner.selectOption("小明");
        }
      }
      server.scenario.shoppingItems = items;
      await pullToRefresh(page);
      await expectCards([items[0].name, items[3].name]);
      assert.equal(await owner.inputValue(), "小明");
      server.scenario.shoppingItems = [];
      await pullToRefresh(page);
      await expectCards([]);
      assert.equal(await owner.count(), 0);
      server.scenario.shoppingItems = items;
      await pullToRefresh(page);
      await expectCards([items[0].name, items[3].name]);
      await page.evaluate(() => localStorage.setItem("notion-travel-shopping-owner-v1", "不存在的旅伴"));
      await page.reload();
      await expectCards(items.map(item => item.name));
      assert.equal(await owner.inputValue(), "");
      await owner.selectOption("小明");

      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.reload();
      await expectCards([items[0].name, items[3].name]);
      await page.locator(".site-brand").click();
      await page.getByRole("button", { name: "儲存供離線使用", exact: true }).click();
      await page.getByRole("status").filter({ hasText: "離線版本已保存" }).waitFor();
      await page.getByRole("button", { name: "離線使用", exact: true }).click();
      await page.waitForFunction(() => document.querySelector('.usage-options button[aria-pressed="true"]')?.textContent === "離線使用");
      await context.setOffline(true);
      await page.reload();
      await expectCards([items[0].name, items[3].name]);
      await owner.selectOption("小華");
      await expectCards([items[1].name]);
      await page.reload();
      await expectCards([items[1].name]);
      assert.equal(await owner.inputValue(), "小華");
      await page.screenshot({ path: path.join(output, `offline-${width}.png`) });
      await page.evaluate(() => {
        const setItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function(key, value) {
          if (key === "notion-travel-shopping-owner-v1") throw new DOMException("Full", "QuotaExceededError");
          return setItem.call(this, key, value);
        };
      });
      await owner.selectOption("小明");
      await expectCards([items[0].name, items[3].name]);
      await page.getByRole("alert").filter({ hasText: "無法記住選擇" }).waitFor();
      assert.deepEqual(errors, []);
      assert.equal(await cards.count(), 2);
      await context.close();
      console.log(`${width}px: default/all, persistence, zero/one/multiple owners, combined filters/counts, stale preference, offline and storage failure passed`);
    }
    console.log(`Screenshots: ${output}`);
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
