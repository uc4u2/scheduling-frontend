import React from "react";
import { FormControlLabel, MenuItem, Stack, Switch, TextField, Typography } from "@mui/material";

function destination(href) {
  if (!href?.trim()) return null;
  try {
    const url = new URL(href, "https://preview.invalid");
    return url.href;
  } catch {
    return null;
  }
}

export function WebsiteChromeControls({ header, onChange, onMenu, MenuEditor, allowChildren }) {
  const cta = header.primary_cta;
  const items = header.nav_items || [];
  const target = header.show_cta !== false && header.custom_navigation && destination(cta?.href);
  const duplicate = target && items.some(item =>
    destination(item.href) === target || item.children?.some(child => destination(child.href) === target)
  );
  const editCta = patch => onChange({ primary_cta: { ...cta, ...patch } });
  return <Stack spacing={2}>
    <TextField select size="small" label="Logo alignment" helperText="Aligns the logo within the brand area. The menu and button stay in place." value={header.logo_alignment || "left"}
      onChange={event => onChange({ logo_alignment: event.target.value, align_logo: true })}>
      {["left", "center", "right"].map(value => <MenuItem key={value} value={value}>{value}</MenuItem>)}
    </TextField>
    <FormControlLabel label="Customize the header button" control={<Switch checked={Boolean(cta)}
      onChange={(_, enabled) => onChange({ primary_cta: enabled ? { label: "Contact us", href: "/contact", style: "solid" } : null })} />} />
    {cta && <Stack spacing={1}>
      <TextField size="small" label="Header button label" value={cta.label} inputProps={{ maxLength: 32 }}
        onChange={event => editCta({ label: event.target.value })} />
      <TextField size="small" label="Header button link" value={cta.href}
        onChange={event => editCta({ href: event.target.value })} />
      {duplicate && <Typography role="status" variant="body2" color="text.secondary">
        A navigation link already opens this destination. You can keep both links or choose a different destination.
      </Typography>}
      <TextField select size="small" label="Header button style" value={cta.style || "solid"}
        onChange={event => editCta({ style: event.target.value })}>
        <MenuItem value="solid">Solid</MenuItem>
        <MenuItem value="outline">Outline</MenuItem>
      </TextField>
    </Stack>}
    <FormControlLabel label="Choose my own navigation links" control={<Switch checked={header.custom_navigation === true}
      onChange={(_, enabled) => {
        onMenu({ menu_source: enabled ? "manual" : "pages" });
        onChange({ custom_navigation: enabled, nav_items: enabled ? items.slice(0, 6) : items });
      }} />} />
    {header.custom_navigation && <>
      <Typography variant="body2">Use a page path or a full HTTPS link. Save to preview your changes.</Typography>
      <MenuEditor title="Header links" items={items} max={6} onChange={nav_items => onChange({ nav_items })} />
      {allowChildren && items.map((item, index) => <MenuEditor key={index}
        title={`Dropdown for ${item.label || index + 1}`} items={item.children || []} max={6}
        onChange={children => onChange({ nav_items: items.map((row, i) => i === index ? { ...row, children } : row) })} />)}
    </>}
  </Stack>;
}
