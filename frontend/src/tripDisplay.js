export const EMPTY_DATE_LABEL = "未分類";

function parseTripDate(dateText) {
  const dateOnly = dateText?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(dateText);
}

export function formatTripDate(dateText) {
  if (!dateText || dateText === EMPTY_DATE_LABEL) return EMPTY_DATE_LABEL;

  const date = parseTripDate(dateText);
  if (Number.isNaN(date.getTime())) return EMPTY_DATE_LABEL;

  return date.toLocaleDateString("zh-TW", {
    month: "numeric",
    day: "numeric",
    weekday: "short"
  });
}

export function getTripDateKey(dateText) {
  return formatTripDate(dateText) === EMPTY_DATE_LABEL ? EMPTY_DATE_LABEL : dateText;
}

export function getPendingReservations(items = []) {
  return items.filter(item => item.ticketStatus === "未預定").sort((a, b) => {
    const first = getTripDateKey(a.date) === EMPTY_DATE_LABEL ? Infinity : parseTripDate(a.date).getTime();
    const second = getTripDateKey(b.date) === EMPTY_DATE_LABEL ? Infinity : parseTripDate(b.date).getTime();
    return (first === second ? 0 : first < second ? -1 : 1) || (a.order ?? 9999) - (b.order ?? 9999);
  });
}

export function getInitialTripDate(
  dates,
  pathname = "/",
  today = new Intl.DateTimeFormat("en-CA").format(new Date())
) {
  const pathDate = pathname.match(/^\/(\d{4}-\d{2}-\d{2})\/?$/)?.[1];
  const calendar = new Intl.DateTimeFormat("en-CA");
  const dated = dates.map(key => {
    const date = parseTripDate(key);
    return { key, day: Number.isNaN(date.getTime()) ? "" : calendar.format(date) };
  }).filter(entry => entry.day).sort((a, b) => a.day.localeCompare(b.day));

  const specified = pathDate && dated.find(entry => entry.day === pathDate);
  if (specified) return specified.key;

  return dated.find(entry => entry.day >= today)?.key || dated.at(-1)?.key || dates[0] || "";
}

export function getTicketStatusTone(status) {
  switch (status) {
    case "已預定":
      return "reserved";
    case "未預定":
      return "not-reserved";
    case "現場排隊":
      return "walk-in";
    default:
      return "unset";
  }
}

export function getTripDateSummary(dates = []) {
  const calendar = new Intl.DateTimeFormat("en-CA");
  const days = [...new Set(dates.map(value => {
    const date = parseTripDate(value);
    return Number.isNaN(date.getTime()) ? "" : calendar.format(date);
  }).filter(Boolean))].sort();
  const first = days[0];
  const last = days.at(-1);
  if (!first) return { dayCount: 0, rangeLabel: "尚無日期" };
  const start = first.replaceAll("-", ".");
  const end = (first.slice(0, 4) === last.slice(0, 4) ? last.slice(5) : last).replaceAll("-", ".");
  return { dayCount: days.length, rangeLabel: first === last ? start : `${start} — ${end}` };
}
