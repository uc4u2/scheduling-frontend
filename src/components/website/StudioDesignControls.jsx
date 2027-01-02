import React from "react";
import { FormControlLabel, MenuItem, Stack, Switch, TextField } from "@mui/material";


export const studioStyleFields = {
  fontPair: ["Font pairing", { editorial: "Editorial serif", classic: "Classic serif", modern: "Modern sans serif" }],
  contentWidth: ["Content width", { narrow: "Narrow", standard: "Standard", wide: "Wide" }],
  heroAlignment: ["Hero text alignment", { left: "Left", center: "Center", right: "Right" }],
  heroPosition: ["Hero image focus", { top: "Top", center: "Center", bottom: "Bottom", left: "Left", right: "Right" }],
};
const surfaces = {
  solid: "Solid", glass: "Frosted glass", transparent: "Transparent",
  "transparent-solid": "Transparent to solid on scroll",
  "transparent-glass": "Transparent to glass on scroll",
};
const headerKeys = ["appearance", "logo_width", "logo_height", "show_brand_text", "show_logo", "show_cta", "scroll_threshold"];
const styleKeys = [
  ...Object.keys(studioStyleFields), "headingLineHeight", "heroOverlay", "typographyScale", "buttonRadius",
  "buttonTreatment", "sectionSpacing", "brandPrimaryColor", "accentColor", "pageBackground", "surfaceColor",
  "foregroundColor", "mutedForegroundColor", "cardColor", "borderColor", "buttonForegroundColor",
];

export function studioDesignChanges(saved, header, theme, themeOnly, footer, nav) {
  const changes = {};
  if (!themeOnly && header.logo_asset?.url && header.logo_asset.url !== saved.header?.logo_asset?.url && header.logo_asset.id) {
    changes.logo = { media_kind: "website", media_id: header.logo_asset.id };
  }
  for (const [group, keys, current] of [
    ["header", headerKeys, header], ["theme_overrides", styleKeys, theme],
  ]) {
    if (themeOnly && group === "header") continue;
    const fields = {};
    for (const key of keys) {
      const value = current?.[key];
      if (value !== undefined && value !== "" && value !== null && value !== saved[group]?.[key]) {
        fields[key] = value;
      }
    }
    if (Object.keys(fields).length) changes[group] = fields;
  }
  if (themeOnly) return changes;
  const before = saved.header || {};
  const changed = (left, right) => JSON.stringify(left) !== JSON.stringify(right);
  for (const key of ["text", "tagline", "primary_cta", "logo_alignment"]) {
    if (key === "logo_alignment" && !header.align_logo) continue;
    if (changed(before[key], header[key]) && header[key] !== undefined) {
      changes.header = { ...changes.header, [key]: header[key] };
    }
  }
  if (before.logo_asset && !header.logo_asset) changes.logo = null;
  if (before.custom_navigation !== header.custom_navigation ||
      (header.custom_navigation && changed(before.nav_items, header.nav_items))) {
    changes.navigation = header.custom_navigation
      ? { source: "manual", items: header.nav_items }
      : { source: nav?.menu_source || "pages" };
  }
  if (footer && saved.footer) {
    const fields = ["text", "social_placement", "social_links", "columns", "legal_links",
      "show_navigation", "show_phone", "show_address", "show_public_email", "show_contact_card",
      "contact_cta_label", "contact_cta_href"];
    for (const key of fields) {
      if (changed(saved.footer[key], footer[key])) {
        changes.footer = { ...changes.footer, [key]: footer[key] ?? "" };
      }
    }
  }
  return changes;
}

function Choice({ label, options, value, onChange }) {
  return <TextField size="small" select fullWidth label={label} value={value || ""}
    onChange={event => onChange(event.target.value)} SelectProps={{ displayEmpty: true }} InputLabelProps={{ shrink: true }}>
    <MenuItem disabled value="">Theme default</MenuItem>
    {Object.entries(options).map(([key, text]) => <MenuItem key={key} value={key}>{text}</MenuItem>)}
  </TextField>;
}

export function StudioHeaderControls({ value, onChange }) {
  return <Stack spacing={1.5}>
    <Choice label="Header appearance" options={surfaces} value={value.appearance}
      onChange={appearance => onChange({ appearance })} />
    {value.appearance?.startsWith("transparent-") && <TextField size="small" label="Change header after scrolling (px)"
      type="number" value={value.scroll_threshold ?? 64} inputProps={{ min: 0, max: 240 }}
      onChange={event => onChange({ scroll_threshold: Number(event.target.value) })} />}
    <Stack direction="row" flexWrap="wrap">
      <FormControlLabel label="Show logo" control={<Switch checked={value.show_logo !== false}
        onChange={(_, show_logo) => onChange({ show_logo })} />} />
      <FormControlLabel label="Show header button" control={<Switch checked={value.show_cta !== false}
        onChange={(_, show_cta) => onChange({ show_cta })} />} />
    </Stack>
  </Stack>;
}

export function StudioStyleControls({ value, onChange }) {
  return <Stack spacing={1.5}>
    {Object.entries(studioStyleFields).map(([key, [label, options]]) =>
      <Choice key={key} label={label} options={options} value={value[key]} onChange={v => onChange(key, v)} />)}
    <TextField size="small" label="Heading line height" type="number" value={value.headingLineHeight ?? ""}
      placeholder="Theme default" InputLabelProps={{ shrink: true }} inputProps={{ min: 1, max: 1.35, step: 0.05 }}
      onChange={event => onChange("headingLineHeight", Number(event.target.value))} />
    <TextField size="small" label="Hero shade (%)" type="number" value={value.heroOverlay ?? ""}
      placeholder="Theme default" InputLabelProps={{ shrink: true }} inputProps={{ min: 0, max: 70, step: 5 }}
      onChange={event => onChange("heroOverlay", Number(event.target.value))} />
  </Stack>;
}
