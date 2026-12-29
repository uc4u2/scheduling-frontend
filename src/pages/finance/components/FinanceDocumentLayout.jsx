import React from "react";
import { Box, Paper, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";

// Size controls by available space inside the finance shell, including its sidebar.
export const financeToolbar = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: 1.25,
  minWidth: 0,
  "& > .MuiFormControl-root": { flex: "0 0 min(100%, 185px)", minWidth: 0, maxWidth: "100%" },
  "& > .MuiButton-root": { flexShrink: 0, minWidth: 96, maxWidth: "100%", minHeight: 40, px: 1.75 },
  "& > .MuiFormControl-root .MuiInputBase-root": { minHeight: 40 },
  "& > .MuiChip-root": { maxWidth: "100%" },
  "@media (max-width: 599px)": {
    "& > .MuiFormControl-root, & > .MuiButton-root": { flexGrow: 1, minHeight: 44 },
  },
};

export const documentFilters = {
  ...financeToolbar,
  "& > .MuiFormControl-root:first-of-type": { flex: "1 1 260px", minWidth: 0, maxWidth: 420 },
};

export const documentFlag = (color = "default") => ({ palette }) => {
  const dark = palette.mode === "dark";
  const ink = color === "default" ? palette.text.primary : palette[color][dark ? "light" : "dark"];
  const lightInk = { warning: "#824609", secondary: "#105B55" };
  const foreground = dark ? ink : lightInk[color] || ink;
  return {
    color: foreground,
    backgroundColor: alpha(ink, 0.06),
    borderColor: alpha(foreground, 0.24),
    height: "auto",
    minHeight: 25,
    borderRadius: "6px",
    fontWeight: 600,
    "& .MuiChip-label": { color: "inherit", whiteSpace: "normal", px: 1, py: 0.35, lineHeight: 1.35 },
  };
};

export function DocumentHeader({ title, description, children }) {
  return (
    <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" useFlexGap gap={1.5}>
      <Box sx={{ flex: "1 1 220px", minWidth: 0 }}>
        <Typography component="h2" variant="h6" fontWeight={700}>{title}</Typography>
        <Typography variant="body2" color="text.secondary">{description}</Typography>
      </Box>
      <Box sx={{ ...financeToolbar, flex: "0 1 auto", maxWidth: "100%" }}>{children}</Box>
    </Stack>
  );
}

export function DocumentList({ children, expanded, label }) {
  return (
    <Paper variant="outlined" sx={{ containerType: "inline-size", minWidth: 0, borderRadius: 2 }}>
      <Box role="region" aria-label={label} tabIndex={0} sx={{
        overflowX: "auto",
        "& table": { tableLayout: expanded ? "auto" : "fixed", minWidth: expanded ? 1550 : 0 },
        "& .MuiTableCell-root": { px: 1.5, py: 1.25, verticalAlign: "top", overflowWrap: "anywhere" },
        "& .MuiTableCell-head": { bgcolor: "action.hover", fontWeight: 700, color: "text.secondary", fontSize: "0.8rem" },
        "& .MuiTableRow-root:focus-within": { bgcolor: "action.hover" },
        "& .MuiButton-root": { minHeight: 36, maxWidth: "100%" },
        "& .MuiTableCell-root .MuiButton-startIcon": { mr: 0.5 },
        "& summary": { cursor: "pointer", color: "primary.main", fontWeight: 600, paddingBlock: 0.5 },
        "& summary:focus-visible": { outline: "2px solid", outlineColor: "primary.main" },
        ...(!expanded && {
          "@container (max-width: 900px)": {
            "& table, & tbody, & tr, & td": { display: "block", width: "100%" },
            "& thead": { position: "absolute", clipPath: "inset(50%)", width: "1px", height: "1px", overflow: "hidden" },
            "& tbody tr": { padding: 1.5, borderBottom: "1px solid", borderColor: "divider" },
            "& tbody tr:last-child": { borderBottom: 0 },
            "& tbody .MuiTableCell-root": { border: 0, px: 0, py: 0.5, textAlign: "start" },
            "& td[data-label]::before": {
              content: "attr(data-label)", display: "block", fontSize: "0.8rem", fontWeight: 600, color: "text.secondary",
            },
            "& .MuiButton-root, & .MuiIconButton-root": { minHeight: 44, minWidth: 44 },
          },
        }),
      }}>
        {children}
      </Box>
    </Paper>
  );
}
