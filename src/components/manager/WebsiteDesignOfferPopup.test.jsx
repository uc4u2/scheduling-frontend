import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import WebsiteDesignOfferPopup from "./WebsiteDesignOfferPopup";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key, fallback) => fallback || key }) }));
jest.mock("../website/WebsiteDesignReviewDialog", () => ({ open }) => (
  open ? <div data-testid="website-design-review">Review</div> : null
));

const packageDetails = { original_amount: 49900, currency: "usd" };
const newOwner = {
  id: 12,
  is_primary: true,
  website_setup_welcome_eligible_at: "2026-12-18T12:00:00Z",
  company: { id: 44 },
};
const activeOffer = {
  identity: "44:promo_123",
  status: "active",
  promotion_code: "SAVE200",
  original_amount: 49900,
  discount_amount: 20000,
  final_amount: 29900,
  currency: "usd",
  stripe_expires_at: "2027-01-01T12:00:00Z",
  campaign_commitments: {},
};

function renderPopup(props = {}) {
  return render(
    <WebsiteDesignOfferPopup
      enabled
      currentUserInfo={newOwner}
      websitePackage={packageDetails}
      onBuildItYourself={jest.fn()}
      onOpenOffers={jest.fn()}
      {...props}
    />
  );
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date("2026-12-18T12:00:00Z"));
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  jest.useRealTimers();
});

test("shows the generic website choice once for a newly eligible primary owner", () => {
  renderPopup();
  act(() => jest.advanceTimersByTime(800));
  expect(screen.getByText("Welcome to Schedulaa!")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Build my website" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Explore setup services" })).toBeInTheDocument();
});

test("the optional AI route dismisses only the existing welcome", () => {
  const onCustomizeWithAI = jest.fn();
  renderPopup({ onCustomizeWithAI });
  act(() => jest.advanceTimersByTime(800));
  expect(screen.getByText(/spring promotion/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Customize with AI" }));
  expect(onCustomizeWithAI).toHaveBeenCalledTimes(1);
  act(() => jest.advanceTimersByTime(500));
  expect(screen.queryByRole("button", { name: "Customize with AI" })).toBeNull();
});

test("does not show the generic popup for an historical owner without the explicit marker", () => {
  renderPopup({ currentUserInfo: { ...newOwner, website_setup_welcome_eligible_at: null } });
  act(() => jest.advanceTimersByTime(800));
  expect(screen.queryByText("Welcome to Schedulaa!")).not.toBeInTheDocument();
});

test("does not display a sales popup after a Website Design purchase", () => {
  renderPopup({ offer: { ...activeOffer, status: "redeemed", paid_at: "2026-12-18T12:00:00Z" } });
  act(() => jest.advanceTimersByTime(800));
  expect(screen.queryByText("Your special offer is waiting!")).not.toBeInTheDocument();
  expect(screen.queryByText("Welcome to Schedulaa!")).not.toBeInTheDocument();
});

test("a Growth assignment remains available after a Basic purchase and opens its tier", () => {
  const onOpenOffers = jest.fn();
  renderPopup({
    offer: { ...activeOffer, status: "redeemed", paid_at: "2026-12-18T12:00:00Z" },
    assignedOffers: [{ id: 9, status: "available", show_dashboard_popup: true, promotion: { id: 19, service_key: "website_design_growth", promotion_code: "GROWTH", original_amount: 150000, final_amount: 70000, discount_amount: 80000, currency: "usd" } }],
    onOpenOffers,
  });
  act(() => jest.advanceTimersByTime(800));
  fireEvent.click(screen.getByRole("button", { name: "View offer" }));
  expect(onOpenOffers).toHaveBeenCalledWith("website_design_growth", "GROWTH");
});

test("an assigned Growth offer is discoverable even when Basic has a saved promotion", () => {
  renderPopup({
    offer: { ...activeOffer, service_key: "website_design_basic", promotion_identity: "basic" },
    assignedOffers: [{ id: 9, status: "available", show_dashboard_popup: true, promotion: { id: 19, service_key: "website_design_growth", promotion_identity: "growth", promotion_code: "GROWTH", original_amount: 150000, final_amount: 70000, discount_amount: 80000, currency: "usd" } }],
  });
  act(() => jest.advanceTimersByTime(800));
  expect(screen.getByText("GROWTH")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "View offer" })).toBeInTheDocument();
});

test("does not advertise a Growth assignment after Growth was purchased", () => {
  renderPopup({
    currentUserInfo: { ...newOwner, website_setup_welcome_eligible_at: null },
    savedOffers: [{ service_key: "website_design_growth", status: "purchased", paid_at: "2026-12-18T12:00:00Z" }],
    assignedOffers: [{ id: 9, status: "available", show_dashboard_popup: true, promotion: { id: 19, service_key: "website_design_growth", promotion_code: "GROWTH" } }],
  });
  act(() => jest.advanceTimersByTime(800));
  expect(screen.queryByText("GROWTH")).not.toBeInTheDocument();
});

test("does not advertise an assignment whose tier price is not verified", () => {
  renderPopup({
    currentUserInfo: { ...newOwner, website_setup_welcome_eligible_at: null },
    availableServices: [{ service_key: "website_design_growth", available: false, original_amount: null }],
    assignedOffers: [{ id: 9, status: "available", show_dashboard_popup: true, promotion: { id: 19, service_key: "website_design_growth", promotion_code: "GROWTH", original_amount: 150000, final_amount: 70000, currency: "usd" } }],
  });
  act(() => jest.advanceTimersByTime(800));
  expect(screen.queryByText("GROWTH")).not.toBeInTheDocument();
});

test("shows a saved active offer and hands off to review without starting payment", () => {
  renderPopup({ offer: activeOffer });
  act(() => jest.advanceTimersByTime(800));
  expect(screen.getByText("Your special offer is waiting!")).toBeInTheDocument();
  expect(screen.getByText("SAVE200")).toBeInTheDocument();
  expect(screen.getByText(/Your website setup price: US\$299/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Claim my offer" }));
  expect(screen.getByTestId("website-design-review")).toBeInTheDocument();
});

test("remind later waits three days and is scoped to the active company and manager", () => {
  const { unmount } = renderPopup({ offer: activeOffer });
  act(() => jest.advanceTimersByTime(800));
  fireEvent.click(screen.getByRole("button", { name: "Remind me later" }));
  unmount();

  renderPopup({ offer: activeOffer });
  act(() => jest.advanceTimersByTime(800));
  expect(screen.queryByText("Your special offer is waiting!")).not.toBeInTheDocument();
  cleanup();

  act(() => jest.advanceTimersByTime(3 * 24 * 60 * 60 * 1000));
  renderPopup({ offer: activeOffer, currentUserInfo: { ...newOwner, company: { id: 45 } } });
  act(() => jest.advanceTimersByTime(800));
  expect(screen.getByText("Your special offer is waiting!")).toBeInTheDocument();
});

test("remind later permits one additional display after three days", () => {
  const { unmount } = renderPopup({ offer: activeOffer });
  act(() => jest.advanceTimersByTime(800));
  fireEvent.click(screen.getByRole("button", { name: "Remind me later" }));
  unmount();

  act(() => jest.advanceTimersByTime(3 * 24 * 60 * 60 * 1000));
  renderPopup({ offer: activeOffer });
  act(() => jest.advanceTimersByTime(800));
  expect(screen.getByText("Your special offer is waiting!")).toBeInTheDocument();
});
