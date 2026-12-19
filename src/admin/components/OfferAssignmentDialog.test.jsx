import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import OfferAssignmentDialog from "./OfferAssignmentDialog";
import platformAdminApi from "../../api/platformAdminApi";

jest.mock("../../api/platformAdminApi", () => ({ post: jest.fn() }));

const promotion = {
  id: 7,
  status: "active",
  campaign_name: "Winter Website Setup",
  promotion_code: "WINTER",
  original_amount: 49900,
  final_amount: 29900,
  currency: "usd",
};

describe("OfferAssignmentDialog", () => {
  beforeEach(() => jest.clearAllMocks());

  it("posts the immutable all-matching selection snapshot and exclusions for review", async () => {
    platformAdminApi.post.mockResolvedValue({ data: { preview: {
      batch_id: "batch-1", selection_digest: "digest", counts: { selected: 348, eligible: 320, already_assigned: 10, purchased: 8, disabled: 10 },
    } } });
    render(<OfferAssignmentDialog
      open
      promotions={[promotion]}
      initialPromotionId={7}
      initialSelection={{ all_matching: true, q: "studio", matching_count: 350 }}
      initialExcludedCompanyIds={[2, 3]}
    />);

    expect(screen.getByText(/348 businesses are selected from Platform Command Center/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Review recipients" }));

    await waitFor(() => expect(platformAdminApi.post).toHaveBeenCalledWith(
      "/website-design/offer-assignments/preview",
      expect.objectContaining({
        promotion_id: 7,
        selection: expect.objectContaining({ all_matching: true, q: "studio" }),
        excluded_company_ids: [2, 3],
      }),
    ));
    await waitFor(() => expect(screen.getAllByText((_content, node) => (
      node?.textContent?.includes("320 new eligible assignments")
    )).length).toBeGreaterThan(0));
  });
});
