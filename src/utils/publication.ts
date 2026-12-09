type DatedEntry = {
  id: string;
  data: { publishDate: Date };
};

export function comparePublicationEntries(left: DatedEntry, right: DatedEntry) {
  const dateOrder =
    right.data.publishDate.valueOf() - left.data.publishDate.valueOf();

  return dateOrder || left.id.localeCompare(right.id, "en");
}

export function formatPublicationDate(date: Date): string {
  return date.toLocaleDateString("en", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}
import { tz } from "@date-fns/tz";
import { addMonths, differenceInCalendarDays, differenceInCalendarMonths, startOfDay } from "date-fns";


const inKolkata = { in: tz("Asia/Kolkata") };

function compactAge(value: number, unit: "day" | "week" | "month" | "year") {
  return {
    text: `${value}${unit[0]}`,
    description: `Published ${value} ${unit}${value === 1 ? "" : "s"} ago`,
  };
}

export function formatPublicationAge(date: Date, now = new Date()) {
  const today = startOfDay(now, inKolkata);
  const published = startOfDay(date, inKolkata);
  const days = differenceInCalendarDays(today, published);
  if (days < 0) return undefined;
  if (days === 0) return { text: "today", description: "Published today" };

  const calendarMonths = differenceInCalendarMonths(today, published);
  // An anniversary in a shorter month falls on that month's last day.
  const months = calendarMonths - Number(addMonths(published, calendarMonths) > today);
  if (months >= 12) return compactAge(Math.floor(months / 12), "year");
  if (months >= 1) return compactAge(months, "month");
  if (days >= 7) return compactAge(Math.floor(days / 7), "week");
  return compactAge(days, "day");
}
