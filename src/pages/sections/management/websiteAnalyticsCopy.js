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

export function formatMinor(amount, currency) {
  if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) return "—";
  const minor = Math.trunc(Number(amount));
  const sign = minor < 0 ? "-" : "";
  const absolute = Math.abs(minor);
  const major = Math.floor(absolute / 100);
  const cents = String(absolute % 100).padStart(2, "0");
  return `${currency ? `${currency} ` : ""}${sign}${major}.${cents}`;
}

export function formatRate(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  return `${Math.trunc(Number(value))}%`;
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
  { heading: "Visits" },
  { title: "Session", body: "One consented visit on this browser. It ends after 30 minutes of quiet, or when analytics is turned off. It is not a count of people." },
  { title: "Pages and page views", body: "A page view is each time a visitor opens a safe published page. Returning to a page creates another page view. Pages is the number of visits that included it, not the number of people." },
  { title: "Entry and exit pages", body: "An entry page is where a measured session began. An exit is recorded only after a session closes normally or becomes inactive; withdrawing consent is not treated as an exit." },
  { title: "Active time", body: "Active time is an estimate from visible-page activity. Time in a hidden tab or a long idle gap is not counted. Session duration is the elapsed time from the visit start." },
  { title: "Live visitor", body: "Active in the last 2.5 minutes. A label such as Visitor #4 lasts for that visit only. It is not a name or a profile." },
  { title: "Consent", body: "Only visits that allow analytics are counted. Allowing maps or video, or closing the notice, does not allow analytics." },
  { title: "Dates", body: "Visit numbers use the visit date. Confirmed bookings can use the confirmation date, the visit date, or the service date. The control names which one is selected." },
  { title: "Source and channel", body: "Stored separately, such as Instagram / Campaign or Google / Organic. Direct means no referrer was available. Unavailable means the signals were missing or did not match. Raw links are not kept, and we do not recreate attribution from before consent." },
  { title: "Retention", body: "Visit detail is kept for 7 days. Daily totals and attributed money are kept for 90 days. Turning analytics off stops that visit. Totals already saved stay." },
  { heading: "Booking" },
  { title: "Conversion", body: "The share of measured visits with at least one confirmed booking. Two bookings in one visit are one converted visit and two bookings. No measured visits shows a dash." },
  { title: "Booking funnel", body: "Each bar is a step that happened: a service page, a service the visitor chose, a time the visitor chose, or a booking start. A page that opens with a service already chosen is not a choice. A missing earlier step is not filled in." },
  { title: "Abandonment", body: "A booking start that closed or went idle without confirmation. A start still in progress is not abandoned." },
  {
    title: "These numbers use different groups",
    body: "A report can show a 40% conversion, 6 booking starts, 4 confirmed bookings, and 60% abandonment at the same time. 40% is 4 converted visits out of 10 measured visits. It is not 4 confirmed bookings divided by 6 starts. The 6 starts are visit-window start events, including starts still open. The 4 confirmed bookings use the booking date you selected, so they are not a subset of those 6. 60% abandonment is closed starts only: abandoned divided by completed plus abandoned. It is not (6 − 4) / 6.",
  },
  { title: "Cancellation and refund", body: "Cancelling does not remove the confirmation. A refund is money returned on the refund date. A cancellation without a refund does not change collected payments." },
  { title: "External clicks", body: "A click to another booking site, such as Jane, after analytics is allowed. It is not a booking and it is not a payment. The address is not stored." },
  { title: "Unattributed paid bookings", body: "The booking still succeeds when analytics is off, the booking choice is missing, or the visit link is invalid or expired. That payment stays in company finance and is not added here later." },
  { heading: "Money" },
  {
    title: "Base booking value and payments",
    body: "Base booking value is the service base price saved at confirmation. A later price edit does not change it. It leaves out discounts, coupons, add-ons, groups, extra services, deposits, and packages. Collected payments use the payment date. Net is collections minus refunds and can be negative.",
    lines: ["Booking value CAD 85", "Deposit 20", "Balance 65", "Total collected 85", "Net 65 after a 20 refund"],
  },
  { title: "Corrections", body: "An offline amount that is voided and entered again counts once, at the corrected amount. A CAD 350 entry corrected to 35 shows 35. Tips, no-show charges, failed payments, and a payment that also includes products are left out." },
  { title: "Company finance", body: "This is attributed website activity for visits that allowed booking measurement. It is not the company financial report. Money outside the 90-day window is not included." },
  { title: "Net per measured visit", body: "Net uses payment and refund dates. Visits use the visit date. When those periods differ, this is not profit for that group of visits. A missing side shows a dash." },
];
