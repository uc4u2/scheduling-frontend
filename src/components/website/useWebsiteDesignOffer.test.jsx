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
