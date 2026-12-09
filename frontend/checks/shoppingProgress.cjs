// Check the real build with local APIs; purchases must stay inside each browser.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");
const { createReviewServer, shopping } = require("./styleReviewServer.cjs");
const { pullToRefresh } = require("./pullToRefresh.cjs");
const PREFIX = "notion-travel-shopping-purchased-v1:";
const output = process.env.CHECK_OUTPUT_DIR || path.resolve(__dirname, "../../docs/shopping-progress");
const teaName = "帶一罐宇治焙茶回家";
const paperName = "一張京都的手印明信片";

async function check() {
  await fs.mkdir(output, { recursive: true });
  const server = createReviewServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  const results = [];
  try {
    for (const [device, viewport] of Object.entries({ desktop: { width: 1440, height: 1000 }, mobile: { width: 390, height: 844 } })) {
      const context = await browser.newContext({ viewport, serviceWorkers: "allow" });
      const page = await context.newPage();
      const errors = [];
      const shoppingRequests = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("request", request => { if (request.url().includes("/.netlify/functions/shopping")) shoppingRequests.push(request.method()); });
      await page.emulateMedia({ reducedMotion: "reduce" });
      const checkbox = name => page.getByRole("checkbox", { name: `已購買：${name}`, exact: true });
      const filter = label => page.getByRole("group", { name: "購買狀態篩選", exact: true }).getByRole("button", { name: new RegExp(`^${label}`) }).click();
      const waitList = () => page.locator(".shopping-card").first().waitFor();
      const refresh = () => pullToRefresh(page);
      const settings = async () => {
        const details = page.locator("details.shopping-settings");
        if (!await details.evaluate(node => node.open)) await details.locator("summary").click();
        await page.getByRole("button", { name: "重設購買進度", exact: true }).click();
      };
      const confirmReset = () => page.getByRole("dialog", { name: "重設購買進度？", exact: true }).getByRole("button", { name: "確定重設", exact: true }).click();
      const offlinePanel = async () => {
        const panel = page.locator("details.offline-panel");
        if (!await panel.evaluate(node => node.open)) await panel.locator("summary").click();
      };

      await page.goto(`${origin}/shopping`);
      await waitList();
      assert.equal(await page.locator(".shopping-card").count(), 3);
      // Descriptions are always visible; searching must not change purchase progress.
      assert.equal(await page.getByText(shopping[0].description, { exact: true }).isVisible(), true);
      assert.equal(await page.locator(".shopping-item-toggle, .shopping-card-arrow").count(), 0);
      const searchLink = page.getByRole("link", { name: `找圖片：${teaName}（Google，新分頁）`, exact: true });
      const searchUrl = new URL(await searchLink.getAttribute("href"));
      assert.equal(searchUrl.searchParams.get("q"), teaName);
      assert.equal(searchUrl.searchParams.get("udm"), "2");
      assert.equal(await searchLink.getAttribute("target"), "_blank");
      assert.equal(await searchLink.getAttribute("rel"), "noopener noreferrer");
      const checkboxBounds = await page.locator(".purchase-check").first().boundingBox();
      const searchBounds = await searchLink.boundingBox();
      assert.ok(checkboxBounds.width >= 44 && checkboxBounds.height >= 44);
      assert.ok(searchBounds.height >= 44);
      assert.ok(checkboxBounds.x + checkboxBounds.width <= searchBounds.x);
      await context.route("https://www.google.com/**", route => route.fulfill({ contentType: "text/html", body: "<title>Image search link check</title>" }));
      const beforeSearch = shoppingRequests.length;
      const popupPromise = page.waitForEvent("popup");
      await searchLink.click();
      const popup = await popupPromise;
      await popup.waitForLoadState();
      assert.equal(new URL(popup.url()).searchParams.get("q"), teaName);
      await popup.close();
      assert.equal(shoppingRequests.length, beforeSearch);
      assert.equal(await checkbox(teaName).isChecked(), false);
      const beforeCheck = shoppingRequests.length;
      await checkbox(teaName).click();
      assert.equal(await page.locator(".shopping-card").count(), 2);
      assert.equal(shoppingRequests.length, beforeCheck);
      await filter("已購買");
      assert.equal(await page.locator(".shopping-card").count(), 1);
      assert.equal(await checkbox(teaName).isChecked(), true);
      await filter("全部");
      assert.equal(await page.locator(".shopping-card").count(), 3);
      await page.screenshot({ path: path.join(output, `${device}-shopping.png`) });

      await page.reload();
      await waitList();
      await filter("全部");
      assert.equal(await checkbox(teaName).isChecked(), true);
      await refresh();
      assert.equal(await checkbox(teaName).isChecked(), true);

      shopping[0].name = "焙茶 & ほうじ茶 + 60g #限定";
      await refresh();
      assert.equal(await checkbox(shopping[0].name).isChecked(), true);
      assert.equal(new URL(await page.locator(".shopping-image-search").first().getAttribute("href")).searchParams.get("q"), shopping[0].name);
      shopping[0].name = teaName;
      shopping.push({ id: "new-item", name: "新增的旅行小物", storeType: "選物店" });
      await refresh();
      assert.equal(await checkbox("新增的旅行小物").isChecked(), false);
      assert.equal(await page.locator(".shopping-card").filter({ hasText: "新增的旅行小物" }).locator(".shopping-description").count(), 0);
      shopping.pop();
      await refresh();

      // Same-browser tabs sync; a separate browser context owns independent progress.
      const otherTab = await context.newPage();
      await otherTab.goto(`${origin}/shopping`);
      await otherTab.getByRole("group", { name: "購買狀態篩選" }).getByRole("button", { name: /^全部/ }).click();
      await checkbox(paperName).click();
      await otherTab.waitForFunction(() => document.querySelectorAll('input[type="checkbox"]:checked').length === 2);
      await otherTab.close();
      const separate = await browser.newContext({ viewport, serviceWorkers: "block" });
      const separatePage = await separate.newPage();
      await separatePage.goto(`${origin}/shopping`);
      await separatePage.getByRole("checkbox", { name: `已購買：${teaName}`, exact: true }).waitFor();
      assert.equal(await separatePage.getByRole("checkbox", { name: `已購買：${teaName}`, exact: true }).isChecked(), false);
      await separate.close();

      await page.getByRole("combobox", { name: "商店類型", exact: true }).selectOption("選物店");
      assert.equal(await page.locator(".shopping-card").count(), 1);
      await settings();
      await page.screenshot({ path: path.join(output, `${device}-reset.png`) });
      await page.getByRole("button", { name: "取消", exact: true }).click();
      assert.equal(await checkbox(paperName).isChecked(), true);
      await settings();
      await confirmReset();
      await page.getByRole("combobox", { name: "商店類型", exact: true }).selectOption("全部商店類型");
      await filter("全部");
      assert.equal(await checkbox(teaName).isChecked(), false);
      assert.equal(await checkbox(paperName).isChecked(), false);

      // Report failed persistence without pretending a change was saved.
      await page.evaluate(prefix => {
        window.originalSetItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function(key, value) {
          if (key.startsWith(prefix)) throw new DOMException("quota", "QuotaExceededError");
          return window.originalSetItem.call(this, key, value);
        };
      }, PREFIX);
      await checkbox(teaName).click();
      await page.getByRole("alert").filter({ hasText: "無法確認購買進度已保存" }).waitFor();
      assert.equal(await checkbox(teaName).isChecked(), false);
      await page.evaluate(() => { Storage.prototype.setItem = window.originalSetItem; });
      await checkbox(teaName).click();
      assert.equal(await checkbox(teaName).isChecked(), true);

      for (const width of [320, 390, 760, 1024, 1440]) {
        await page.setViewportSize({ width, height: viewport.height });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${device}/${width}: overflow`);
      }
      await page.setViewportSize(viewport);

      if (device === "mobile") {
        await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
        await offlinePanel();
        await page.getByRole("button", { name: "儲存供離線使用", exact: true }).click();
        await page.getByRole("status").filter({ hasText: "離線版本已保存" }).waitFor({ timeout: 45000 });
        await page.getByRole("button", { name: "離線使用", exact: true }).click();
        await page.waitForFunction(() => document.querySelector('.usage-options button[aria-pressed="true"]')?.textContent === "離線使用");
        await context.setOffline(true);
        await page.reload();
        await waitList();
        await filter("全部");
        assert.equal(await checkbox(teaName).isChecked(), true);
        assert.equal(await page.getByText(shopping[0].description, { exact: true }).isVisible(), true);
        assert.equal(await page.locator(".shopping-image-search").first().getAttribute("target"), "_blank");
        const offlineRequests = shoppingRequests.length;
        await checkbox(paperName).click();
        assert.equal(await checkbox(paperName).isChecked(), true);
        assert.equal(shoppingRequests.length, offlineRequests);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: path.join(output, "mobile-offline.png"), fullPage: true });
        await page.reload();
        await waitList();
        await filter("全部");
        assert.equal(await checkbox(paperName).isChecked(), true);

        await context.setOffline(false);
        await offlinePanel();
        await page.getByRole("button", { name: "更新離線版本", exact: true }).click();
        await page.getByRole("status").filter({ hasText: "離線版本已保存" }).waitFor({ timeout: 45000 });
        await waitList();
        await filter("全部");
        assert.equal(await checkbox(teaName).isChecked(), true);
        assert.equal(await checkbox(paperName).isChecked(), true);

        await context.setOffline(true);
        const snapshotBefore = await page.evaluate(async () => (await (await (await caches.open("notion-travel-offline-v1")).match("/__offline__/snapshot")).json()).cacheName);
        await page.getByRole("combobox", { name: "商店類型", exact: true }).selectOption("選物店");
        await settings();
        await confirmReset();
        assert.equal(await page.evaluate(prefix => Object.keys(localStorage).filter(key => key.startsWith(prefix)).length, PREFIX), 0);
        assert.equal(await page.evaluate(async () => (await (await (await caches.open("notion-travel-offline-v1")).match("/__offline__/snapshot")).json()).cacheName), snapshotBefore);
        assert.equal(await page.getByRole("button", { name: "離線使用", exact: true }).getAttribute("aria-pressed"), "true");
        await page.getByRole("combobox", { name: "商店類型", exact: true }).selectOption("全部商店類型");
        await filter("全部");
        await checkbox(teaName).click();
        await context.setOffline(false);
        await offlinePanel();
        await page.getByRole("button", { name: "清除離線資料", exact: true }).click();
        await waitList();
        await filter("全部");
        assert.equal(await checkbox(teaName).isChecked(), true);
        assert.equal(await page.getByRole("button", { name: "離線使用", exact: true }).isDisabled(), true);
      }

      assert.ok(shoppingRequests.every(method => method === "GET"), "Browser purchases must never call a write API");
      assert.deepEqual(errors, []);
      results.push({ device, status: "pass", checks: ["always-visible-description", "image-search-separate-tab", "encoded-search-query", "separate-check-and-search", "filter-counts", "reload-refresh-rename", "new-item", "same-browser-tabs", "separate-browser", "reset-all-and-cancel", "storage-failure", "responsive", ...(device === "mobile" ? ["offline-check-reload", "download-preserves-progress", "offline-reset-preserves-download", "clear-download-preserves-progress"] : [])] });
      await context.close();
      console.log(`PASS ${device}: local progress, filters, reload, refresh, reset, storage errors${device === "mobile" ? ", real offline workflow" : ""}`);
    }

    const context = await browser.newContext({ serviceWorkers: "block" });
    await context.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new DOMException("blocked", "SecurityError"); } }));
    const page = await context.newPage();
    await page.goto(`${origin}/shopping`);
    await page.getByRole("alert").filter({ hasText: "無法讀取購買進度" }).waitFor();
    assert.equal(await page.getByRole("checkbox").first().isDisabled(), true);
    await context.close();
    await fs.writeFile(path.join(output, "checks.json"), JSON.stringify(results, null, 2) + "\n");
  } finally {
    shopping[0].name = teaName;
    if (shopping.at(-1).id === "new-item") shopping.pop();
    await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
