import assert from "node:assert/strict";
import process from "node:process";
import test from "node:test";
import {
  formatTripDate,
  getInitialTripDate,
  getPendingReservations,
  getTicketStatusTone,
  getTripDateKey,
  getTripDateSummary
} from "./tripDisplay.js";

test("票券狀態使用三種不同色系", () => {
  assert.equal(getTicketStatusTone("已預定"), "reserved");
  assert.equal(getTicketStatusTone("未預定"), "not-reserved");
  assert.equal(getTicketStatusTone("現場排隊"), "walk-in");
});

test("無效或缺少日期時顯示未分類", () => {
  assert.equal(formatTripDate(""), "未分類");
  assert.equal(formatTripDate("not-a-date"), "未分類");
});

test("未排日期包含空白與無效日期，有效日期保留原始識別值", () => {
  for (const value of [undefined, "", "invalid", "未分類"]) assert.equal(getTripDateKey(value), "未分類");
  assert.equal(getTripDateKey("2027-04-12"), "2027-04-12");
  assert.equal(getTripDateKey("2027-04-12T10:00:00+09:00"), "2027-04-12T10:00:00+09:00");
});

test("待確認只包含未預定，依日期與順序排列，未排日期置後且保留過去項目", () => {
  const items = [
    { id: "undated-b", ticketStatus: "未預定", order: 2 },
    { id: "later", ticketStatus: "未預定", date: "2027-04-13" },
    { id: "first-b", ticketStatus: "未預定", date: "2027-04-12", order: 2 },
    { id: "first-a", ticketStatus: "未預定", date: "2027-04-12", order: 1 },
    { id: "past", ticketStatus: "未預定", date: "2020-01-01" },
    { id: "undated-a", ticketStatus: "未預定", date: "invalid", order: 1 },
    { id: "reserved", ticketStatus: "已預定" },
    { id: "walk-in", ticketStatus: "現場排隊" },
    { id: "empty" },
    { id: "tag-only", tag: "未預定" },
  ];
  const order = items.map(item => item.id);
  assert.deepEqual(getPendingReservations(items).map(item => item.id), ["past", "first-a", "first-b", "later", "undated-a", "undated-b"]);
  assert.deepEqual(items.map(item => item.id), order);
});

test("純日期在加拿大時區不會往前偏移一天", () => {
  const originalTimeZone = process.env.TZ;
  process.env.TZ = "America/Vancouver";

  try {
    assert.equal(formatTripDate("2026-09-18"), "9/18（週五）");
  } finally {
    if (originalTimeZone === undefined) delete process.env.TZ;
    else process.env.TZ = originalTimeZone;
  }
});

test("有效網址日期優先，其餘依今天與旅程起訖選擇", () => {
  const dates = ["2026-09-08", "2026-09-09"];

  assert.equal(getInitialTripDate(dates, "/2026-09-09", "2026-09-08"), "2026-09-09");
  assert.equal(getInitialTripDate(dates, "/", "2026-09-09"), "2026-09-09");
  assert.equal(getInitialTripDate(dates, "/2026-09-10", "2026-09-09"), "2026-09-09");
  assert.equal(getInitialTripDate(dates, "/", "2026-09-10"), "2026-09-09");
  assert.equal(getInitialTripDate(dates, "/", "2026-09-07"), "2026-09-08");
});

test("日期有間隔時只選實際行程日，未分類不影響起訖", () => {
  const dates = ["未分類", "2026-09-10", "2026-09-08"];
  assert.equal(getInitialTripDate(dates, "/", "2026-09-09"), "2026-09-10");
  assert.equal(getInitialTripDate(dates, "/", "2026-09-11"), "2026-09-10");
  assert.equal(getInitialTripDate(["未分類"], "/", "2026-09-09"), "未分類");
  assert.equal(getInitialTripDate([], "/", "2026-09-09"), "");
});

test("跨時區與含時間的行程以裝置當地日曆日期選取", () => {
  const originalTimeZone = process.env.TZ;
  process.env.TZ = "America/Vancouver";
  try {
    const dates = ["2026-09-17", "2026-09-18T10:00:00-07:00", "2026-09-19"];
    assert.equal(getInitialTripDate(dates, "/", "2026-09-18"), dates[1]);
    assert.equal(getInitialTripDate(dates, "/2026-09-18", "2026-09-19"), dates[1]);
    assert.equal(getInitialTripDate(["2026-09-18", "2026-09-19"], "/", "2026-09-18"), "2026-09-18");
  } finally {
    if (originalTimeZone === undefined) delete process.env.TZ;
    else process.env.TZ = originalTimeZone;
  }
});

test("日期摘要只計實際行程日，排除未分類並處理跨年", () => {
  assert.deepEqual(getTripDateSummary(["2027-04-16", "未分類", "2027-04-12", "2027-04-12", "invalid"]), {
    dayCount: 2, rangeLabel: "2027.04.12 — 04.16"
  });
  assert.deepEqual(getTripDateSummary([]), { dayCount: 0, rangeLabel: "尚無日期" });
  assert.deepEqual(getTripDateSummary(["2027-12-31", "2028-01-02"]), {
    dayCount: 2, rangeLabel: "2027.12.31 — 2028.01.02"
  });
});

test("日期摘要在加拿大時區保留純日期，含時間資料按當地日曆去重", () => {
  const originalTimeZone = process.env.TZ;
  process.env.TZ = "America/Vancouver";
  try {
    assert.deepEqual(getTripDateSummary(["2026-09-18", "2026-09-18T10:00:00-07:00"]), {
      dayCount: 1, rangeLabel: "2026.09.18"
    });
  } finally {
    if (originalTimeZone === undefined) delete process.env.TZ;
    else process.env.TZ = originalTimeZone;
  }
});
