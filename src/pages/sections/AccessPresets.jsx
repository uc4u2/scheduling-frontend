import React from "react";
import { FormControlLabel, Radio, RadioGroup, Stack, Typography } from "@mui/material";

export function accessPresets(choices) {
  return [
    {
      key: "daily", name: "Daily Operations", scopes: choices.daily,
      summary: "Handle routine bookings, customers, team schedules and day-to-day work.",
    },
    {
      key: "full", name: "Full Manager Access", scopes: choices.full,
      summary: (choices.owner ? "Recommended for business owners. " : "") +
        "Include all available standard tools. Private records, payments and other sensitive access stay optional.",
    },
    {
      key: "custom", name: "Custom Access", scopes: [],
      summary: "Choose individual permissions, including sensitive access, or connect for viewing only.",
    },
  ];
}

export default function AccessPresets({ choices, value, onChange, disabled }) {
  return (
    <RadioGroup aria-label="Choose access" value={value} onChange={event => onChange(event.target.value)}>
      {accessPresets(choices).map(option => (
        <FormControlLabel key={option.key} value={option.key} disabled={disabled}
          sx={{ mx: 0, py: 0.75, alignItems: "flex-start" }}
          control={<Radio size="small" />}
          label={<Stack>
            <Typography variant="body2" fontWeight={700}>{option.name}</Typography>
            <Typography variant="body2" color="text.secondary">{option.summary}</Typography>
          </Stack>} />
      ))}
    </RadioGroup>
  );
}
