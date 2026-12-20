import { alpha } from "@mui/material/styles";

export const hubCardSx = (theme) => ({
  height: "100%",
  display: "flex",
  flexDirection: "column",
  borderRadius: "6px",
  bgcolor: alpha(theme.palette.background.paper, 0.96),
  borderColor: alpha(theme.palette.text.primary, 0.15),
  boxShadow: `0 6px 20px ${alpha(theme.palette.common.black, 0.05)}`,
});

export const hubCardContentSx = {
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: 1.25,
  flexGrow: 1,
  p: 2.5,
  "&:last-child": { pb: 2.5 },
};

export const hubTitleSx = { fontSize: "1.05rem", lineHeight: 1.35, minHeight: { xs: "auto", md: "2.7em" } };
export const hubDescriptionSx = { lineHeight: 1.6, minHeight: { xs: "auto", md: "4.8em" } };
