import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";

import WebsiteBrandingCard from "./WebsiteBrandingCard";
import { studioDesignChanges } from "./StudioDesignControls";
import { defaultFooterConfig, defaultHeaderConfig } from "../../utils/headerFooter";

jest.mock("../../utils/api", () => ({
  website: {},
}));

describe("WebsiteBrandingCard Modern theme surface", () => {
  it("keeps a private menu, CTA and footer together when saving manual edits", () => {
    const items = [{ label: "Practice", href: "/about", children: [{ label: "Book", href: "/book" }] }];
    const header = { ...defaultHeaderConfig(), nav_items: items, custom_navigation: true,
      primary_cta: { label: "Book", href: "/book", style: "outline" } };
    const footer = { ...defaultFooterConfig(), text: "Before" };
    const changes = studioDesignChanges({ header, footer }, {
      ...header, nav_items: [{ ...items[0], label: "About us" }], primary_cta: { ...header.primary_cta, label: "Reserve" },
    }, {}, false, { ...footer, text: "After" }, { menu_source: "manual" });
    expect(changes.navigation.items[0].children).toEqual(items[0].children);
    expect(changes.header.primary_cta.label).toBe("Reserve");
    expect(changes.footer).toEqual({ text: "After" });
    expect(studioDesignChanges({ header, footer }, header, {}, false, footer, {})).toEqual({});
  });

  it.each([
    ["//outside.example", false],
    ["javascript:", false],
    ["https://user@outside.example", false],
    ["https://booking.example/#staff_member/1", true],
  ])("checks the scroll CTA before saving %s", (href, allowed) => {
    const onSave = jest.fn();
    render(
      <WebsiteBrandingCard
        companyId={7}
        headerValue={{ ...defaultHeaderConfig(), scroll_cta_enabled: true, scroll_cta_href: href }}
        footerValue={defaultFooterConfig()}
        themeOverridesValue={{}}
        navOverridesValue={{}}
        surface="quiet-harbor"
        onSave={onSave}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Save & refresh" }));
    expect(onSave).toHaveBeenCalledTimes(allowed ? 1 : 0);
  });

  it("shows Forge controls that affect the renderer and hides Classic-only utility controls", () => {
    const onChangeHeader = jest.fn();
    render(
      <WebsiteBrandingCard
        companyId={7}
        companySlug="forge-demo"
        companyName="Handoff Demo Spa"
        headerValue={{
          ...defaultHeaderConfig(),
          text: "",
          tagline: "Strength for real life",
        }}
        footerValue={defaultFooterConfig()}
        themeOverridesValue={{}}
        navOverridesValue={{}}
        surface="forge-motion"
        floatingSaveVisible={false}
        onChangeHeader={onChangeHeader}
        onChangeFooter={jest.fn()}
        onChangeThemeOverrides={jest.fn()}
        onChangeNavOverrides={jest.fn()}
        onSave={jest.fn()}
      />
    );

    expect(screen.getByTestId("forge-motion-branding-surface")).toBeInTheDocument();
    const textBrand = screen.getByLabelText("Text brand");
    expect(textBrand).toHaveValue("Handoff Demo Spa");
    expect(
      screen.getByText("Using the company name as the default. Editing this changes only the website header.")
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Text brand subtitle")).toHaveValue("Strength for real life");
    expect(screen.queryByLabelText("Utility bar left text")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save & refresh Canvas" })).toBeInTheDocument();

    fireEvent.change(textBrand, { target: { value: "Spa Header Only" } });
    expect(onChangeHeader).toHaveBeenCalledWith(
      expect.objectContaining({ text: "Spa Header Only" })
    );
  });

  it("treats text-brand visibility and the optional subtitle as independent settings", () => {
    const onChangeHeader = jest.fn();
    render(
      <WebsiteBrandingCard
        companyId={37}
        companySlug="dr-behnaz"
        companyName="Bridge of Care Community Services"
        headerValue={{
          ...defaultHeaderConfig(),
          logo_asset: null,
          logo_asset_id: null,
          show_brand_text: false,
          tagline: "",
          logo_width: 88,
          logo_height: 36,
        }}
        footerValue={defaultFooterConfig()}
        themeOverridesValue={{}}
        navOverridesValue={{}}
        surface="quiet-harbor"
        floatingSaveVisible={false}
        onChangeHeader={onChangeHeader}
        onChangeFooter={jest.fn()}
        onChangeThemeOverrides={jest.fn()}
        onChangeNavOverrides={jest.fn()}
        onSave={jest.fn()}
      />
    );

    expect(screen.getByLabelText("Show text brand")).not.toBeChecked();
    expect(screen.getByText(/header has no visible brand/i)).toBeInTheDocument();
    expect(screen.getByLabelText("Text brand subtitle")).toHaveValue("");
    expect(screen.getByLabelText("Logo width (px)")).toHaveValue(88);
    expect(screen.getByLabelText("Max height (px)")).toHaveValue(36);
    expect(screen.getByText(/leave blank to hide this line in every Next\.js template/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Logo width (px)"), { target: { value: "104" } });
    expect(onChangeHeader).toHaveBeenCalledWith(expect.objectContaining({ logo_width: 104 }));
    fireEvent.change(screen.getByLabelText("Max height (px)"), { target: { value: "42" } });
    expect(onChangeHeader).toHaveBeenCalledWith(expect.objectContaining({ logo_height: 42 }));

    fireEvent.click(screen.getByLabelText("Show text brand"));
    expect(onChangeHeader).toHaveBeenCalledWith(expect.objectContaining({ show_brand_text: true }));
  });

  it("shows Quiet Harbor footer visibility controls, resolved values, duplicate warnings, and draft status", () => {
    const onChangeFooter = jest.fn();
    render(
      <WebsiteBrandingCard
        companyId={37}
        companySlug="dr-behnaz"
        companyName="Dr. Behnaz"
        siteTitle="Bridge of Care Community Services"
        resolvedContact={{
          email: "owner@example.com",
          phone: "4165550110",
          address: "100 Community Way, Toronto, ON",
        }}
        headerValue={defaultHeaderConfig()}
        footerValue={{
          ...defaultFooterConfig(),
          columns: [{ title: "Connect", links: [{ label: "Email", href: "mailto:owner@example.com" }] }],
          contact_eyebrow: "Reach out",
          contact_introduction: "We are here to listen.",
          contact_cta_label: "Contact our team",
          contact_cta_href: "/contact",
        }}
        themeOverridesValue={{}}
        navOverridesValue={{}}
        surface="quiet-harbor"
        floatingSaveVisible={false}
        hasUnpublishedChanges
        onChangeHeader={jest.fn()}
        onChangeFooter={onChangeFooter}
        onChangeThemeOverrides={jest.fn()}
        onChangeNavOverrides={jest.fn()}
        onRequestContactJump={jest.fn()}
        onSave={jest.fn()}
      />
    );

    expect(screen.getByTestId("footer-draft-status")).toHaveTextContent("differs from the currently published");
    expect(screen.getByLabelText("Show contact card")).toBeChecked();
    expect(screen.getByLabelText("Repeat header page navigation in footer")).toBeChecked();
    expect(screen.getByLabelText("Show public email")).toBeChecked();
    expect(screen.getByLabelText("Show phone")).toBeChecked();
    expect(screen.getByLabelText("Show address")).toBeChecked();
    expect(screen.getAllByDisplayValue("owner@example.com").length).toBeGreaterThan(0);
    expect(screen.getByText(/same email as the Contact Card/i)).toBeInTheDocument();
    expect(screen.getAllByText("Reach out").length).toBeGreaterThan(0);
    expect(screen.getByDisplayValue("Contact our team")).toBeInTheDocument();
    expect(screen.getByText(/\{\{siteTitle\}\}/)).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Show phone"));
    expect(onChangeFooter).toHaveBeenCalledWith(expect.objectContaining({ show_phone: false }));

    fireEvent.change(screen.getByLabelText("Footer email (website only)"), {
      target: { value: "footer@example.com" },
    });
    expect(onChangeFooter).toHaveBeenCalledWith(expect.objectContaining({ contact_email: "footer@example.com" }));

    fireEvent.click(screen.getByLabelText("Repeat header page navigation in footer"));
    expect(onChangeFooter).toHaveBeenCalledWith(expect.objectContaining({ show_navigation: false }));
  });

  it("distinguishes unsaved local settings from saved draft and published settings", () => {
    const baseProps = {
      companyId: 37,
      companySlug: "dr-behnaz",
      companyName: "Dr. Behnaz",
      headerValue: defaultHeaderConfig(),
      footerValue: defaultFooterConfig(),
      themeOverridesValue: {},
      navOverridesValue: {},
      surface: "quiet-harbor",
      floatingSaveVisible: false,
      onChangeHeader: jest.fn(),
      onChangeFooter: jest.fn(),
      onChangeThemeOverrides: jest.fn(),
      onChangeNavOverrides: jest.fn(),
      onSave: jest.fn(),
    };
    const { rerender } = render(<WebsiteBrandingCard {...baseProps} hasUnsavedChanges />);
    expect(screen.getByTestId("footer-unsaved-status")).toBeInTheDocument();

    rerender(<WebsiteBrandingCard {...baseProps} hasUnpublishedChanges />);
    expect(screen.getByTestId("footer-draft-status")).toBeInTheDocument();

    rerender(<WebsiteBrandingCard {...baseProps} />);
    expect(screen.getByTestId("footer-published-status")).toBeInTheDocument();
  });
});
