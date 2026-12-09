// Verify the real production build using local APIs, including downloaded undated notes.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");
const { createOverviewServer } = require("./tripOverviewServer.cjs");
const output = process.env.CHECK_OUTPUT_DIR || path.resolve(__dirname, "../../docs/trip-overview");

async function check() {
  await fs.mkdir(output, { recursive: true });
  const server = createOverviewServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  const results = [];
  try {
    for (const [device, viewport] of Object.entries({ mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 1000 } })) {
      const context = await browser.newContext({ viewport, timezoneId: "Asia/Taipei", serviceWorkers: "allow" });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      const errors = [];
      const noteRequests = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("request", request => { if (request.url().includes("/.netlify/functions/page?")) noteRequests.push(request.url()); });
      const overview = page.getByRole("region", { name: "旅程概覽", exact: true });
      const pending = overview.getByRole("button", { name: /^待確認預約/ });
      const undated = overview.getByRole("button", { name: /^未排日期/ });
      const sheet = page.getByRole("dialog", { name: /^待確認預約/ });
      const first = page.getByRole("button", { name: "在鴨川旁，喝一杯早晨", exact: true });
      const openSettings = async () => { await page.locator(".site-brand").click(); };
      const scrollTop = () => page.evaluate(() => window.scrollTo(0, 0));
      const jump = async (name, id) => {
        await pending.click();
        await sheet.getByRole("button").filter({ hasText: name }).click();
        await page.locator(`#trip-card-${id}`).waitFor();
        await page.waitForFunction(target => document.activeElement?.closest("article")?.id === `trip-card-${target}`, id);
        const bounds = await page.locator(`#trip-card-${id}`).boundingBox();
        assert.ok(bounds.y >= 0 && bounds.y < viewport.height, "Jump must make the destination visible");
        assert.equal(await page.locator(`#trip-card-${id}`).evaluate(node => node.classList.contains("card--located")), true);
        assert.equal(await sheet.count(), 0);
      };

      await page.goto(origin);
      await first.waitFor();
      assert.match(await overview.innerText(), /5 個行程日/);
      assert.match(await overview.innerText(), /11 項行程/);
      assert.equal(await page.locator(".date-tabs button").count(), 5);
      assert.equal(await page.locator(".date-tabs").getByRole("button", { name: /未分類|未排日期/ }).count(), 0);
      assert.match(await pending.innerText(), /3/);
      assert.match(await undated.innerText(), /2/);
      await page.screenshot({ path: path.join(output, `${device}-overview.png`) });
      if (device === "mobile") {
        const bounds = await page.locator(".trip-overview").boundingBox();
        assert.ok(bounds.height <= 135, `Overview should stay compact: ${bounds.height}px`);
        const firstCard = await page.locator(".card-summary").first().boundingBox();
        assert.ok(firstCard.y < (await page.locator(".site-header").boundingBox()).height + 284, `First itinerary starts at ${firstCard.y}px`);
      }
      await pending.focus();
      await page.keyboard.press("Enter");
      assert.equal(await sheet.locator(".reservation-list li").count(), 3);
      assert.deepEqual(await sheet.locator(".reservation-row-name").allTextContents(), ["清水寺與二年坂", "宇治抹茶與平等院", "雨天，去京都市京瓷美術館"]);
      assert.equal(await page.evaluate(() => document.body.style.overflow), "hidden");
      assert.equal(noteRequests.length, 0, "Opening the index must not fetch notes");
      await page.screenshot({ path: path.join(output, `${device}-reservations.png`) });
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => document.body.style.overflow !== "hidden");
      assert.equal(await pending.evaluate(node => node === document.activeElement), true);

      await jump("宇治抹茶與平等院", "day-2");
      assert.match(await page.locator('.date-tabs [aria-current="date"]').innerText(), /^4\/15/);
      await page.screenshot({ path: path.join(output, `${device}-located.png`) });
      await jump("清水寺與二年坂", "temple");
      await undated.click();
      assert.equal(await page.locator(".card").count(), 2);
      assert.equal(await page.locator('.date-tabs [aria-current="date"]').count(), 0);
      await page.getByRole("heading", { name: "未排日期", exact: true }).waitFor();
      const rainy = page.getByRole("button", { name: "雨天，去京都市京瓷美術館", exact: true });
      await rainy.click();
      await page.locator(".content-image").evaluate(image => image.decode());
      assert.match(await page.locator("#trip-card-rainy-day").getByRole("link", { name: /地圖/ }).getAttribute("href"), /KYOCERA/);
      await scrollTop();
      await page.screenshot({ path: path.join(output, `${device}-undated.png`), fullPage: true });
      await page.getByRole("button", { name: "返回日期行程", exact: true }).click();
      assert.match(await page.locator('.date-tabs [aria-current="date"]').innerText(), /^4\/12/);
      await jump("雨天，去京都市京瓷美術館", "rainy-day");
      await page.getByRole("button", { name: "返回日期行程", exact: true }).click();
      assert.match(await page.locator('.date-tabs [aria-current="date"]').innerText(), /^4\/12/);

      for (const width of [320, 390, 760, 1024, 1440]) {
        await page.setViewportSize({ width, height: viewport.height });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `Page overflow at ${width}px`);
        await pending.click();
        assert.equal(await sheet.evaluate(node => node.scrollWidth <= node.clientWidth), true, `Sheet overflow at ${width}px`);
        await sheet.getByRole("button", { name: "關閉", exact: true }).click();
      }
      await page.setViewportSize(viewport);
      await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
      await openSettings();
      await page.getByRole("button", { name: "儲存供離線使用", exact: true }).click();
      await page.getByRole("status").filter({ hasText: "離線版本已保存" }).waitFor({ timeout: 45000 });
      await page.getByRole("button", { name: "離線使用", exact: true }).click();
      await context.setOffline(true);
      await page.reload();
      await first.waitFor();
      const before = noteRequests.length;
      await jump("雨天，去京都市京瓷美術館", "rainy-day");
      await rainy.click();
      await page.locator(".content-image").evaluate(image => image.decode());
      assert.equal(noteRequests.length, before, "Offline notes must come from the saved snapshot");
      await page.locator(".image-button").click();
      await page.locator(".image-modal").waitFor();
      await page.locator(".image-modal-close").click();
      await scrollTop();
      await page.screenshot({ path: path.join(output, `${device}-offline.png`), fullPage: true });
      assert.deepEqual(errors, []);
      results.push({ device, status: "pass", checks: ["hierarchy-and-counts", "date-only-tabs", "exact-reservation-status", "keyboard-and-escape", "cross-date-jump-and-highlight", "undated-return-notes-map", "responsive-320-to-1440", "offline-index-jump-notes-images"] });
      await context.close();
      console.log(`PASS ${device}: overview, reservation index, jump, undated notes, maps and offline snapshot`);
    }

    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
    const page = await context.newPage();
    let items = [{ id: "only", name: "唯一的未排日期行程", date: "", ticketStatus: "未預定" }];
    await page.route("**/.netlify/functions/notion?*", route => route.fulfill({ json: items }));
    await page.goto(origin);
    await page.getByRole("button", { name: "唯一的未排日期行程", exact: true }).waitFor();
    assert.equal(await page.locator(".date-tabs").count(), 0);
    assert.equal(await page.getByRole("button", { name: "返回日期行程", exact: true }).count(), 0);
    items = [{ id: "done", name: "不需待確認的行程", date: "2027-04-12", ticketStatus: "已預定" }];
    await page.reload();
    await page.getByRole("button", { name: "不需待確認的行程", exact: true }).waitFor();
    assert.equal(await page.locator(".overview-actions").count(), 0);
    items = [];
    await page.reload();
    await page.getByText("目前沒有可顯示的行程", { exact: true }).waitFor();
    assert.equal(await page.locator(".overview-actions").count(), 0);
    items = Array.from({ length: 40 }, (_, index) => ({ id: `long-${index}`, name: `長清單測試行程 ${index + 1}`, date: "2027-04-12", ticketStatus: "未預定", order: index }));
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.reload();
    await page.getByRole("button", { name: /^待確認預約/ }).click();
    const longSheet = page.getByRole("dialog", { name: /^待確認預約/ });
    await longSheet.locator("li").last().scrollIntoViewIfNeeded();
    const sheetBounds = await longSheet.boundingBox();
    const closeBounds = await longSheet.getByRole("button", { name: "關閉", exact: true }).boundingBox();
    assert.ok(closeBounds.y >= sheetBounds.y && closeBounds.y < sheetBounds.y + sheetBounds.height, "Long lists must keep the close action visible");
    await longSheet.locator("li").last().getByRole("button").click();
    await page.waitForFunction(() => {
      const card = document.querySelector("#trip-card-long-39");
      return card && card.getBoundingClientRect().top >= 0 && card.getBoundingClientRect().top < innerHeight;
    });
    await page.unroute("**/.netlify/functions/notion?*");
    server.scenario.trips = "error";
    await page.reload();
    await page.locator(".state-card--error").waitFor();
    assert.equal(await page.locator(".trip-overview").count(), 0, "Failed reads must not look like zero pending reservations");
    await context.close();
    await fs.writeFile(path.join(output, "checks.json"), JSON.stringify({ devices: results, states: ["only-undated", "no-quick-actions", "empty", "long-sheet-and-smooth-jump", "read-error"] }, null, 2) + "\n");
  } finally {
    await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
