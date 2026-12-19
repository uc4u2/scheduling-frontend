import React from "react";
import { Stack, Typography } from "@mui/material";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";

export function websiteDesignCommitmentItems(commitments = {}) {
  const items = [];
  if (commitments.website_design_products_limit != null) {
    items.push(
      commitments.website_design_products_limit > 0
        ? `Up to ${commitments.website_design_products_limit} products or services added`
        : "Product or service setup is not included in this offer",
    );
  }
  if (commitments.website_design_domain_connection_assistance === true) {
    items.push("Domain connection assistance");
  } else if (commitments.website_design_domain_connection_assistance === false) {
    items.push("Domain connection assistance is not included");
  }
  if (commitments.website_design_revision_rounds != null) {
    items.push(
      commitments.website_design_revision_rounds > 0
        ? `${commitments.website_design_revision_rounds} revision round${commitments.website_design_revision_rounds === 1 ? "" : "s"}`
        : "Revision rounds are not included in this offer",
    );
  }
  if (commitments.website_design_delivery_business_days != null) {
    items.push(`${commitments.website_design_delivery_business_days}-business-day delivery target after we receive your materials`);
  }
  return items;
}

export default function WebsiteDesignCommitments({ commitments, compact = false, title = "Included with this offer" }) {
  const items = websiteDesignCommitmentItems(commitments);
  if (!items.length) return null;
  return (
    <Stack spacing={compact ? 0.7 : 1}>
      {title ? <Typography variant="subtitle2" fontWeight={800}>{title}</Typography> : null}
      <Stack component="ul" spacing={compact ? 0.55 : 0.8} sx={{ listStyle: "none", m: 0, p: 0 }}>
        {items.map((item) => (
          <Stack component="li" direction="row" spacing={0.9} alignItems="flex-start" key={item}>
            <CheckCircleOutlineRoundedIcon sx={{ color: "success.dark", fontSize: compact ? 17 : 19, mt: 0.05, flexShrink: 0 }} />
            <Typography variant={compact ? "caption" : "body2"} sx={{ lineHeight: 1.5 }}>{item}</Typography>
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
}
