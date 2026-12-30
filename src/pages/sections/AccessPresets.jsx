import React from "react";
import { FormControlLabel, Radio, RadioGroup, Typography } from "@mui/material";

export function accessPresets(choices) {
  return [
    {
      key: "full", name: "Manage my entire business", scopes: choices.full,
      summary: "All available standard tools. Sensitive permissions are optional.",
    },
    {
      key: "daily", name: "Help with daily operations", scopes: choices.daily,
      summary: "Routine bookings, customers and team schedules.",
    },
    {
      key: "read_only", name: "View and report only", scopes: choices.read_only || [],
      summary: "Read available records and reports without making changes.",
    },
    {
      key: "custom", name: "Customize permissions (Advanced)", scopes: [],
      summary: "Start from your selections and adjust access by business area.",
    },
  ];
}

export default function AccessPresets({ choices, value, onChange, disabled }) {
  return (
    <RadioGroup aria-label="What should your assistant manage?" value={value} onChange={event => onChange(event.target.value)}>
      {accessPresets(choices).map(option => (
        <FormControlLabel key={option.key} value={option.key}
          disabled={disabled || (option.key !== "custom" && !option.scopes?.length)}
          sx={{ mx: 0, alignItems: "center" }}
          control={<Radio size="small" />}
          label={<Typography variant="body2" fontWeight={value === option.key ? 700 : 400}>{option.name}</Typography>} />
      ))}
    </RadioGroup>
  );
}
