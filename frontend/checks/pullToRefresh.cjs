// Exercise the production touch gesture instead of relying on a refresh button.
async function pullToRefresh(page) {
  await page.evaluate(() => window.scrollTo(0, 0));
  const session = await page.context().newCDPSession(page);
  try {
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 5, y: 120, id: 0 }] });
    for (let step = 1; step <= 6; step++) {
      await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 5, y: 120 + 170 * step / 6, id: 0 }] });
    }
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]') && document.querySelector(".pull-refresh-status")?.hidden);
  } finally {
    await session.detach();
  }
}

module.exports = { pullToRefresh };
