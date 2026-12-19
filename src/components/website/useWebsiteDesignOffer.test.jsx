import { renderHook, waitFor } from "@testing-library/react";
import useWebsiteDesignOffer from "./useWebsiteDesignOffer";
import api from "../../utils/api";

jest.mock("../../hooks/useCompanyId", () => () => 42);
jest.mock("../../utils/api", () => ({ __esModule: true, default: { get: jest.fn() } }));

test("reads each service independently for the active company", async () => {
  api.get.mockImplementation((_url, { params }) => Promise.resolve({ data: { offer: { service_key: params.service_key } } }));
  const basic = renderHook(() => useWebsiteDesignOffer());
  const growth = renderHook(() => useWebsiteDesignOffer({ serviceKey: "website_design_growth" }));
  await waitFor(() => expect(basic.result.current.offer?.service_key).toBe("website_design_basic"));
  await waitFor(() => expect(growth.result.current.offer?.service_key).toBe("website_design_growth"));
  expect(api.get).toHaveBeenCalledTimes(2);
});

test("hides the previous tier immediately while the new tier is loading", async () => {
  api.get.mockReset();
  api.get.mockImplementation((_url, { params }) => params.service_key === "website_design_basic"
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
