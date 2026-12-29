import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

import WebsiteSuite from "./WebsiteSuite";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key, options = {}) => options.defaultValue || key }),
}));
jest.mock("../../../components/ui/ManagementFrame", () => ({ children }) => <div>{children}</div>);
jest.mock("./WebsiteManager", () => ({ focusSeo, focusPrivacy }) => <div>{focusSeo ? "SEO manager content" : focusPrivacy ? "Privacy manager content" : "Website manager content"}</div>);
jest.mock("./WebsiteAnalyticsView", () => () => <div>Website analytics content</div>);
jest.mock("./VisualSiteBuilder", () => ({ initialBuilderTabIndex }) => (
  <div>{initialBuilderTabIndex === 1 ? "Modern theme collection" : "Builder content"}</div>
));
jest.mock("./InlineSiteEditor", () => () => <div>Editor content</div>);
jest.mock("../../../components/website/WebsiteDesignReviewDialog", () => ({ open }) => (
  open ? <div>Website design review</div> : null
));
jest.mock("../../../components/website/useWebsiteDesignOffer", () => () => ({ offer: null, resolved: true }));

describe("WebsiteSuite tool reopening", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/manager/dashboard?view=website-pages");
  });

  test("reopens the already-selected Website Manager after closing", async () => {
    render(<WebsiteSuite />);
    const managerTab = screen.getByRole("tab", { name: "manager.websiteSuite.tabs.manager.label" });

    fireEvent.click(managerTab);
    expect(screen.getByText("Website manager content")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "close" }));
    await waitFor(() => expect(screen.queryByText("Website manager content")).not.toBeInTheDocument());
    await waitFor(() => expect(managerTab).toHaveFocus());

    fireEvent.click(managerTab);
    expect(screen.getByText("Website manager content")).toBeInTheDocument();
  });

  test("closes and reopens SEO and switches tools without double invocation", async () => {
    render(<WebsiteSuite />);
    const seoTab = screen.getByRole("tab", { name: "management.domainSettings.seo.title" });
    fireEvent.click(seoTab);
    expect(screen.getByText("SEO manager content")).toBeInTheDocument();
    expect(window.location.search).toContain("websiteTab=seo");

    fireEvent.click(screen.getByRole("button", { name: "close" }));
    await waitFor(() => expect(screen.queryByText("SEO manager content")).not.toBeInTheDocument());
    expect(window.location.search).not.toContain("websiteTab");
    fireEvent.click(seoTab);
    expect(screen.getByText("SEO manager content")).toBeInTheDocument();
  });

  test("opens the next tool with keyboard tab navigation", async () => {
    render(<WebsiteSuite />);
    const managerTab = screen.getByRole("tab", { name: "manager.websiteSuite.tabs.manager.label" });
    act(() => managerTab.focus());
    fireEvent.keyDown(managerTab, { key: "ArrowRight", code: "ArrowRight" });
    const privacyTab = screen.getByRole("tab", { name: "management.website.privacy.title" });
    await waitFor(() => expect(privacyTab).toHaveFocus());
    fireEvent.click(privacyTab);

    expect(await screen.findByText("Privacy manager content")).toBeInTheDocument();
    expect(window.location.search).toContain("websiteTab=privacy");
  });

  test("keeps privacy and analytics as Website & Pages tabs", async () => {
    render(<WebsiteSuite />);

    fireEvent.click(screen.getByRole("tab", { name: "management.website.privacy.title" }));
    expect(await screen.findByText("Privacy manager content")).toBeInTheDocument();
    expect(window.location.search).toContain("websiteTab=privacy");
    fireEvent.click(screen.getByRole("button", { name: "close" }));
    await waitFor(() => expect(screen.queryByText("Privacy manager content")).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole("tab", { name: "management.website.analytics.title" }));
    expect(await screen.findByText("Website analytics content")).toBeInTheDocument();
    expect(window.location.search).toContain("websiteTab=analytics");
  });

  test("opens the modern theme collection from Website Templates", async () => {
    render(<WebsiteSuite />);

    fireEvent.click(screen.getByRole("tab", { name: "manager.websiteSuite.tabs.templates.label" }));

    expect(await screen.findByText("Modern theme collection")).toBeInTheDocument();
    expect(screen.queryByText("Template content")).not.toBeInTheDocument();
    expect(window.location.search).toContain("websiteTab=templates");
  });

  test("opens the builder directly from the dashboard shortcut", () => {
    window.history.replaceState(null, "", "/manager/dashboard?view=website-pages&websiteTab=builder");
    render(<WebsiteSuite />);
    expect(screen.getByText("Builder content")).toBeInTheDocument();
  });

  test("offers the shared website design review before opening a tool", async () => {
    render(<WebsiteSuite />);

    fireEvent.click(screen.getByRole("button", { name: "Explore website design services" }));

    expect(await screen.findByText("Website design review")).toBeInTheDocument();
  });
});
