import { alpha } from "@mui/material/styles";

// Keep the host theme's defaults, variants and callback overrides, including in portals.
function layer(existing, rules) {
  const result = { ...existing };
  for (const [component, slots] of Object.entries(rules)) {
    const original = existing?.[component];
    const styleOverrides = { ...original?.styleOverrides };
    for (const [slot, style] of Object.entries(slots)) {
      const previous = styleOverrides[slot];
      styleOverrides[slot] = previous ? props => [
        typeof previous === "function" ? previous(props) : previous, style,
      ] : style;
    }
    result[component] = { ...original, styleOverrides };
  }
  return result;
}

export function workspacePresentation(theme) {
  const { background, text, primary, mode, divider } = theme.palette;
  const dark = mode === "dark";
  const border = dark ? divider : "#d8dfe5";
  const subtle = alpha(primary.main, dark ? 0.12 : 0.045);
  const surface = { backgroundColor: background.paper, backgroundImage: "none", boxShadow: "none" };
  const focus = { outline: "3px solid #e77427", outlineOffset: 2 };
  const compact = theme.breakpoints.down("sm");
  const heading = { fontWeight: 750, letterSpacing: "-0.02em", lineHeight: 1.3, overflowWrap: "anywhere" };
  const touch = { "@media (pointer: coarse)": { minHeight: 44 } };
  const control = { minWidth: 0, fontSize: 14, lineHeight: 1.4, letterSpacing: 0 };
  const menu = { ...surface, border: "1px solid " + border, borderRadius: 10,
    boxShadow: "0 8px 24px " + alpha("#10213c", dark ? 0.4 : 0.12) };
  return {
    signatureWorkspace: true,
    typography: {
      ...theme.typography,
      h4: { ...theme.typography.h4, ...heading, fontSize: 24, [compact]: { fontSize: 21 } },
      h5: { ...theme.typography.h5, ...heading, fontSize: 20 },
      h6: { ...theme.typography.h6, fontWeight: 700, fontSize: 17, lineHeight: 1.4 },
      body2: { ...theme.typography.body2, fontSize: 14, lineHeight: 1.55 },
      caption: { ...theme.typography.caption, fontSize: 13, lineHeight: 1.45 },
    },
    components: layer(theme.components, {
      MuiButtonBase: { root: { "&.Mui-focusVisible": focus,
        "@media (prefers-reduced-motion: reduce)": { transition: "none" } } },
      MuiButton: { root: { ...control, ...touch, fontWeight: 650, textTransform: "none", borderRadius: 8,
        minHeight: 40, boxShadow: "none", "&:hover": { boxShadow: "none" } },
        sizeSmall: { fontSize: 13, minHeight: 34, ...touch },
        outlined: { borderColor: alpha(primary.main, 0.5) } },
      MuiIconButton: { root: { "&.Mui-focusVisible": focus, [compact]: { padding: 9 } } },
      MuiStack: { root: { [compact]: {
        "& > .MuiGrid-container:not(.MuiGrid-item):has(> .MuiGrid-grid-xs-12)": {
          width: "100%", marginInlineStart: 0,
          "& > .MuiGrid-item": { paddingInlineStart: 0 },
        },
      } } },
      MuiCard: { root: { ...surface, border: "1px solid " + border, borderRadius: 10, minWidth: 0 } },
      MuiCardHeader: { root: { gap: 8, alignItems: "flex-start", padding: 18, flexWrap: "wrap",
        [compact]: { padding: 14 }, "& .MuiCardHeader-content": { minWidth: 0, overflowWrap: "anywhere" },
        "& .MuiCardHeader-action": { margin: 0, maxWidth: "100%" } } },
      MuiCardContent: { root: { [compact]: { padding: 14, "&:last-child": { paddingBottom: 16 } } } },
      MuiAccordion: { root: { ...surface, borderColor: border, borderRadius: 10 } },
      MuiAccordionSummary: { root: { minHeight: 46, fontWeight: 650, "&.Mui-expanded": { minHeight: 48 } } },
      MuiFormControl: { root: { maxWidth: "100%", minWidth: 0 } },
      MuiFormLabel: { root: { fontWeight: 550, color: text.secondary } },
      MuiFormHelperText: { root: { fontSize: 13, lineHeight: 1.45, overflowWrap: "anywhere" } },
      MuiOutlinedInput: { root: { ...surface, borderRadius: 8, "& .MuiOutlinedInput-notchedOutline": { borderColor: dark ? divider : "#aebccc" },
        "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: primary.main } } },
      MuiInputBase: { input: { fontSize: 14, [compact]: { fontSize: 16 } } },
      MuiSelect: { select: { fontSize: 14, [compact]: { fontSize: 16 } } },
      MuiTabs: { root: { minHeight: 44, borderBottom: "1px solid " + border },
        indicator: { height: 3, borderRadius: 3, backgroundColor: primary.main } },
      MuiTab: { root: { ...control, minHeight: 44, color: text.secondary, paddingInline: 14,
        fontWeight: 600, textTransform: "none", "&.Mui-selected": { color: primary.main, fontWeight: 700 } } },
      MuiTableContainer: { root: { maxWidth: "100%", overflowX: "auto", overscrollBehaviorInline: "contain" } },
      MuiTableCell: { root: { fontSize: 14, lineHeight: 1.45, borderColor: border, padding: "12px 14px",
        [compact]: { padding: "10px 12px" } },
        head: { fontSize: 13, fontWeight: 700, color: text.secondary, backgroundColor: dark ? background.default : "#f4f7fb" } },
      MuiTableRow: { hover: { "&.MuiTableRow-hover:hover": { backgroundColor: subtle } } },
      MuiTablePagination: { toolbar: { flexWrap: "wrap", gap: 4, paddingInline: 8, minHeight: 48 },
        actions: { marginInlineStart: 4 }, displayedRows: { fontSize: 13 }, selectLabel: { fontSize: 13 } },
      MuiPaginationItem: { root: { fontWeight: 600, borderRadius: 8, "&.Mui-selected": { backgroundColor: subtle, color: primary.main } } },
      MuiDataGrid: { root: { borderColor: border, borderRadius: 10, backgroundColor: background.paper,
        "& .MuiDataGrid-columnHeaders": { backgroundColor: subtle, borderColor: border },
        "& .MuiDataGrid-columnHeaderTitle": { fontWeight: 700, fontSize: 13 },
        "& .MuiDataGrid-cell": { fontSize: 14, borderColor: border },
        "& .MuiDataGrid-row:hover": { backgroundColor: subtle } } },
      MuiChip: { root: { fontSize: 13, fontWeight: 600, borderRadius: 8 },
        label: { paddingInline: 9 } },
      MuiAlert: { root: { borderRadius: 10, fontSize: 14, lineHeight: 1.5, alignItems: "flex-start" },
        message: { minWidth: 0, overflowWrap: "anywhere" } },
      MuiDialog: { paper: { ...surface, borderColor: border, overflowWrap: "anywhere",
        "&:not(.MuiDialog-paperFullScreen)": { borderRadius: 14, [compact]: { margin: 12, width: "calc(100% - 24px)",
          maxHeight: "calc(100dvh - 24px)" } } } },
      MuiDialogTitle: { root: { ...heading, fontSize: 20, padding: "18px 20px", borderTop: "3px solid #ef8136" } },
      MuiDialogContent: { root: { minHeight: 0, overscrollBehaviorY: "contain", [compact]: { paddingInline: 16 } } },
      MuiDialogActions: { root: { flexWrap: "wrap", gap: 8, padding: "12px 16px",
        paddingBottom: "max(12px, env(safe-area-inset-bottom))", borderTop: "1px solid " + border,
        "& > :not(style) ~ :not(style)": { marginLeft: 0 } } },
      MuiDrawer: { paper: { backgroundImage: "none", borderColor: border, maxWidth: "100vw" } },
      MuiMenu: { paper: menu },
      MuiMenuItem: { root: { fontSize: 14, fontWeight: 500, minHeight: 40, ...touch, whiteSpace: "normal",
        overflowWrap: "anywhere", "&.Mui-selected": { fontWeight: 650 } } },
      MuiAutocomplete: { paper: menu, option: { minHeight: 40, fontSize: 14, ...touch } },
      MuiToolbar: { root: { gap: 8, minWidth: 0 } },
      MuiSkeleton: { root: { backgroundColor: alpha(text.primary, 0.08), borderRadius: 6,
        "@media (prefers-reduced-motion: reduce)": { animation: "none", "&::after": { animation: "none" } } } },
    }),
  };
}
