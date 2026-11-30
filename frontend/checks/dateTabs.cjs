// Run with Vite at 127.0.0.1:5173 and Playwright available: node checks/dateTabs.cjs
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

async function check() {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 }, timezoneId: "Asia/Taipei", serviceWorkers: "block"
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.clock.install({ time: new Date("2026-09-12T12:00:00+08:00") });
    const items = Array.from({ length: 20 }, (_, index) => ({
      id: `day-${index + 1}`, name: `Day ${index + 1}`,
      date: `2026-09-${String(index + 1).padStart(2, "0")}`
    })).filter(item => item.date !== "2026-09-13");
    items.push(...Array.from({ length: 20 }, (_, index) => ({
      id: `extra-${index}`, name: `Extra ${index}`, date: "2026-09-12"
    })));
    await page.route("**/.netlify/functions/notion?*", route => route.fulfill({ json: items }));
    const assertPosition = async expectedDate => {
      await page.waitForFunction(date => {
        const button = document.querySelector('.date-tabs [aria-current="date"]');
        if (!button?.textContent.startsWith(date)) return false;
        const tabs = button.parentElement;
        const active = button.getBoundingClientRect();
        const bounds = tabs.getBoundingClientRect();
        const desired = tabs.scrollLeft + active.left - bounds.left - (tabs.clientWidth - active.width) / 2;
        const target = Math.max(0, Math.min(desired, tabs.scrollWidth - tabs.clientWidth));
        return Math.abs(tabs.scrollLeft - target) < 2;
      }, expectedDate);
      const position = await page.locator(".date-tabs").evaluate(tabs => {
        const active = tabs.querySelector(".active").getBoundingClientRect();
        const bounds = tabs.getBoundingClientRect();
        const desired = tabs.scrollLeft + active.left - bounds.left - (tabs.clientWidth - active.width) / 2;
        const target = Math.max(0, Math.min(desired, tabs.scrollWidth - tabs.clientWidth));
        return { actual: tabs.scrollLeft, target, visible: active.left >= bounds.left && active.right <= bounds.right };
      });
      assert.ok(position.visible, `Selected date ${expectedDate} must be fully visible`);
      assert.ok(Math.abs(position.actual - position.target) < 2, `Selected date ${expectedDate} must center or stop at the edge: ${JSON.stringify(position)}`);
    };

    await page.goto("http://127.0.0.1:5173/");
    await assertPosition("9/12");
    assert.equal(await page.locator(".date-tabs button").count(), 19, "Only dates with trips may appear");
    await page.locator(".date-tabs button").last().click();
    await assertPosition("9/20");
    await page.locator(".date-tabs button").first().click();
    await assertPosition("9/1（");
    await page.locator(".date-tabs button").filter({ hasText: "9/12" }).click();
    await assertPosition("9/12");
    await page.setViewportSize({ width: 600, height: 844 });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await assertPosition("9/12");
    await page.evaluate(() => {
      window.scrollTo(0, 150);
      document.querySelector(".date-tabs").scrollLeft += 50;
      document.querySelector('.date-tabs [aria-current="date"]').click();
    });
    await assertPosition("9/12");
    assert.equal(await page.evaluate(() => window.scrollY), 150, "Centering a date must not scroll the page vertically");

    await page.goto("http://127.0.0.1:5173/2026-09-05");
    await assertPosition("9/5");
    await page.clock.setFixedTime(new Date("2026-08-31T12:00:00+08:00"));
    await page.goto("http://127.0.0.1:5173/");
    await assertPosition("9/1（");
    await page.clock.setFixedTime(new Date("2026-09-21T12:00:00+08:00"));
    await page.reload();
    await assertPosition("9/20");
    await page.clock.setFixedTime(new Date("2026-09-13T12:00:00+08:00"));
    await page.reload();
    await assertPosition("9/14");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.locator(".date-tabs button").filter({ hasText: "9/12" }).click();
    await assertPosition("9/12");
    await page.locator(".date-tabs button").last().click();
    await assertPosition("9/20");
    console.log("PASS: today, before/after trip, date gaps, URL priority, manual selection, same-date click, resize, centered/edge positions and no vertical scrolling");
  } finally {
    await browser.close();
  }
}

check().catch(error => { console.error(error); process.exitCode = 1; });
