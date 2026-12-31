import React from "react";
import { Button, Menu, MenuItem, Stack, TextField, Typography } from "@mui/material";

export default function BuilderSectionPicker({ choices, onAdd }) {
  const [menu, setMenu] = React.useState(null);
  const groups = new Map();
  for (const choice of choices) {
    if (!groups.has(choice.type)) groups.set(choice.type, []);
    groups.get(choice.type).push(choice);
  }
  const select = choice => {
    setMenu(null);
    onAdd(choice.type, choice.slot);
  };
  return <>
    {Array.from(groups, ([type, options]) => (
      <Button key={type} variant="outlined"
        aria-haspopup={options.length > 1 ? "menu" : undefined}
        aria-expanded={menu?.type === type || undefined}
        onClick={event => options.length === 1
          ? select(options[0])
          : setMenu({ anchor: event.currentTarget, type })}
        sx={{ justifyContent: "flex-start", minHeight: 72, textAlign: "left", borderRadius: 0.75 }}>
        <Stack alignItems="flex-start">
          <Typography variant="subtitle2">{options[0].label}</Typography>
          <Typography variant="caption" color="text.secondary">
            {options.length > 1 ? "Choose position" : options[0].slotLabel}
          </Typography>
          {type === "latestArticles" && <Typography variant="caption">Published blog posts</Typography>}
        </Stack>
      </Button>
    ))}
    <Menu open={Boolean(menu)} anchorEl={menu?.anchor} onClose={() => setMenu(null)}>
      {(groups.get(menu?.type) || []).map(choice =>
        <MenuItem key={choice.slot} onClick={() => select(choice)}>{choice.slotLabel}</MenuItem>
      )}
    </Menu>
  </>;
}


export function SectionColors({ value = {}, onChange }) {
  return <details>
    <summary>Section colors</summary>
    <Stack spacing={1} sx={{ pt: 1 }}>
      {Object.entries({ pageBackground: "Background", foregroundColor: "Text", accentColor: "Accent" })
        .map(([key, label]) => <TextField key={key} label={label} size="small" type="color"
          InputLabelProps={{ shrink: true }} value={value[key] || "#000000"}
          helperText={value[key] || "Inherited from page"}
          onChange={event => onChange({ ...value, [key]: event.target.value })} />)}
      <Button onClick={() => onChange({})}>Use page colors</Button>
    </Stack>
  </details>;
}
