// Run against the production build with local APIs; no Notion credentials are used.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require("playwright");
const { createReviewServer } = require("./styleReviewServer.cjs");
const { pullToRefresh } = require("./pullToRefresh.cjs");
const PREFIX = "notion-travel-packing-progress-v1:";
const fixture = [
  { id: "passport", name: "護照", category: "證件與隨身用品", description: "出發前確認已放入隨身包" },
  { id: "wallet", name: "錢包", category: "證件與隨身用品" },
  { id: "lens", name: "隱形眼鏡", category: "個人用品" },
  { id: "clothes", name: "換洗衣物", category: "衣物", description: "依天數準備" },
  { id: "charger", name: "手機充電器", category: "電子用品" },
  { id: "camera", name: "相機與備用電池以及充電設備", category: "電子用品", description: "確認充電與收納，這是一段較長的提醒文字，用來確認窄螢幕也能正常閱讀。" }
];

async function gesture(page, row, dx, dy = 0, cancel = false) {
  await row.scrollIntoViewIfNeeded();
  const bounds = await row.boundingBox();
  const x = dx > 0 ? bounds.x + 48 : bounds.x + bounds.width - 24;
  const y = bounds.y + Math.min(30, bounds.height / 2);
  const session = await page.context().newCDPSession(page);
  try {
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 0 }] });
    for (let step = 1; step <= 8; step++) {
      await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + dx * step / 8, y: y + dy * step / 8, id: 0 }] });
    }
    await session.send("Input.dispatchTouchEvent", { type: cancel ? "touchCancel" : "touchEnd", touchPoints: [] });
    // Allow React and compositor hit-test regions to settle before the next gesture.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  } finally { await session.detach(); }
}

async function check() {
  const output = process.env.CHECK_OUTPUT_DIR || path.join(os.tmpdir(), "notion-travel-packing");
  await fs.mkdir(output, { recursive: true });
  const server = createReviewServer({ tripItems: [], tripTitle: "2027 年的旅行，一起準備出發", packingItems: fixture });
  const requests = [];
  server.on("request", req => { if (req.url.startsWith("/.netlify/functions/")) requests.push(req.url); });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : { channel: "msedge" }) });
  try {
    for (const mobile of [true, false]) {
      server.scenario.packing = "normal";
      server.scenario.packingItems = fixture;
      const context = await browser.newContext({ viewport: { width: mobile ? 390 : 1440, height: 844 }, hasTouch: mobile, isMobile: mobile, serviceWorkers: "allow" });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.emulateMedia({ reducedMotion: "reduce" });
      const checkbox = name => page.getByRole("checkbox", { name: `已放入行李：${name}`, exact: true });
      const row = name => page.locator(".packing-row").filter({ has: checkbox(name) });
      const skip = name => page.getByRole("button", { name: `這次不帶：${name}`, exact: true });
      const waitList = () => checkbox("護照").waitFor();
      const openSettings = async () => {
        const panel = page.locator(".offline-panel");
        if (!await panel.evaluate(node => node.open)) await panel.locator("summary").click();
      };

      await page.goto(`${origin}/packing`);
      await waitList();
      assert.equal(await page.locator(".packing-row").count(), fixture.length);
      assert.equal(await page.getByRole("navigation").getByRole("button").count(), 3);
      const beforeToggle = requests.length;
      await row("護照").locator(".packing-item-name").click();
      assert.equal(await checkbox("護照").isChecked(), true);
      assert.equal(requests.length, beforeToggle, "Checking must stay local");
      await page.reload();
      await waitList();
      assert.equal(await checkbox("護照").isChecked(), true);

      const cachedRequests = requests.filter(url => url.includes("/packing")).length;
      await page.getByRole("navigation").getByRole("button", { name: "購物", exact: true }).click();
      await page.locator(".shopping-card").first().waitFor();
      await page.getByRole("navigation").getByRole("button", { name: "行李", exact: true }).click();
      await waitList();
      assert.equal(requests.filter(url => url.includes("/packing")).length, cachedRequests);
      await page.goBack();
      await page.locator(".page--shopping").waitFor();
      await page.goForward();
      await waitList();

      if (mobile) {
        const beforeSwipe = requests.filter(url => url.includes("/packing")).length;
        await gesture(page, row("隱形眼鏡"), -130);
        assert.equal(await row("隱形眼鏡").evaluate(node => node.classList.contains("packing-row--open")), true);
        assert.equal(await checkbox("隱形眼鏡").isChecked(), false);
        assert.equal(await page.locator(".packing-row").count(), fixture.length, "Swipe only reveals an action");
        assert.equal(requests.filter(url => url.includes("/packing")).length, beforeSwipe, "Swipe must not refresh");
        const nameBounds = await row("隱形眼鏡").locator(".packing-item-name").boundingBox();
        const skipBounds = await skip("隱形眼鏡").boundingBox();
        assert.ok(nameBounds.x >= 16 && nameBounds.x + nameBounds.width <= skipBounds.x, "Revealing an action must keep the item name readable");
        await page.screenshot({ path: path.join(output, "mobile-swipe.png"), fullPage: true });
        await gesture(page, row("隱形眼鏡"), 110);
        assert.equal(await page.locator(".packing-row--open").count(), 0);
        await gesture(page, row("隱形眼鏡"), -130);
        await page.waitForFunction(() => document.querySelector('.packing-row--open [aria-label="已放入行李：隱形眼鏡"]'));
        await gesture(page, row("錢包"), -130);
        await page.waitForFunction(() => document.querySelector('.packing-row--open [aria-label="已放入行李：錢包"]'));
        assert.equal(await page.locator(".packing-row--open").count(), 1);
        await page.locator(".packing-heading h1").click();
        assert.equal(await page.locator(".packing-row--open").count(), 0);
        await gesture(page, row("隱形眼鏡"), -130, 0, true);
        assert.equal(await page.locator(".packing-row--open").count(), 0);
        await gesture(page, row("護照"), -10, -100);
        assert.equal(await checkbox("護照").isChecked(), true);
        assert.equal(await page.locator(".packing-row--open").count(), 0);
        await gesture(page, row("隱形眼鏡"), -130);
      }

      await skip("隱形眼鏡").click();
      assert.equal(await checkbox("隱形眼鏡").count(), 0);
      const undoBounds = await page.getByRole("button", { name: "復原", exact: true }).boundingBox();
      assert.ok(undoBounds.y >= 0 && undoBounds.y + undoBounds.height <= 844, "Undo must remain in the viewport");
      await page.getByRole("button", { name: "復原", exact: true }).click();
      assert.equal(await checkbox("隱形眼鏡").isChecked(), false);
      if (mobile) await page.getByRole("button", { name: "調整清單", exact: true }).click();
      await skip("隱形眼鏡").click();
      if (mobile) await page.getByRole("button", { name: "完成調整", exact: true }).click();
      await page.reload();
      await waitList();
      assert.equal(await checkbox("隱形眼鏡").count(), 0);
      const skipped = page.locator(".packing-skipped");
      await skipped.locator("summary").click();
      await page.getByRole("button", { name: "放回清單：隱形眼鏡", exact: true }).click();
      assert.equal(await checkbox("隱形眼鏡").isChecked(), false);

      // A failed write must not pretend to skip or uncheck an item.
      await page.evaluate(() => {
        const original = Storage.prototype.setItem;
        window.restoreStorage = () => { Storage.prototype.setItem = original; };
        Storage.prototype.setItem = function (key, value) { if (key.startsWith("notion-travel-packing-progress")) throw new Error("quota"); return original.call(this, key, value); };
      });
      await checkbox("錢包").click();
      assert.equal(await checkbox("錢包").isChecked(), false);
      assert.equal(await page.getByRole("alert").isVisible(), true);
      await page.evaluate(() => window.restoreStorage());
      await checkbox("錢包").click();
      assert.equal(await checkbox("錢包").isChecked(), true);

      if (mobile) await page.getByRole("button", { name: "調整清單", exact: true }).click();
      else await skip("錢包").focus();
      if (mobile) await skip("錢包").click();
      else await page.keyboard.press("Enter");
      await page.getByRole("button", { name: "復原", exact: true }).click();
      assert.equal(await checkbox("錢包").isChecked(), true, "Undo must restore a previously packed state");
      if (mobile) await page.getByRole("button", { name: "完成調整", exact: true }).click();

      if (mobile) await gesture(page, row("隱形眼鏡"), -130);
      await skip("隱形眼鏡").click();
      await page.evaluate(() => localStorage.setItem("notion-travel-shopping-purchased-v1:tea", "1"));
      await page.locator(".packing-settings summary").click();
      await page.getByRole("button", { name: "重設行李勾選", exact: true }).click();
      await page.getByRole("dialog").getByRole("button", { name: "取消", exact: true }).click();
      assert.equal(await checkbox("護照").isChecked(), true);
      await page.getByRole("button", { name: "重設行李勾選", exact: true }).click();
      await page.getByRole("dialog").getByRole("button", { name: "確定重設", exact: true }).click();
      assert.equal(await checkbox("護照").isChecked(), false);
      assert.equal(await checkbox("隱形眼鏡").count(), 0);
      assert.equal(await page.evaluate(() => localStorage.getItem("notion-travel-shopping-purchased-v1:tea")), "1");
      await checkbox("護照").check();

      server.scenario.packingItems = [...fixture, { id: "new", name: "雨傘", category: "其他用品" }];
      const refresh = async () => {
        await page.evaluate(() => window.scrollTo(0, 0));
        if (mobile) await pullToRefresh(page);
        else await page.getByRole("button", { name: "更新清單", exact: true }).click();
      };
      await refresh();
      await checkbox("雨傘").waitFor();
      assert.equal(await checkbox("護照").isChecked(), true);
      server.scenario.packing = "error";
      await refresh();
      await page.getByRole("alert").filter({ hasText: "更新失敗" }).waitFor();
      assert.equal(await checkbox("雨傘").isVisible(), true);
      server.scenario.packing = "normal";
      await refresh();
      await page.waitForFunction(() => !document.querySelector(".refresh-error"));

      for (const width of [320, 390, 760, 1440]) {
        await page.setViewportSize({ width, height: 844 });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `No overflow at ${width}px`);
        const brand = await page.locator(".site-brand").boundingBox();
        const nav = await page.locator(".site-nav").boundingBox();
        if (width <= 760) assert.ok(nav.x >= brand.x + brand.width || nav.y >= brand.y + brand.height, "Mobile tabs must not collide with brand");
      }
      await page.setViewportSize({ width: mobile ? 390 : 1440, height: 844 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: path.join(output, mobile ? "mobile-packing.png" : "desktop-packing.png"), fullPage: true });

      // Local state synchronizes between tabs, but not between independent browsers.
      const tab = await context.newPage();
      await tab.goto(`${origin}/packing`);
      await tab.getByRole("checkbox", { name: "已放入行李：錢包", exact: true }).check();
      await page.waitForFunction(() => document.querySelector('[aria-label="已放入行李：錢包"]').checked);
      await tab.close();
      const other = await browser.newContext();
      const otherPage = await other.newPage();
      await otherPage.goto(`${origin}/packing`);
      assert.equal(await otherPage.getByRole("checkbox", { name: "已放入行李：護照", exact: true }).isChecked(), false);
      await other.close();

      await openSettings();
      await page.getByRole("button", { name: "儲存供離線使用", exact: true }).click();
      await page.getByRole("button", { name: "更新離線版本", exact: true }).waitFor();
      await page.getByRole("button", { name: "離線使用", exact: true }).click();
      await context.setOffline(true);
      await page.reload();
      await waitList();
      assert.equal(await checkbox("護照").isChecked(), true);
      assert.equal(await checkbox("隱形眼鏡").count(), 0);
      await checkbox("護照").uncheck();
      await page.reload();
      await waitList();
      assert.equal(await checkbox("護照").isChecked(), false);
      const savedBefore = await page.evaluate(async () => {
        const store = await caches.open("notion-travel-offline-v1");
        const saved = await (await store.match("/__offline__/snapshot")).json();
        const count = saved.packing.length;
        delete saved.packing;
        await store.put("/__offline__/snapshot", Response.json(saved));
        return count;
      });
      assert.equal(savedBefore, fixture.length + 1);
      await page.reload();
      await page.getByText("這份離線版本尚未包含行李清單", { exact: false }).waitFor();
      await page.getByRole("navigation").getByRole("button", { name: "購物", exact: true }).click();
      await page.locator(".shopping-card").first().waitFor();
      await context.setOffline(false);
      await openSettings();
      await page.getByRole("button", { name: "清除離線資料", exact: true }).click();
      assert.equal(await page.evaluate(key => localStorage.getItem(key), `${PREFIX}lens`), "skipped");
      assert.deepEqual(errors, []);
      await context.close();
      console.log(`${mobile ? "Mobile touch" : "Desktop"}: progress, skip/undo/restore, cache, storage failure, reset, responsive layout and offline compatibility passed`);
    }

    for (const scenario of ["unconfigured", "error", "empty", "blocked-storage"]) {
      server.scenario.packing = scenario === "empty" || scenario === "blocked-storage" ? "normal" : scenario;
      server.scenario.packingItems = scenario === "empty" ? [] : fixture;
      const context = await browser.newContext();
      if (scenario === "blocked-storage") await context.addInitScript(() => { Storage.prototype.getItem = () => { throw new Error("blocked"); }; });
      const page = await context.newPage();
      await page.goto(`${origin}/packing`);
      if (scenario === "unconfigured") await page.getByText("行李清單尚未啟用", { exact: false }).waitFor();
      if (scenario === "empty") await page.getByText("目前沒有行李項目", { exact: false }).waitFor();
      if (scenario === "error") {
        await page.getByText("行李清單載入失敗，請稍後再試。", { exact: false }).waitFor();
        server.scenario.packing = "normal";
        await page.getByRole("button", { name: "重試", exact: true }).click();
        await page.getByRole("checkbox", { name: "已放入行李：護照", exact: true }).waitFor();
      }
      if (scenario === "blocked-storage") {
        // An empty storage has no values to read, so force one entry before reloading.
        await page.evaluate(() => Storage.prototype.setItem.call(localStorage, "notion-travel-packing-progress-v1:passport", "packed"));
        await page.reload();
        await page.getByText("無法讀取行李進度", { exact: false }).waitFor();
        assert.equal(await page.getByRole("checkbox", { name: "已放入行李：護照", exact: true }).isDisabled(), true);
      }
      await context.close();
    }
    console.log(`Unconfigured, empty, initial error/retry and blocked storage passed. Screenshots: ${output}`);
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
