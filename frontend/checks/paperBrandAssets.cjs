// Render code-based brand assets with the existing Playwright and local Chrome.
const path = require("node:path");
const { chromium } = require("playwright");

async function render() {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  try {
    const page = await browser.newPage();
    for (const size of [192, 512]) {
      await page.setViewportSize({ width: size, height: size });
      await page.setContent(`<style>html,body{margin:0;width:100%;height:100%;background:#f8f1e7}body{display:grid;place-items:center}span{display:grid;place-items:center;width:61%;height:61%;border:2px solid #945838;border-radius:50%;font-family:'Microsoft JhengHei',sans-serif;font-size:${size * .33}px;color:#945838}</style><span>旅</span>`);
      await page.screenshot({ path: path.resolve(__dirname, `../public/pwa-icon-${size}.png`) });
    }
    await page.setViewportSize({ width: 1200, height: 630 });
    await page.setContent(`<style>*{box-sizing:border-box}body{margin:0;background:#f8f1e7;color:#49382e;font-family:'Microsoft JhengHei',sans-serif;padding:55px 65px}.brand{font-size:22px;color:#945838;display:flex;gap:14px;align-items:center}.mark{border:1px solid #945838;border-radius:50%;width:43px;height:43px;display:grid;place-items:center}.layout{display:grid;grid-template-columns:1.1fr 1fr;gap:70px;align-items:center;margin-top:45px}h1{font-size:52px;line-height:1.5;letter-spacing:.03em;margin:0}p{font-size:20px;color:#6f5c4d;line-height:1.9}.sheet{background:#fffbf5;border:1px solid #ddcbb8;padding:28px}.sheet h2{font-size:20px;font-weight:500;margin:0 0 22px}.row{display:flex;gap:18px;padding:22px 0;border-top:1px solid #ddcbb8;font-size:18px}.row b{font-size:14px;color:#945838;font-weight:400}.label{font-size:12px;color:#6f5c4d;margin-bottom:15px}</style><div class="brand"><span class="mark">旅</span>旅途之間 <span style="font-size:15px;color:#6f5c4d">Notion Travel</span></div><div class="layout"><div><h1>把日子，<br>留給旅行。</h1><p>行程、筆記與購物清單，<br>用自己的步調，慢慢走。</p></div><div class="sheet"><div class="label">行程與筆記・版面示意</div><h2>把喜歡的地方，放進今天。</h2><div class="row"><b>01</b>從一杯咖啡開始</div><div class="row"><b>02</b>走一段喜歡的小路</div><div class="row"><b>03</b>收藏旅途的風景</div></div></div>`);
    await page.screenshot({ path: path.resolve(__dirname, "../public/og-image.png") });
  } finally { await browser.close(); }
}
render().catch(error => { console.error(error); process.exitCode = 1; });
