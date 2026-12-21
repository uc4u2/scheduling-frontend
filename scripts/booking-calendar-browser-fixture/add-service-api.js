import { api as calendarApi, publicSite as calendarSite, API_BASE_URL, resolveApiBaseUrl } from "./api.js";
const services = [
  { id: 12, name: "Signature haircut & style", duration: 60, base_price: 100, description: "Fictional salon appointment." },
  { id: 13, name: "Scalp treatment", duration: 60, base_price: 75, description: "Fictional treatment." },
];
const addon = { id: 88, name: "Finishing treatment", base_price: 15, duration: 0 };
const data = value => Promise.resolve({ data: value });
export const publicSite = {
  ...calendarSite,
  getBootstrap: () => Promise.resolve({ services, departments: [], packages: [] }),
  getService: (_, id) => Promise.resolve(services.find(service => service.id === Number(id))),
};
export const api = {
  ...calendarApi,
  post(path) {
    const calls = JSON.parse(sessionStorage.getItem("fixture_mutations") || "[]");
    sessionStorage.setItem("fixture_mutations", JSON.stringify([...calls, path]));
    return calendarApi.post(path);
  },
  async get(path, options) {
    const url = new URL(path, API_BASE_URL);
    if (url.pathname === "/me") return data({ id: 91, full_name: "Synthetic Client", email: "fixture@example.test" });
    if (url.pathname.endsWith("/company-info")) return data({ enable_stripe_payments: true, display_currency: "CAD", booking_hold_minutes: 10, country_code: "CA" });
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
export { API_BASE_URL, resolveApiBaseUrl };
export default api;
