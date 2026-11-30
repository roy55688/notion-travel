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
