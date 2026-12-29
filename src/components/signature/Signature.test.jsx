import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import MobileManagerHome from "../manager/MobileManagerHome";
import api from "../../utils/api";
import { PreviewSwitch, SignatureBoundary, signatureConfigEvent, signatureScope, useSignature } from "./Signature";

jest.mock("../../utils/api", () => ({ get: jest.fn() }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key, fallback) => fallback || key, i18n: {} }) }));
const config = { enabled: true, disabled: false, companyId: 21, userId: 7 };
const tree = (token, route = "/manager/dashboard") => (
  <SignatureBoundary eligible token={token} api={api} location={new URL(route, "https://example.test")}>
    <PreviewSwitch />
    <input aria-label="Draft" />
  </SignatureBoundary>
);

beforeEach(() => {
  window.__SCHEDULAA_SIGNATURE__ = config;
  api.get.mockReset().mockResolvedValue({ data: { company: { id: 21 }, id: 7 } });
});
afterEach(() => {
  delete window.__SCHEDULAA_SIGNATURE__;
  delete window.__SCHEDULAA_SIGNATURE_POLICY__;
});

it("applies an emergency override immediately without reloading the workspace", async () => {
  window.__SCHEDULAA_SIGNATURE_POLICY__ = { enabled: true, expiresAt: Date.now() + 60000 };
  render(tree("session"));
  fireEvent.click(await screen.findByRole("button", { name: "Switch to Signature" }));
  const draft = screen.getByLabelText("Draft");
  fireEvent.change(draft, { target: { value: "draft" } });
  act(() => {
    window.__SCHEDULAA_SIGNATURE_POLICY__ = { enabled: false };
    window.dispatchEvent(new Event(signatureConfigEvent));
  });
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getByLabelText("Draft")).toBe(draft);
  expect(draft.value).toEqual("draft");
});

it.each([{ enabled: true }, { enabled: true, expiresAt: 0 }, { enabled: "true", expiresAt: Date.now() + 10000 }])(
  "rejects an invalid or expired global policy", policy => {
    window.__SCHEDULAA_SIGNATURE_POLICY__ = policy;
    render(tree("session"));
    expect(api.get).not.toHaveBeenCalled();
    expect(screen.queryByRole("button")).toBeNull();
  });

it.each([null, {}, { ...config, enabled: "true" }, { ...config, disabled: true },
  { ...config, userId: "7" }, { ...config, companyId: 0 }, { ...config, disabled: undefined }])(
  "fails closed for invalid configuration %p", invalid => expect(signatureScope(invalid)).toBeNull()
);

it.each(["/admin", "/dashboard", "/manager/website/editor", "/manager/dashboard?view=website-pages", "/booking"])(
  "excludes %s", route => {
    render(tree("session", route));
    expect(api.get).not.toHaveBeenCalled();
    expect(screen.queryByRole("button")).toBeNull();
  }
);

it.each([{ company: { id: 21 }, id: 8 }, { company: { id: 22 }, id: 7 }, {}])(
  "does not offer a preview for a different account %p", async data => {
    api.get.mockResolvedValue({ data });
    render(tree("session"));
    await act(async () => { await api.get.mock.results[0].value; });
    expect(screen.queryByRole("button")).toBeNull();
  }
);

it("switches both ways without remounting a draft and immediately honors the kill switch", async () => {
  render(tree("session"));
  const draft = screen.getByLabelText("Draft");
  fireEvent.change(draft, { target: { value: "unfinished" } });
  const toggle = await screen.findByRole("button", { name: "Switch to Signature" });
  expect(toggle).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(toggle);
  act(() => {
    window.__SCHEDULAA_SIGNATURE__ = { ...config, disabled: true };
    window.dispatchEvent(new Event(signatureConfigEvent));
  });
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getByLabelText("Draft")).toBe(draft);
  expect(draft.value).toBe("unfinished");
});

it("clears the previous preview on session replacement", async () => {
  const { rerender } = render(tree("first"));
  fireEvent.click(await screen.findByRole("button"));
  api.get.mockRejectedValueOnce(new Error("Unavailable"));
  rerender(tree("second"));
  await act(async () => { await api.get.mock.results[1].value.catch(() => {}); });
  expect(screen.queryByRole("button")).toBeNull();
});

it("keeps an open manager customization draft during fallback", async () => {
  render(<SignatureBoundary eligible token="session" api={api} location={new URL("https://example.test/manager/dashboard")}>
    <PreviewSwitch />
    <MobileManagerHome currentUserInfo={{ is_manager: true }}
      dashboardPreferences={{ available_action_ids: ["clients"], action_ids: ["clients"] }}
      allowedViewKeys={["clients"]} />
  </SignatureBoundary>);
  fireEvent.click(await screen.findByRole("button", { name: "Switch to Signature" }));
  fireEvent.click(screen.getByRole("button", { name: "Customize" }));
  const search = screen.getByRole("searchbox");
  fireEvent.change(search, { target: { value: "Client" } });
  act(() => {
    window.__SCHEDULAA_SIGNATURE__ = { ...config, disabled: true };
    window.dispatchEvent(new Event(signatureConfigEvent));
  });
  expect(screen.getByRole("searchbox")).toBe(search);
  expect(search.value).toBe("Client");
});

describe("global workspace presentation", () => {
  const previousFetch = global.fetch;
  beforeEach(() => {
    delete window.__SCHEDULAA_SIGNATURE__;
    localStorage.removeItem("company_id");
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ enabled: true }) });
  });
  afterEach(() => {
    global.fetch = previousFetch;
    localStorage.removeItem("company_id");
  });

  it.each([["manager", true, 89], ["employee", false, 41], ["recruiter", false, 207]])(
    "defaults to Signature for an authenticated %s and keeps a draft on fallback",
    async (role, is_manager, companyId) => {
      api.get.mockResolvedValue({ data: { id: 15, company: { id: companyId }, role, is_manager } });
      render(tree("session", "/" + role + "/dashboard"));
      const toggle = await screen.findByRole("button", { name: "Switch to Classic" });
      const draft = screen.getByLabelText("Draft");
      fireEvent.change(draft, { target: { value: "unfinished" } });
      fireEvent.click(toggle);
      expect(screen.getByRole("button", { name: "Switch to Signature" })).toBeInTheDocument();
      fireEvent.click(toggle);
      global.fetch.mockResolvedValue({ ok: true, json: async () => ({ enabled: false }) });
      await act(async () => { window.dispatchEvent(new Event(signatureConfigEvent)); });
      expect(screen.queryByRole("button")).toBeNull();
      expect(screen.getByLabelText("Draft")).toBe(draft);
      expect(draft.value).toBe("unfinished");
    }
  );

  it.each([["Junior", false], ["Junior", true], ["Manager", true]])(
    "uses verified staff identity for legacy title %s (manager %s)",
    async (role, is_manager) => {
      api.get.mockResolvedValue({ data: { id: 15, company: { id: 73 }, role, is_manager, is_primary: false } });
      render(tree("session", is_manager ? "/manager/dashboard" : "/employee/home"));
      expect(await screen.findByRole("button", { name: "Switch to Classic" })).toBeInTheDocument();
    }
  );

  it("does not activate a different company or a non-workspace role", async () => {
    localStorage.setItem("company_id", "73");
    api.get.mockResolvedValue({ data: { id: 15, company: { id: 22 }, is_manager: true } });
    const { rerender } = render(tree("a"));
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("button")).toBeNull();
    api.get.mockResolvedValue({ data: { id: 15, company: { id: 73 }, is_manager: false, is_primary: false, role: "client" } });
    rerender(tree("b"));
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("holds the desktop employee home redirect until the policy is resolved", async () => {
    let resolve;
    global.fetch.mockReturnValue(new Promise(done => { resolve = done; }));
    function HomeGate() {
      const { checking, available } = useSignature();
      return <span>{checking ? "Waiting" : available ? "Home" : "My Time"}</span>;
    }
    render(
      <SignatureBoundary eligible token="session" api={api} location={new URL("https://example.test/employee/home")}>
        <HomeGate />
      </SignatureBoundary>
    );
    expect(screen.getByText("Waiting")).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
    await act(async () => { resolve({ ok: true, json: async () => ({ enabled: false }) }); });
    expect(screen.getByText("My Time")).toBeInTheDocument();
  });

  it("uses the public static asset route and keeps Classic on a missing policy", async () => {
    global.fetch.mockResolvedValue({ ok: false, status: 404 });
    render(tree("session"));
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith("/static/signature-policy.json",
      expect.objectContaining({ cache: "no-store", credentials: "omit" })));
    expect(api.get).not.toHaveBeenCalled();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("keeps Classic on unavailable policy and excluded routes", async () => {
    global.fetch.mockRejectedValue(new Error("offline"));
    const { rerender } = render(tree("session"));
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1));
    expect(api.get).not.toHaveBeenCalled();
    expect(screen.queryByRole("button")).toBeNull();
    global.fetch.mockClear();
    rerender(tree("session", "/manager/dashboard?view=website-pages&websiteTab=builder"));
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
