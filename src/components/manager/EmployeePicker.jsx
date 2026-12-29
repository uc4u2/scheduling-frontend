import React, { useState } from "react";
import { Box, Button, Checkbox, FormControlLabel, Popover, Stack, TextField, Typography } from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import SearchIcon from "@mui/icons-material/Search";

// Search narrows the visible roster. Only explicit selection actions change the IDs.
export default function EmployeePicker({ employees, selected, onSelect, search, onSearch, disabled, emptyLabel, triggerRef }) {
  const [anchor, setAnchor] = useState(null);
  const term = search.trim().toLowerCase();
  const matches = employees.filter(employee => employee.name.toLowerCase().includes(term));
  const ids = new Set(selected.map(String));
  const selectedName = selected.length === 1 && employees.find(employee => ids.has(String(employee.id)))?.name;
  const summary = selectedName || (selected.length ? `${selected.length} selected` : emptyLabel);
  const additions = matches.filter(employee => !ids.has(String(employee.id)));
  const close = () => setAnchor(null);
  const toggle = employee => {
    const next = ids.has(String(employee.id))
      ? selected.filter(id => String(id) !== String(employee.id))
      : [...selected, employee.id];
    onSelect(next);
  };

  return (
    <>
      <Button ref={triggerRef} variant="outlined" disabled={disabled} onClick={event => setAnchor(event.currentTarget)}
        aria-haspopup="dialog" aria-expanded={Boolean(anchor)} endIcon={<ExpandMoreIcon />}
        sx={{ flex: "1 1 250px", minWidth: 0, minHeight: 48, justifyContent: "space-between", textAlign: "left" }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" fontWeight={700}>Select Employees</Typography>
          <Typography variant="body2" noWrap title={summary}>{summary}</Typography>
        </Box>
      </Button>
      <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        PaperProps={{ role: "dialog", "aria-label": "Select Employees", sx: { width: 380, maxWidth: "calc(100vw - 32px)", p: 1.5 } }}>
        <Stack spacing={1}>
          <TextField autoFocus size="small" label="Search employees" value={search}
            onChange={event => onSearch(event.target.value)}
            InputProps={{ startAdornment: <SearchIcon fontSize="small" /> }} />
          <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.5}>
            <Button size="small" disabled={!additions.length} onClick={() => onSelect([...selected, ...additions.map(e => e.id)])}>
              Select All Filtered
            </Button>
            <Button size="small" disabled={!selected.length} onClick={() => onSelect([])}>Clear Selection</Button>
            {term && <Button size="small" onClick={() => onSearch("")}>Clear search</Button>}
          </Stack>
          <Typography variant="body2" color="text.secondary" aria-live="polite">
            {selected.length} selected · {matches.length} matching
          </Typography>
          <Box sx={{ overflowY: "auto", maxHeight: "min(42dvh, 360px)" }}>
            {matches.length === 0 && <Typography>No matching employees.</Typography>}
            {matches.map(employee => (
              <FormControlLabel key={employee.id} sx={{ mx: 0, width: "100%", minHeight: 44, overflowWrap: "anywhere" }}
                control={<Checkbox checked={ids.has(String(employee.id))} onChange={() => toggle(employee)} />}
                label={<Box>{employee.name}
                  {employee.display_role && <Typography variant="caption" display="block" color="text.secondary">{employee.display_role}</Typography>}
                </Box>} />
            ))}
          </Box>
          <Button variant="contained" onClick={close}>Done</Button>
        </Stack>
      </Popover>
    </>
  );
}
