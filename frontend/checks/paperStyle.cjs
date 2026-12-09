// Check the real production app against the isolated local demonstration server.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");
const { createReviewServer } = require("./styleReviewServer.cjs");
const output = process.env.CHECK_OUTPUT_DIR || path.resolve(__dirname, "../../docs/style-review");

async function check() {
  await fs.mkdir(output, { recursive: true });
  const server = createReviewServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  const results = [];
  try {
    for (const [device, viewport] of Object.entries({ desktop: { width: 1440, height: 1080 }, mobile: { width: 390, height: 844 } })) {
      const context = await browser.newContext({ viewport, serviceWorkers: "allow" });
      const page = await context.newPage();
      await page.emulateMedia({ reducedMotion: "reduce" });
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      const openOffline = async () => {
        const panel = page.locator("details.offline-panel");
        if (!await panel.evaluate(node => node.open)) await panel.locator("summary").click();
      };
      await page.goto(origin);
      const first = page.getByRole("button", { name: "在鴨川旁，喝一杯早晨", exact: true });
      await first.waitFor();
      const summary = page.getByLabel("旅行日期摘要", { exact: true });
      assert.match(await summary.innerText(), /5 個行程日/);
      assert.match(await summary.innerText(), /2027\.04\.12 — 04\.16/);
      assert.match(await summary.innerText(), /9 項行程/);
      if (device === "mobile") {
        assert.equal(await page.locator(".travel-illustration").count(), 0, "No mobile cover illustration");
        assert.equal(await page.locator(".page--trips .hero").count(), 0, "No mobile decorative title");
        const bounds = await page.locator(".card-summary").first().boundingBox();
        assert.ok(bounds.y < (await page.locator(".site-header").boundingBox()).height + 284, `First mobile itinerary must be near the top: ${bounds.y}`);
      } else {
        await first.click();
        await page.locator(".content-image").evaluate(image => image.decode());
      }
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: path.join(output, `${device}-trips.png`) });
      await page.screenshot({ path: path.join(output, `${device}-trips-full.png`), fullPage: true });
      if (device === "mobile") {
        await first.click();
        await page.locator(".content-image").evaluate(image => image.decode());
        await page.screenshot({ path: path.join(output, "mobile-note.png"), fullPage: true });
      }
      await page.getByRole("button", { name: "展示筆記插畫", exact: true }).click();
      await page.locator(".image-modal").waitFor();
      assert.equal(await page.locator(".image-modal-close").evaluate(node => getComputedStyle(node).backgroundColor), "rgb(255, 251, 245)");
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "購物清單", exact: true }).click();
      await page.getByText("挑一款適合每天喝的焙茶，小罐裝也方便分享。", { exact: true }).waitFor();
      await page.screenshot({ path: path.join(output, `${device}-shopping.png`), fullPage: device === "desktop" });
      await page.getByRole("combobox", { name: "商店類型", exact: true }).selectOption("選物店");
      assert.equal(await page.locator(".shopping-card").count(), 1);
      await page.goBack();
      await first.waitFor();
      for (const width of [320, 390, 760, 1024, 1440]) {
        await page.setViewportSize({ width, height: viewport.height });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `trips/${width} overflow`);
      }
      await page.setViewportSize(viewport);

      // Existing saved versions can retain old CSS; online refresh must restore the new style without losing data.
      if (device === "mobile") {
        await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
        await page.locator("details.offline-panel > summary").click();
        await page.getByRole("button", { name: "儲存供離線使用", exact: true }).click();
        await page.getByRole("status").filter({ hasText: "離線版本已保存" }).waitFor({ timeout: 45000 });
        await page.getByRole("button", { name: "離線使用", exact: true }).click();
        await context.setOffline(true);
        await page.reload();
        await first.click();
        await page.locator(".content-image").evaluate(image => image.decode());
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: path.join(output, "mobile-offline.png"), fullPage: true });
        const snapshotName = await page.evaluate(async () => {
          const data = await (await (await caches.open("notion-travel-offline-v1")).match("/__offline__/snapshot")).json();
          const cssUrl = document.querySelector('link[rel="stylesheet"]').href;
          for (const name of ["notion-travel-shell-v2", data.cacheName]) {
            const cache = await caches.open(name);
            const css = await cache.match(cssUrl);
            if (!css) throw new Error(`Missing stylesheet in ${name}`);
            await cache.put(cssUrl, new Response(await css.text() + "\nbody{background:#fff8fb}", { headers: { "Content-Type": "text/css" } }));
          }
          return data.cacheName;
        });
        await page.reload();
        await first.waitFor();
        assert.equal(await page.locator("body").evaluate(node => getComputedStyle(node).backgroundColor), "rgb(255, 248, 251)");
        await context.setOffline(false);
        await openOffline();
        await page.getByRole("button", { name: "連線使用", exact: true }).click();
        await page.waitForFunction(() => document.querySelector('.usage-options button[aria-pressed="true"]')?.textContent === "連線使用");
        await page.reload();
        await first.waitFor();
        assert.equal(await page.locator("body").evaluate(node => getComputedStyle(node).backgroundColor), "rgb(248, 241, 231)");
        assert.equal(await page.evaluate(async () => (await (await (await caches.open("notion-travel-offline-v1")).match("/__offline__/snapshot")).json()).cacheName), snapshotName);
      }

      // Render states that the successful mock page does not normally show.
      server.scenario.trips = "empty";
      await openOffline();
      await page.getByRole("button", { name: "連線使用", exact: true }).click();
      await page.getByText("目前沒有可顯示的行程", { exact: true }).waitFor();
      assert.match(await summary.innerText(), /0 個行程日/);
      assert.match(await summary.innerText(), /尚無日期/);
      server.scenario.trips = "error";
      await page.getByRole("button", { name: "連線使用", exact: true }).click();
      await page.locator(".state-card--error").waitFor();
      assert.equal(await page.locator(".state-card--error").evaluate(node => getComputedStyle(node).color), "rgb(143, 62, 46)");
      await page.screenshot({ path: path.join(output, `${device}-error.png`), fullPage: true });
      server.scenario.trips = "normal";
      await page.getByRole("button", { name: "連線使用", exact: true }).click();
      await first.waitFor();
      server.scenario.shopping = "unconfigured";
      await page.getByRole("button", { name: "購物清單", exact: true }).click();
      await page.getByText("購買清單尚未啟用，完成 README 的選用設定後即可使用。", { exact: true }).waitFor();
      server.scenario.shopping = "normal";
      assert.deepEqual(errors, [], `${device}: browser errors`);
      results.push({ device, status: "pass", checks: ["actual-date-summary", "mobile-no-cover", "compact-itinerary", "responsive-320-to-1440", "notes-and-images", "shopping-filter", "browser-back", "empty-error-unconfigured", ...(device === "mobile" ? ["real-offline-images", "cached-style-upgrade-preserves-snapshot"] : [])] });
      await context.close();
      console.log(`PASS ${device}: production UI, summary, notes, shopping, responsive and state checks`);
    }
    await fs.writeFile(path.join(output, "checks.json"), JSON.stringify(results, null, 2) + "\n");
  } finally {
    await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
