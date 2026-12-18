// Run against the real build with local demonstration APIs, without Notion credentials.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");
const { createReviewServer } = require("./styleReviewServer.cjs");
const output = process.env.CHECK_OUTPUT_DIR || path.resolve(__dirname, "../../docs/mode-controls");

async function check() {
  await fs.mkdir(output, { recursive: true });
  const server = createReviewServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  const results = [];
  try {
    for (const [device, viewport] of Object.entries({ mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 1000 } })) {
      const context = await browser.newContext({ viewport, serviceWorkers: "allow" });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      const source = state => page.locator(`.site-brand[data-source="${state}"]`);
      const panel = page.locator("#offline-settings");
      const openSettings = async () => {
        await page.locator(".site-brand").click();
        assert.equal(await panel.evaluate(node => node.open), true);
        assert.equal(await page.evaluate(() => document.activeElement === document.querySelector("#offline-settings > summary")), true);
        const bounds = await panel.locator("summary").boundingBox();
        assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= viewport.height, "Settings shortcut must move focus and scroll into view");
      };
      const top = () => page.evaluate(() => window.scrollTo(0, 0));
      const first = page.getByRole("button", { name: "在鴨川旁，喝一杯早晨", exact: true });
      await page.goto(origin);
      await first.waitFor();
      await source("online").waitFor();
      assert.equal(await panel.evaluate(node => node.open), false);
      assert.equal(await page.getByRole("button", { name: "連線使用", exact: true }).isVisible(), false);
      assert.equal(await page.getByRole("complementary", { name: "資料連線狀態" }).count(), 0);
      assert.equal(await page.locator(".usage-toolbar").evaluate(node => Boolean(node.closest("#offline-settings"))), true);
      const header = await page.locator(".site-header").boundingBox();
      const main = await page.locator("main").boundingBox();
      assert.equal(main.y, header.y + header.height, "No persistent toolbar may occupy the space above main content");
      assert.ok((await page.locator(".site-brand").boundingBox()).height >= 44, "Status shortcut must remain easy to tap");
      if (device === "mobile") {
        const tabs = page.locator(".site-nav button");
        assert.deepEqual(await tabs.allTextContents(), ["行程", "購物", "行李"]);
        const brand = await page.locator(".site-brand").boundingBox();
        for (const tab of await tabs.all()) {
          const bounds = await tab.boundingBox();
          assert.ok(bounds.width >= 44 && bounds.height >= 44);
          assert.ok(bounds.x >= brand.x + brand.width && bounds.x + bounds.width <= viewport.width);
          assert.ok(bounds.y < brand.y + brand.height && bounds.y + bounds.height > brand.y);
        }
        const firstCard = await page.locator(".card-summary").first().boundingBox();
        assert.ok(firstCard.y < header.height + 284, `First itinerary starts at ${firstCard.y}px`);
      }
      await page.screenshot({ path: path.join(output, `${device}-online.png`) });

      // The same shortcut works from a keyboard and transfers focus to the expanded settings.
      await page.locator(".site-brand").focus();
      await page.keyboard.press("Enter");
      assert.equal(await panel.evaluate(node => node.open), true);
      assert.equal(await panel.locator("summary").evaluate(node => node === document.activeElement), true);
      assert.equal(await page.getByRole("button", { name: "離線使用", exact: true }).isDisabled(), true);
      await page.screenshot({ path: path.join(output, `${device}-settings.png`) });
      await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
      await page.getByRole("button", { name: "儲存供離線使用", exact: true }).click();
      await page.getByRole("status").filter({ hasText: "離線版本已保存" }).waitFor({ timeout: 45000 });
      await page.getByRole("button", { name: "離線使用", exact: true }).click();
      await source("offline").waitFor();
      assert.equal(await page.evaluate(() => navigator.onLine), true, "Offline source must remain visible even with network available");
      assert.equal(await page.locator(".offline-notice").count(), 0, "Manual offline use must not add a permanent banner");
      await panel.locator("summary").click();
      await top();
      await page.screenshot({ path: path.join(output, `${device}-offline.png`) });

      await context.setOffline(true);
      await page.reload();
      await first.waitFor();
      await source("offline").waitFor();
      await openSettings();
      assert.equal(await page.getByRole("button", { name: "離線使用", exact: true }).getAttribute("aria-pressed"), "true");
      await page.getByRole("button", { name: "購物", exact: true }).click();
      await page.getByRole("checkbox", { name: "已購買：帶一罐宇治焙茶回家", exact: true }).click();
      await page.getByRole("group", { name: "購買狀態篩選" }).getByRole("button", { name: /^已購買/ }).click();
      assert.equal(await page.getByRole("checkbox").first().isChecked(), true);
      await panel.locator("summary").click();
      await top();
      await page.screenshot({ path: path.join(output, `${device}-shopping.png`) });
      await context.setOffline(false);
      await openSettings();
      await page.getByRole("button", { name: "連線使用", exact: true }).click();
      await source("online").waitFor();
      await page.getByRole("button", { name: "行程", exact: true }).click();
      await first.waitFor();

      // HTTP failures retain a visible recovery action; fallback is still an offline data source.
      server.scenario.trips = "error";
      await page.reload();
      await source("error").waitFor();
      await top();
      await page.screenshot({ path: path.join(output, `${device}-error.png`) });
      await page.getByRole("button", { name: "查看已保存版本", exact: true }).click();
      await first.waitFor();
      await source("offline").waitFor();
      await openSettings();
      assert.equal(await page.getByRole("button", { name: "連線使用", exact: true }).getAttribute("aria-pressed"), "true");
      await page.getByText("目前暫用已保存版本；連線恢復後會重新讀取線上資料。", { exact: true }).waitFor();
      server.scenario.trips = "normal";
      await page.getByRole("button", { name: "重試線上資料", exact: true }).click();
      await first.waitFor();
      await source("online").waitFor();
      assert.equal(await page.locator(".offline-notice").count(), 0);

      await context.setOffline(true);
      await source("offline").waitFor();
      await page.reload();
      await first.waitFor();
      await source("offline").waitFor();
      await openSettings();
      assert.equal(await page.getByRole("button", { name: "連線使用", exact: true }).getAttribute("aria-pressed"), "true");
      await context.setOffline(false);
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
      await source("online").waitFor();
      await first.waitFor();
      for (const width of [320, 390, 760, 1024, 1440]) {
        await page.setViewportSize({ width, height: viewport.height });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `Overflow at ${width}px`);
      }
      assert.deepEqual(errors, []);
      results.push({ device, status: "pass", checks: ["compact-header", "footer-only-controls", "keyboard-and-touch-shortcut", "manual-offline-with-network", "offline-reload-and-shopping", "http-error-and-fallback", "automatic-fallback-source", "network-recovery", "responsive"] });
      await context.close();
      console.log(`PASS ${device}: compact status, footer shortcut, saved preference, fallback, recovery and offline shopping`);
    }

    server.scenario.trips = "error";
    const context = await browser.newContext({ serviceWorkers: "block" });
    const page = await context.newPage();
    await page.goto(origin);
    await page.locator('.site-brand[data-source="error"]').waitFor();
    await page.getByRole("complementary", { name: "資料連線狀態" }).getByText(/尚未保存離線版本/).waitFor();
    await context.close();
    await fs.writeFile(path.join(output, "checks.json"), JSON.stringify(results, null, 2) + "\n");
  } finally {
    await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

check().catch(error => { console.error(error); process.exitCode = 1; });
