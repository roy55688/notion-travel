// Serve the production build with local demonstration APIs; no Notion credentials are read.
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");

const trips = [
  { id: "coffee", name: "在鴨川旁，喝一杯早晨", annotation: "09:00｜先吃早餐，再沿著河岸散步", tag: "咖啡・散步", ticketStatus: "現場排隊" },
  { id: "temple", name: "清水寺與二年坂", annotation: "10:30｜走進石板路與老京都的日常", tag: "街區探索", ticketStatus: "未預定" },
  { id: "lunch", name: "祇園的午餐約定", annotation: "12:30｜記得提早十分鐘到", tag: "午餐", ticketStatus: "已預定", reservationTime: "12:30" },
  { id: "market", name: "錦市場，邊走邊吃", annotation: "14:30｜留一點胃，給路上遇見的美味", tag: "市場・購物" },
  { id: "river", name: "留一段傍晚給鴨川", annotation: "17:00｜今天沒有其他安排了，慢慢走回去", tag: "河岸散步" },
].map((item, index) => ({ ...item, date: "2027-04-12", order: index + 1, lastEditedTime: "2026-11-30", mapUrl: "https://www.google.com/maps/search/?api=1&query=Kyoto" }));
for (const [index, name] of ["嵐山竹林與渡月橋", "哲學之道的春日散步", "宇治抹茶與平等院", "京都車站，最後的伴手禮"].entries()) {
  trips.push({ id: `day-${index}`, date: `2027-04-${13 + index}`, name, order: 1, tag: "今日散步", annotation: "09:30｜留一點時間給路上的風景", mapUrl: "https://www.google.com/maps/search/?api=1&query=Kyoto" });
}
const shopping = [
  { id: "tea", name: "帶一罐宇治焙茶回家", productType: "茶與點心", storeType: "茶舖", store: "一保堂茶舖", description: "挑一款適合每天喝的焙茶，小罐裝也方便分享。" },
  { id: "paper", name: "一張京都的手印明信片", productType: "文具", storeType: "選物店", store: "京都鳩居堂", description: "寄給旅伴，也寄一張給回家之後的自己。" },
  { id: "sweet", name: "季節限定的和菓子", productType: "茶與點心", storeType: "和菓子店", store: "祇園商店街", description: "挑一盒當季口味，購買前確認保存期限。" },
];

function createReviewServer({ tripItems = trips, tripTitle = "", shoppingItems = shopping, packingItems = [] } = {}) {
  const root = path.resolve(__dirname, "../dist");
  const scenario = { trips: "normal", shopping: "normal", tripTitle, titleError: false, shoppingItems, packingItems, packing: "normal", listDelay: 0 };
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      res.setHeader("Cache-Control", "no-store");
      if (url.pathname.startsWith("/.netlify/functions/")) {
        res.setHeader("Content-Type", "application/json");
        if (url.pathname.endsWith("/trip-info")) {
          if (scenario.titleError) { res.writeHead(502); return res.end("{}"); }
          return res.end(JSON.stringify({ title: scenario.tripTitle }));
        }
        if (scenario.listDelay && /\/(notion|shopping|packing)$/.test(url.pathname)) await new Promise(resolve => setTimeout(resolve, scenario.listDelay));
        if (url.pathname.endsWith("/notion")) {
          if (scenario.trips === "error") { res.writeHead(500); return res.end("{}"); }
          return res.end(JSON.stringify(scenario.trips === "empty" ? [] : tripItems));
        }
        if (url.pathname.endsWith("/shopping")) {
          if (scenario.shopping === "error") { res.writeHead(500); return res.end("{}"); }
          if (scenario.shopping === "unconfigured") { res.writeHead(204); return res.end(); }
          return res.end(JSON.stringify(scenario.shoppingItems));
        }
        if (url.pathname.endsWith("/packing")) {
          if (scenario.packing === "error") { res.writeHead(500); return res.end("{}"); }
          if (scenario.packing === "unconfigured") { res.writeHead(204); return res.end(); }
          return res.end(JSON.stringify(scenario.packingItems));
        }
        if (url.pathname.endsWith("/page")) return res.end(JSON.stringify({ content: url.searchParams.get("id") === "river" ? [] : [
          { type: "paragraph", text: "從三條大橋出發，沿著鴨川往南走。找個靠窗的位置，讓今天從一杯熱咖啡開始。" },
          { type: "image", url: "/review-note.svg", caption: "展示筆記插畫" },
          { type: "paragraph", text: "散步筆記\n建議停留約 60 分鐘。帶著輕便外套與水壺，穿一雙好走的鞋。" },
        ] }));
        res.writeHead(404); return res.end("{}");
      }
      if (url.pathname === "/review-note.svg") {
        res.setHeader("Content-Type", "image/svg+xml");
        return res.end(await fs.readFile(path.resolve(__dirname, "fixtures/paper-note.svg")));
      }
      let file = path.resolve(root, `.${decodeURIComponent(url.pathname)}`);
      if (!file.startsWith(root + path.sep)) file = path.join(root, "index.html");
      try { if (!(await fs.stat(file)).isFile()) throw new Error("not a file"); }
      catch { file = path.join(root, "index.html"); }
      const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
      res.setHeader("Content-Type", types[path.extname(file)] || "application/octet-stream");
      res.end(await fs.readFile(file));
    } catch (error) { res.writeHead(500); res.end(error.message); }
  });
  server.scenario = scenario;
  return server;
}

module.exports = { createReviewServer, trips, shopping };
if (require.main === module) {
  const server = createReviewServer();
  server.listen(5175, "127.0.0.1", () => console.log("Style review: http://127.0.0.1:5175/ (demonstration data only)"));
}
