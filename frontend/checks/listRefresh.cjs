// Run after npm run build with Playwright available; uses local fixture APIs only.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require("playwright");
const { createReviewServer } = require("./styleReviewServer.cjs");

async function check() {
  const output = process.env.CHECK_OUTPUT_DIR || path.join(os.tmpdir(), "notion-travel-list-refresh");
  await fs.mkdir(output, { recursive: true });
  const trips = [
    { id: "a", name: "第一天 v1", date: "2027-04-12", lastEditedTime: "v1" },
    { id: "b", name: "第二天 v1", date: "2027-04-13", lastEditedTime: "v1", ticketStatus: "未預定" }
  ];
  const shopping = [{ id: "s", name: "購物 v1", storeType: "日用品" }];
  const server = createReviewServer({ tripItems: trips, shoppingItems: shopping });
  const counts = { notion: 0, shopping: 0, page: 0 };
  server.on("request", req => {
    const pathname = new URL(req.url, "http://localhost").pathname;
    const name = pathname.split("/").pop();
    if (pathname.startsWith("/.netlify/functions/") && name in counts) counts[name]++;
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : { channel: "msedge" }) });
    for (const width of [390, 1440]) {
      trips[0].name = "第一天 v1";
      trips[1].name = "第二天 v1";
      trips[1].date = "2027-04-13";
      server.scenario.shoppingItems = shopping;
      server.scenario.shopping = "normal";
      const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: true, serviceWorkers: "allow" });
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      const cdp = await context.newCDPSession(page);
      const touch = async (type, x, y) => cdp.send("Input.dispatchTouchEvent", {
        type, touchPoints: type === "touchEnd" || type === "touchCancel" ? [] : [{ x, y, id: 0 }]
      });
      const pull = async (amount = 170, x = 5, horizontal = 0) => {
        await touch("touchStart", x, 120);
        for (let step = 1; step <= 6; step++) {
          await touch("touchMove", x + horizontal * step / 6, 120 + amount * step / 6);
        }
        await touch("touchEnd");
      };
      const top = () => page.evaluate(() => window.scrollTo(0, 0));
      const waitIdle = () => page.waitForFunction(() => !document.querySelector('[aria-busy="true"]') && document.querySelector('.pull-refresh-status')?.hidden);
      const go = async name => {
        await page.getByRole("button", { name, exact: true }).click();
        await page.waitForFunction(view => document.body.dataset.view === view, name === "行程清單" ? "trips" : "shopping");
        await waitIdle();
      };
      await page.goto(origin);
      await page.locator(".card-title").filter({ hasText: "第一天 v1" }).waitFor();
      await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
      const before = { ...counts };
      await go("購物清單");
      await page.locator(".shopping-card-title").filter({ hasText: "購物 v1" }).waitFor();
      assert.equal(counts.shopping, before.shopping + 1);
      const loaded = { ...counts };
      for (let i = 0; i < 3; i++) { await go("行程清單"); await go("購物清單"); }
      assert.deepEqual(counts, loaded, "Switching views must not refetch lists or eager-load notes");
      await go("行程清單");
      assert.equal(await page.locator(".trip-refresh-toolbar").count(), width > 760 ? 1 : 0);
      assert.equal(await page.locator(".pull-refresh-status").isVisible(), false);
      await page.locator(".date-tabs button").nth(1).click();
      trips[1].name = "第二天 v2";
      trips[1].lastEditedTime = "v2";
      if (width > 760) {
        await page.locator(".trip-refresh-toolbar button").click();
      } else {
        await top();
        await touch("touchStart", 5, 120);
        await touch("touchMove", 5, 180);
        await page.getByRole("status").filter({ hasText: "下拉更新" }).waitFor();
        await touch("touchMove", 5, 290);
        await page.getByRole("status").filter({ hasText: "放開以更新" }).waitFor();
        await touch("touchEnd");
      }
      await page.locator(".card-title").filter({ hasText: "第二天 v2" }).waitFor();
      await waitIdle();
      assert.equal(counts.notion, loaded.notion + 1);
      assert.match(await page.locator(".date-tabs .active").innerText(), /4\/13/);
      await page.screenshot({ path: path.join(output, `trips-${width}.png`) });

      // A failed refresh keeps the latest list, even when an older offline download exists.
      await page.locator(".site-brand").click();
      await page.getByRole("button", { name: "儲存供離線使用", exact: true }).click();
      await page.getByRole("status").filter({ hasText: "離線版本已保存" }).waitFor();
      trips[1].name = "第二天 v3";
      trips[1].lastEditedTime = "v3";
      await top();
      await pull();
      await page.locator(".card-title").filter({ hasText: "第二天 v3" }).waitFor();
      await waitIdle();
      server.scenario.trips = "error";
      await top();
      await pull();
      await page.getByRole("alert").filter({ hasText: "目前顯示上次資料" }).waitFor();
      assert.equal(await page.locator(".card-title").filter({ hasText: "第二天 v3" }).count(), 1);
      assert.equal(await page.locator(".offline-notice").count(), 0);
      assert.match(await page.locator(".brand-source").innerText(), /線上資料/);
      server.scenario.trips = "normal";

      // Short, horizontal, cancelled and below-top gestures must not refresh.
      const ignored = counts.notion;
      await pull(35);
      // Avoid Chrome's native history swipe when checking the app's horizontal-gesture guard.
      await page.evaluate(() => {
        const send = (type, points) => document.documentElement.dispatchEvent(new TouchEvent(type, {
          bubbles: true, cancelable: true,
          touches: points.map(([clientX, clientY]) => new Touch({ identifier: 0, target: document.documentElement, clientX, clientY }))
        }));
        send("touchstart", [[100, 120]]);
        send("touchmove", [[260, 140]]);
        send("touchend", []);
      });
      await touch("touchStart", 5, 120);
      await touch("touchMove", 5, 290);
      await touch("touchCancel");
      await page.evaluate(() => window.scrollTo(0, 100));
      assert.ok(await page.evaluate(() => window.scrollY > 0));
      await pull();
      assert.equal(counts.notion, ignored);
      await top();
      await page.getByRole("button", { name: /^待確認預約/ }).click();
      await pull();
      assert.equal(counts.notion, ignored);
      await page.getByRole("button", { name: "關閉", exact: true }).click();

      // Slow updates keep content visible; another pull cannot issue another request.
      server.scenario.listDelay = 700;
      trips[1].name = "第二天 v4";
      await top();
      const slow = counts.notion;
      await pull();
      await page.waitForFunction(() => document.querySelector('.content')?.getAttribute('aria-busy') === 'true');
      assert.equal(await page.locator(".card-title").filter({ hasText: "第二天 v3" }).count(), 1);
      await pull();
      await page.locator(".card-title").filter({ hasText: "第二天 v4" }).waitFor();
      await waitIdle();
      assert.equal(counts.notion, slow + 1);
      server.scenario.listDelay = 0;
      trips[1].date = "2027-04-14";
      await top(); await pull(); await waitIdle();
      assert.equal(await page.locator(".date-tabs .active").count(), 1);
      assert.equal(await page.locator(".card-title").count(), 1, "Deleted selected date must fall back to a valid date");

      await go("購物清單");
      server.scenario.shoppingItems = [{ ...shopping[0], name: "購物 v2" }];
      await top();
      const shoppingCount = counts.shopping;
      await pull();
      await page.locator(".shopping-card-title").filter({ hasText: "購物 v2" }).waitFor();
      await waitIdle();
      assert.equal(counts.shopping, shoppingCount + 1);
      await page.getByRole("checkbox", { name: "已購買：購物 v2", exact: true }).click();
      await page.getByRole("button", { name: /^全部/ }).click();
      server.scenario.shoppingItems = [{ ...shopping[0], name: "購物 v3" }];
      await top(); await pull();
      await page.locator(".shopping-card-title").filter({ hasText: "購物 v3" }).waitFor();
      assert.equal(await page.getByRole("checkbox", { name: "已購買：購物 v3", exact: true }).isChecked(), true);
      server.scenario.shopping = "error";
      await top(); await pull();
      await page.getByRole("alert").filter({ hasText: "目前顯示上次資料" }).waitFor();
      assert.equal(await page.locator(".shopping-card-title").filter({ hasText: "購物 v3" }).count(), 1);
      server.scenario.shopping = "normal";

      // Switching away during an update keeps one shared request and its result.
      server.scenario.listDelay = 700;
      server.scenario.shoppingItems = [{ ...shopping[0], name: "購物 v4" }];
      const duringSwitch = counts.shopping;
      await top(); await pull();
      await go("行程清單");
      await go("購物清單");
      await page.getByRole("button", { name: /^全部/ }).click();
      await page.locator(".shopping-card-title").filter({ hasText: "購物 v4" }).waitFor();
      assert.equal(counts.shopping, duringSwitch + 1);
      server.scenario.listDelay = 0;
      await page.screenshot({ path: path.join(output, `shopping-${width}.png`) });

      const cached = { ...counts };
      await go("行程清單"); await go("購物清單");
      assert.deepEqual(counts, cached);
      await page.reload();
      await waitIdle();
      assert.equal(counts.shopping, cached.shopping + 1, "Browser reload must fetch fresh data");

      // Explicit retry clears the online list cache.
      const retryCount = counts.shopping;
      await page.locator(".site-brand").click();
      await page.getByRole("button", { name: "連線使用", exact: true }).click();
      await waitIdle();
      assert.equal(counts.shopping, retryCount + 1);

      // Saved offline snapshot stays separate and disables pull-to-refresh.
      await page.locator(".site-brand").click();
      await page.getByRole("button", { name: "離線使用", exact: true }).click();
      await page.waitForFunction(() => document.querySelector('.brand-source')?.textContent.includes('離線版本'));
      await context.setOffline(true);
      await page.getByRole("button", { name: /^全部/ }).click();
      await page.locator(".shopping-card-title").filter({ hasText: "購物 v1" }).waitFor();
      assert.equal(await page.locator(".shopping-toolbar button").count(), 0);
      assert.equal(await page.getByRole("combobox", { name: "擁有者", exact: true }).isEnabled(), true);
      const offline = { ...counts };
      await top(); await pull();
      await go("行程清單");
      await top(); await pull();
      assert.deepEqual(counts, offline);
      assert.equal(await page.locator(".pull-refresh-status").isVisible(), false);
      assert.deepEqual(errors, []);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await context.close();
      console.log(`${width}px: cache/navigation, native touch, desktop-only button, failures, date retention/fallback, single-flight, progress, reload/retry and offline passed`);
    }
    console.log(`Screenshots: ${output}`);
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });