export const DATE_RANGES = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7", label: "Last 7 days" },
  { id: "30", label: "Last 30 days" },
  { id: "90", label: "Last 90 days" },
];

export function analyticsChangeLabel(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return null;
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return `${number > 0 ? "+" : ""}${number}%`;
}

export function formatDuration(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(Number(seconds))) return "—";
  const total = Math.max(0, Math.round(Number(seconds)));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  if (minutes <= 0) return `${rest}s`;
  return `${minutes}m ${rest}s`;
}

export function formatRelative(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(Number(seconds))) return "—";
  const value = Math.max(0, Math.round(Number(seconds)));
  if (value < 15) return "Just now";
  if (value < 60) return `${value}s ago`;
  const minutes = Math.round(value / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return `${hours} hr ago`;
}

export function analyticsDraftPayload(enabled) {
  return {
    website_analytics: {
      schema_version: 1,
      enabled: Boolean(enabled),
    },
  };
}

export const WEBSITE_ANALYTICS_HELP = [
  { title: "Session", body: "A session is one consented visit on this browser. It ends after 30 minutes without activity, or when the visitor turns analytics off. It is not a count of unique people." },
  { title: "Live visitor", body: "A live visitor was active in the last 2.5 minutes. The number, such as Visitor #4, stays with that visit if you refresh or sort. It expires when the visit ends. It is not a profile and it is not reused to recognize someone on a later visit. Two tabs in one browser share one label." },
  { title: "Consent", body: "Visits are counted only after the visitor allows analytics. Allowing maps or videos does not allow analytics. Closing the notice does not allow it." },
  { title: "Unknown sources", body: "Unknown means the visit did not match an allowed source after consent, or the source signals disagreed. The report does not keep the raw link." },
  { title: "Unidentified visitors", body: "Visitor labels and Unknown are not names. The report does not show an email, phone, account, or a raw session id." },
  { title: "Historical and live", body: "Live visitors are the people on the site now. They do not change when you pick another date range, and they are not compared with an earlier period. The other numbers follow the selected dates in the business timezone." },
  { title: "Duration", body: "Average session duration is the time from the start of a consented visit until it ends, capped at 30 minutes. Average active time on a page counts only the gaps between visible page views and heartbeats, and each gap counts at most 90 seconds. A page someone leaves without another event has no active time yet." },
  { title: "Retention", body: "The visit detail is kept for 7 days. Daily totals are kept for 90 days. After that, the visit label is gone. Cleanup runs on the existing scheduler and again when this report is opened." },
  { title: "Withdrawal", body: "When a visitor turns analytics off, collection and heartbeats stop and that visit leaves the live list. Totals already recorded for the period stay in the daily report." },
  { title: "Source and channel", body: "Source and channel are stored separately. Examples are Instagram / Campaign, Facebook / Campaign, Google / Organic, Google / Campaign, Instagram / Social, and Unknown / Campaign. Campaign names, raw links, and free-form text are not stored." },
  { title: "Busy periods", body: "A very busy period can leave some visits out. The report says so when that happens. It does not fill the gap with personal data. Booking, payment, and sign-in pages are not included, and this report does not show revenue." },
];
