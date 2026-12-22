import { api as calendarApi, publicSite as calendarSite, API_BASE_URL, resolveApiBaseUrl } from "./api.js";
const selectionCorrection = localStorage.getItem("fixture_selection_p1") === "1";
const services = selectionCorrection ? [
  { id: 12, name: "Meditation Ring Workshop", duration: 60, base_price: 260, allow_packages: true },
  { id: 13, name: "Stone Setting Workshop", duration: 60, base_price: 240 },
  { id: 14, name: "Studio Rental", duration: 60, base_price: 40 },
] : [
  { id: 12, name: "Signature haircut & style", duration: 60, base_price: 100, allow_packages: true, description: "Fictional salon appointment." },
  { id: 13, name: "Scalp treatment", duration: 60, base_price: 75, description: "Fictional treatment." },
];
const addon = { id: 88, name: "Finishing treatment", base_price: 15, duration: 0 };
const data = value => Promise.resolve({ data: value });
const recurring = () => localStorage.getItem("fixture_recurring") === "1";
const packageRecord = { id: 501, name: "Synthetic training package", service_id: 12, available_credits: 3, maximum: 3 };

export const publicSite = {
  ...calendarSite,
  getBootstrap: () => Promise.resolve({ services, departments: [], packages: [] }),
  getService: (_, id) => Promise.resolve(services.find(service => service.id === Number(id))),
};
export const api = {
  ...calendarApi,
  post(path, payload) {
    if (selectionCorrection && path.endsWith("/checkout/session")) {
      sessionStorage.setItem("fixture_hosted_payload", JSON.stringify(payload));
      return Promise.reject({ response: { data: { error: "Synthetic Checkout request captured" } } });
    }
    // The real server preview is tested separately. Browser fixture supplies its
    // bounded, read-only response contract without initiating any transaction.
    if (path.endsWith("/recurring-preview") && recurring()) {
      const occurrences = Array.from({ length: payload.count }, (_, index) => {
        const instant = new Date(Date.parse(payload.start_utc) + index * 7 * 86400000 + (index === 1 ? 3600000 : 0));
        const option = { ...payload, date: instant.toISOString().slice(0, 10), start_time: index === 1 ? "11:00" : "10:00",
          start_utc: instant.toISOString(), end_utc: new Date(+instant + 3600000).toISOString(), end_time: index === 1 ? "12:00" : "11:00",
          availability_id: 42 + index, client_package_id: 501, recurrence_token: `synthetic-choice-${index}` };
        delete option.cart;
        return { index, requested_date: option.date, requested_time: "10:00", status: index === 1 ? "unavailable" : "available", options: [option] };
      });
      return data({ occurrences, available_credits: 3, timezone: payload.timezone });
    }
    const calls = JSON.parse(sessionStorage.getItem("fixture_mutations") || "[]");
    sessionStorage.setItem("fixture_mutations", JSON.stringify([...calls, path]));
    return calendarApi.post(path);
  },
  async get(path, options) {
    const url = new URL(path, API_BASE_URL);
    if (url.pathname === "/admin/company-profile") return data({
      slug: "fixture", name: "Fictional business", country_code: "CA", display_currency: "CAD",
      booking_hold_minutes: 10, recurring_package_enabled: false, recurring_package_max: 10,
      stripe_publishable_key: "pk_test_fixture", tax_country_code: "CA", tax_region_code: "ON",
    });
    if (url.pathname === "/admin/payments-policy") return data({ mode: "off" });
    if (url.pathname.endsWith("/recurring-packages")) return data(recurring() ? [packageRecord] : []);
    if (url.pathname === "/me/packages") return data(recurring() ? [{ id: 501, remaining: 3, template: { name: packageRecord.name, service_id: 12, service: { id: 12, name: services[0].name }, session_qty: 3 } }] : []);
    if (url.pathname === "/me") return data({ id: 91, full_name: "Synthetic Client", email: "fixture@example.test" });
    if (url.pathname.endsWith("/company-info")) return data({ enable_stripe_payments: true, display_currency: "CAD", booking_hold_minutes: 10, country_code: "CA", recurring_package_enabled: recurring(), recurring_package_max: 3 });
    if (url.pathname.endsWith("/payments-policy")) return data({ booking_payment: { mode: "pay" } });
    if (url.pathname.endsWith("/reviews-settings")) return data({ include_tip_checkout: false });
    if (url.pathname.endsWith("/addons")) return data(url.pathname.includes("/12/") ? [addon] : []);
    if (/\/service\/\d+$/.test(url.pathname)) return data(services.find(service => service.id === Number(url.pathname.split("/").at(-1))));
    if (url.pathname.endsWith("/services")) return data(services);
    const result = await calendarApi.get(path, options);
    if (url.pathname.endsWith("/availability")) {
      const id = Number(url.searchParams.get("service_id") || options?.params?.service_id || 12);
      return data({ ...result.data, slots: result.data.slots.map(slot => ({ ...slot, service_id: id })) });
    }
    return result;
  },
};
export const isStripeOnboardingIncomplete = () => false;
export const stripeConnect = { taxStatus: () => data({}), dashboardLogin: () => data({}) };
export { API_BASE_URL, resolveApiBaseUrl };
export default api;
