import { act, renderHook, waitFor } from "@testing-library/react";
import useWebsiteDesignOffer, { clearWebsiteDesignCatalogueCache } from "./useWebsiteDesignOffer";
import api from "../../utils/api";

jest.mock("../../hooks/useCompanyId", () => () => 42);
jest.mock("../../utils/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), delete: jest.fn() } }));

const services = ["website_design_basic", "website_design_growth"].map((service_key) => ({ service_key, available: true, original_amount: 49900, currency: "usd" }));
beforeEach(() => { clearWebsiteDesignCatalogueCache(); api.get.mockReset(); api.post.mockReset(); api.delete.mockReset(); });

test("reads each service independently for the active company", async () => {
  api.get.mockImplementation((url, options) => url.endsWith("/services") ? Promise.resolve({ data: { services } }) : Promise.resolve({ data: { offer: { service_key: options.params.service_key } } }));
  const { result: basicResult } = renderHook(() => useWebsiteDesignOffer());
  const { result: growthResult } = renderHook(() => useWebsiteDesignOffer({ serviceKey: "website_design_growth" }));
  await waitFor(() => expect(basicResult.current.offer?.service_key).toBe("website_design_basic"));
  await waitFor(() => expect(growthResult.current.offer?.service_key).toBe("website_design_growth"));
  expect(api.get).toHaveBeenCalledTimes(3);
  expect(api.get).toHaveBeenCalledWith("/api/manager/website-design/services", { headers: { "X-Company-Id": "42" } });
  expect(api.get).toHaveBeenCalledWith("/api/manager/website-design/offer", { headers: { "X-Company-Id": "42" }, params: { service_key: "website_design_growth" } });
});

test("binds offer mutations to the active company", async () => {
  api.get.mockImplementation((url) => Promise.resolve({ data: url.endsWith("/services") ? { services } : { offer: null } }));
  api.post.mockResolvedValue({ data: {} });
  api.delete.mockResolvedValue({ data: {} });
  const { result } = renderHook(() => useWebsiteDesignOffer({ serviceKey: "website_design_growth" }));
  await waitFor(() => expect(result.current.resolved).toBe(true));
  await act(async () => { await result.current.save({ promotionCode: "CODE" }); });
  expect(api.post).toHaveBeenCalledWith("/api/manager/website-design/offer", { promotion_code: "CODE" }, { headers: { "X-Company-Id": "42" } });
  await act(async () => { await result.current.remove(); });
  expect(api.delete).toHaveBeenCalledWith("/api/manager/website-design/offer", { headers: { "X-Company-Id": "42" }, params: { service_key: "website_design_growth" } });
  await act(async () => { await result.current.claimAssignedOffer(3); });
  expect(api.post).toHaveBeenCalledWith("/api/manager/website-design/assigned-offers/3/claim", { confirm_replace: false }, { headers: { "X-Company-Id": "42" } });
});

test("reuses the short-lived catalogue when a review mounts after the offer page", async () => {
  api.get.mockImplementation((url, options) => url.endsWith("/services") ? Promise.resolve({ data: { services } }) : Promise.resolve({ data: { offer: { service_key: options.params.service_key } } }));
  const { result: firstResult, unmount } = renderHook(() => useWebsiteDesignOffer());
  await waitFor(() => expect(firstResult.current.resolved).toBe(true));
  unmount();
  const { result: secondResult } = renderHook(() => useWebsiteDesignOffer());
  await waitFor(() => expect(secondResult.current.resolved).toBe(true));
  expect(api.get.mock.calls.filter(([url]) => url.endsWith("/services"))).toHaveLength(1);
});

test("hides the previous tier immediately while the new tier is loading", async () => {
  api.get.mockReset();
  api.get.mockImplementation((url, options) => url.endsWith("/services") ? Promise.resolve({ data: { services } }) : options.params.service_key === "website_design_basic"
    ? Promise.resolve({ data: { offer: { service_key: "website_design_basic", final_amount: 29900 } } })
    : new Promise(() => {}));
  const { result, rerender } = renderHook(({ serviceKey }) => useWebsiteDesignOffer({ serviceKey }), {
    initialProps: { serviceKey: "website_design_basic" },
  });
  await waitFor(() => expect(result.current.resolved).toBe(true));
  rerender({ serviceKey: "website_design_growth" });
  expect(result.current.offer).toBeNull();
  expect(result.current.resolved).toBe(false);
  expect(result.current.loading).toBe(true);
});

test("does not expose a purchase price when the configured service is unavailable", async () => {
  api.get.mockReset();
  api.get.mockImplementation((url) => Promise.resolve({ data: url.endsWith("/services") ? { services: [{ service_key: "website_design_basic", available: false }] } : { package: { original_amount: 49900 } } }));
  const { result } = renderHook(() => useWebsiteDesignOffer());
  await waitFor(() => expect(result.current.error).toBeTruthy());
  expect(result.current.resolved).toBe(false);
  expect(result.current.package).toBeNull();
});

test("keeps tenant-scoped notification summaries when Basic pricing is unavailable", async () => {
  api.get.mockImplementation((url) => Promise.resolve({ data: url.endsWith("/services")
    ? { services: [{ service_key: "website_design_basic", available: false }] }
    : { assigned_offers: [{ id: 9 }], saved_offers: [{ service_key: "website_design_growth", status: "active" }] } }));
  const { result } = renderHook(() => useWebsiteDesignOffer());
  await waitFor(() => expect(result.current.error).toBeTruthy());
  expect(result.current.package).toBeNull();
  expect(result.current.notificationAssignments).toEqual([{ id: 9 }]);
  expect(result.current.savedOffers).toEqual([{ service_key: "website_design_growth", status: "active" }]);
});

test("does not show an actionable saved price that conflicts with the verified tier", async () => {
  api.get.mockImplementation((url) => Promise.resolve({ data: url.endsWith("/services") ? { services } : {
    offer: { status: "active", original_amount: 10000, final_amount: 5000, currency: "usd" },
  } }));
  const { result } = renderHook(() => useWebsiteDesignOffer());
  await waitFor(() => expect(result.current.error).toBeTruthy());
  expect(result.current.resolved).toBe(false);
  expect(result.current.offer).toBeNull();
  expect(result.current.package).toBeNull();
});

test("keeps the tier catalogue mounted while a same-company offer refresh is pending", async () => {
  let resolveRefresh;
  let pending = false;
  api.get.mockImplementation((url) => url.endsWith("/services") ? Promise.resolve({ data: { services } }) : pending
    ? new Promise((resolve) => { resolveRefresh = resolve; })
    : Promise.resolve({ data: { offer: null, assigned_offers: [{ id: 9 }] } }));
  const { result } = renderHook(() => useWebsiteDesignOffer());
  await waitFor(() => expect(result.current.resolved).toBe(true));
  pending = true;
  act(() => { result.current.refresh(); });
  await waitFor(() => expect(result.current.loading).toBe(true));
  expect(result.current.notificationServices).toEqual(services);
  await act(async () => { resolveRefresh({ data: { offer: null, assigned_offers: [] } }); });
  await waitFor(() => expect(result.current.loading).toBe(false));
});
