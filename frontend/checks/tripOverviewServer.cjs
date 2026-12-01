// Demonstrate the real app with reservations across days and unplanned suggestions.
const { createReviewServer, trips } = require("./styleReviewServer.cjs");
const overviewTrips = [
  ...trips.map(item => item.id === "day-2" ? { ...item, ticketStatus: "未預定" } : item),
  { id: "rainy-day", name: "雨天，去京都市京瓷美術館", date: "", order: 1, ticketStatus: "未預定", tag: "雨天備案", annotation: "留給下雨的午後，出發前確認當期展覽。", mapUrl: "https://www.google.com/maps/search/?api=1&query=Kyoto+City+KYOCERA+Museum+of+Art" },
  { id: "stationery", name: "在惠文社挑一本旅行讀物", date: "", order: 2, tag: "候選散步", annotation: "如果還有一個空閒的下午，就去一乘寺走走。", mapUrl: "https://www.google.com/maps/search/?api=1&query=Keibunsha+Kyoto" },
];
const createOverviewServer = () => createReviewServer({ tripItems: overviewTrips });
module.exports = { createOverviewServer, overviewTrips };
if (require.main === module) {
  createOverviewServer().listen(5176, "127.0.0.1", () => console.log("Trip overview: http://127.0.0.1:5176/ (demonstration data only)"));
}
