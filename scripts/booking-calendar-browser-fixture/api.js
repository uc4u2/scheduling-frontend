const providers = [
  { id: 7, full_name: "Vancouver Stylist", timezone: "America/Vancouver", company: { slug: "fixture" } },
  { id: 8, full_name: "Toronto Stylist", timezone: "America/Toronto", company: { slug: "fixture" } },
];
const service = { id: 12, name: "Signature haircut & style", duration: 60, base_price: 100, addons: [], description: "A fictional salon appointment." };
const data = value => Promise.resolve({ data: value });
export const publicSite = {
  getService: () => Promise.resolve(service),
  getServiceEmployees: () => Promise.resolve(providers),
  getWebsiteShell: () => data({}),
};
export const api = {
  get(path, options) {
    const url = new URL(path, "http://booking-fixture.test");
    const date = url.searchParams.get("date") || options?.params?.date || "2027-01-30";
    const artistId = Number(url.searchParams.get("artist_id") || options?.params?.artist_id);
    if (url.pathname.endsWith("/availability")) {
      const provider = providers.find(p => p.id === artistId);
      if (!provider) return data({ slots: [] });
      window.fixtureLookups = (window.fixtureLookups || []).concat({ artistId, date });
      const slots = Array.from({ length: 16 }, (_, index) => {
        const localMinutes = (artistId === 7 ? 10 : 13) * 60 + index * 30;
        const clock = minutes => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
        const start = new Date(`${date}T00:00:00Z`);
        start.setUTCHours(18, index * 30);
        const end = new Date(start.getTime() + 3600000);
        return { date, service_id: 12, availability_id: (artistId === 7 ? 42 : 43) + index * 10,
          timezone: provider.timezone, start_time: clock(localMinutes),
          end_time: clock(localMinutes + 60), start_utc: start.toISOString(),
          end_utc: end.toISOString(), type: "available" };
      });
      const bookedStart = new Date(`${date}T00:00:00Z`);
      bookedStart.setUTCHours(26);
      slots.push({ ...slots.at(-1), availability_id: 999, start_time: artistId === 7 ? "18:00" : "21:00",
        end_time: artistId === 7 ? "19:00" : "22:00", start_utc: bookedStart.toISOString(),
        end_utc: new Date(bookedStart.getTime() + 3600000).toISOString(), type: "booked", status: "booked", seats_left: 0 });
      return data({ slots, service_duration: 60 });
    }
    if (url.pathname.includes("availability-by-service")) return data({ slots: [{ date, type: "available" }] });
    if (/\/artists\/\d+$/.test(url.pathname)) return data(providers.find(p => p.id === Number(url.pathname.split("/").at(-1))));
    if (/\/artist\/\d+\/services$/.test(url.pathname)) return data([service]);
    if (/\/service\/12$/.test(url.pathname)) return data(service);
    if (url.pathname.endsWith("/addons")) return data([]);
    return data([]);
  },
  post(path) { throw new Error(`Unexpected mutation attempted in booking fixture: ${path}`); },
};
export const API_BASE_URL = "http://booking-fixture.test";
export const resolveApiBaseUrl = () => API_BASE_URL;
export default api;
