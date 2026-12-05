const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

// "Edited just now", "Edited 5 minutes ago", "Edited 3 hours ago", "Edited
// yesterday", "Edited 4 days ago", then a date: "Edited 12 Nov" this year,
// "Edited 12 Nov 2025" before. Days count calendar days in the viewer's
// timezone, so last night is "yesterday". Empty for an unreadable date.
export function editedLabel(editedAt: string | Date, now: Date): string {
  const then = new Date(editedAt);
  if (Number.isNaN(then.getTime())) return "";

  const elapsed = now.getTime() - then.getTime();
  // A future time (clock skew between server and browser) reads as now.
  if (elapsed < MINUTE) return "Edited just now";
  if (elapsed < HOUR) return `Edited ${relative.format(-Math.floor(elapsed / MINUTE), "minute")}`;
  if (elapsed < DAY) return `Edited ${relative.format(-Math.floor(elapsed / HOUR), "hour")}`;

  const days = Math.round((startOfDay(now) - startOfDay(then)) / DAY);
  if (days < 7) return `Edited ${relative.format(-days, "day")}`;

  const date = then.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(then.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
  return `Edited ${date}`;
}
