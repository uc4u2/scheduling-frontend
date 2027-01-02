import React from "react";
import { render, screen } from "@testing-library/react";
import { WebsiteChromeControls } from "./WebsiteChromeControls";

const link = "https://example.com/book#staff/1";
const header = {
  custom_navigation: true,
  primary_cta: { label: "Book now", href: link },
  nav_items: [{ label: "Practice", href: "/about", children: [{ label: "Book", href: link }] }],
};

test("advises on matching destinations without editing either link", () => {
  const onChange = jest.fn();
  const view = (values) => <WebsiteChromeControls header={values} onChange={onChange}
    MenuEditor={() => null} allowChildren />;
  const { rerender } = render(view(header));
  expect(screen.getByRole("status")).toHaveTextContent("keep both links");
  expect(screen.getByText(/within the brand area/)).toBeVisible();
  rerender(view({ ...header, nav_items: [{ href: link }] }));
  expect(screen.getByRole("status")).toBeVisible();
  rerender(view({ ...header, primary_cta: { ...header.primary_cta, href: link.replace("/1", "/2") } }));
  expect(screen.queryByRole("status")).toBeNull();
  rerender(view({ ...header, custom_navigation: false }));
  expect(screen.queryByRole("status")).toBeNull();
  expect(onChange).not.toHaveBeenCalled();
});
