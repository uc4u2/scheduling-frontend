import React, { useState } from "react";
import { Box, Checkbox, FormControlLabel, Stack, Typography } from "@mui/material";

export function eligibleGroups(groups, scopes) {
  return (groups || []).map(group => ({
    ...group, actions: group.actions.filter(action => action.scopes.every(scope => scopes.includes(scope))),
  })).filter(group => group.actions.length);
}

export default function AutomaticExecution({ groups, value, onChange, disabled }) {
  const [checked, setChecked] = useState(Boolean(value));
  const [selected, setSelected] = useState(() => value?.tools || groups.flatMap(group => group.actions.map(action => action.tool)));
  const update = (enabled, tools, acknowledged = false) => {
    setChecked(enabled);
    setSelected(tools);
    onChange(enabled ? { enabled: true, tools, acknowledged } : null);
  };
  if (!groups.length) return null;
  return (
    <Stack spacing={1} sx={{ border: 1, borderColor: "divider", borderRadius: 2, p: 1.5 }}>
      <Typography variant="subtitle2" fontWeight={700}>Review before applying</Typography>
      <Typography variant="body2">By default, you review these changes in Schedulaa.</Typography>
      <FormControlLabel control={<Checkbox checked={checked} disabled={disabled}
        onChange={event => update(event.target.checked, selected)} />}
        label={"Allow my AI assistant to apply authorized changes automatically without additional approval in my Schedulaa dashboard."} />
      {checked && <>
        <Typography variant="body2" fontWeight={600}>
          Changes may take effect immediately and affect your employees, customers and business operations. You can change this setting or disconnect your assistant at any time.
        </Typography>
        <Typography variant="body2">
          Only the actions below can run automatically, up to 12 requests per hour. Other changes keep their usual safeguards. Pending requests still require review.
        </Typography>
        {groups.map(group => {
          const active = group.actions.filter(action => selected.includes(action.tool));
          return active.length > 0 && <Box key={group.key}>
            <Typography variant="subtitle2" fontWeight={700}>{group.label}</Typography>
            {active.map(action => <Typography key={action.tool} variant="body2">{action.description}</Typography>)}
          </Box>;
        })}
        <Box component="details" sx={{ typography: "body2" }}>
          <summary>Customize automatic execution</summary>
          {groups.map(group => {
            const keys = group.actions.map(action => action.tool);
            const count = keys.filter(key => selected.includes(key)).length;
            return <Box key={group.key}>
              <FormControlLabel control={<Checkbox checked={count === keys.length} indeterminate={count > 0 && count < keys.length}
                disabled={disabled} onChange={event => update(true, event.target.checked
                  ? [...new Set([...selected, ...keys])] : selected.filter(name => !keys.includes(name)))} />}
                label={group.label} />
              {group.actions.length > 1 && group.actions.map(action => (
                <Box key={action.tool} sx={{ pl: 2 }}>
                  <FormControlLabel control={<Checkbox checked={selected.includes(action.tool)} disabled={disabled}
                    onChange={event => update(true, event.target.checked
                      ? [...selected, action.tool] : selected.filter(name => name !== action.tool))} />}
                    label={<Typography variant="body2">{action.description}</Typography>} />
                </Box>
              ))}
            </Box>;
          })}
        </Box>
        <FormControlLabel control={<Checkbox checked={Boolean(value?.acknowledged)} disabled={disabled || !selected.length}
          onChange={event => update(true, selected, event.target.checked)} />}
          label={"I understand and accept responsibility for actions performed through this connection."} />
      </>}
    </Stack>
  );
}
