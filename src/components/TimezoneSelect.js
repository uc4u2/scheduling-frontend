// src/components/TimezoneSelect.js
import React, { useMemo } from "react";
import { Autocomplete, TextField, Stack, Button } from "@mui/material";
import RoomIcon from "@mui/icons-material/Room";
import { TOP_TIMEZONES, ALL_TIMEZONES } from "../constants/timezones";
import { detectBrowserTimezone, formatTimezoneLabel, normalizeTimezoneValue } from "../utils/timezone";

const TimezoneSelect = ({
  inputId,
  label = "Timezone",
  value,
  onChange,
  helperText,
  showQuickAction = true,
  required,
  disabled,
  fullWidth = true,
  textFieldSx,
}) => {
  const detected = useMemo(detectBrowserTimezone, []);

  const options = useMemo(() => {
    const set = new Set(TOP_TIMEZONES);
    const list = [...set];
    if (detected && !set.has(detected)) list.unshift(detected);
    return list;
  }, [detected]);

  const handleSelect = (_, newValue) => {
    if (onChange) onChange(normalizeTimezoneValue(newValue || ""));
  };

  return (
    <Stack spacing={1} sx={fullWidth ? { width: "100%" } : undefined}>
      <Autocomplete
        id={inputId}
        fullWidth={fullWidth}
        sx={fullWidth ? { width: "100%" } : undefined}
        freeSolo
        options={options}
        value={normalizeTimezoneValue(value || "")}
        onChange={handleSelect}
        onInputChange={(_, newInput, reason) => {
          if (!onChange) return;
          if (reason === "input") onChange(normalizeTimezoneValue(newInput || ""));
          if (reason === "clear") onChange("");
        }}
        filterOptions={(opts, state) => {
          const input = normalizeTimezoneValue(state.inputValue || "").toLowerCase();
          if (!input) return opts;
          const matched = ALL_TIMEZONES.filter((tz) => tz.toLowerCase().includes(input));
          const merged = Array.from(new Set([...(matched.length ? matched : opts)]));
          return merged;
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            label={label}
            required={required}
            disabled={disabled}
            sx={textFieldSx}
            helperText={
              helperText !== undefined
                ? helperText
                : "Detected automatically when possible. You can still search any IANA timezone if needed."
            }
            fullWidth={fullWidth}
          />
        )}
        getOptionLabel={(option) => formatTimezoneLabel(option) || ""}
      />
      {showQuickAction ? (
        <Stack direction="row" spacing={1}>
          <Button
            size="small"
            startIcon={<RoomIcon fontSize="small" />}
            onClick={() => onChange && onChange(detected || "")}
            disabled={!detected || disabled}
          >
            Use my timezone
          </Button>
        </Stack>
      ) : null}
    </Stack>
  );
};

export default TimezoneSelect;
