import React from "react";
import { Box, Checkbox, FormControlLabel, FormGroup, Radio, RadioGroup, Stack, Typography } from "@mui/material";

export function eligibleGroups(groups, scopes) {
  return (groups || []).map(group => ({
    ...group, actions: group.actions.filter(action => action.scopes.every(scope => scopes.includes(scope))),
  })).filter(group => group.actions.length);
}

export default function AutomaticExecution({ groups, value, onChange, disabled, compact = false, editing = false }) {
  const checked = Boolean(value?.enabled);
  const selected = value?.tools || [];
  const update = (enabled, tools, acknowledged = false) => {
    onChange(enabled ? { enabled: true, tools, acknowledged } : null);
  };
  if (!compact && !groups.length) return null;
  const hasEmail = groups.some(group => group.key === "customer_email");
  return (
    <Stack spacing={compact ? 0.5 : 1} sx={{ border: 1, borderColor: "divider", borderRadius: 1, p: compact ? 1 : 1.5 }}>
      {compact ? (
        <>
          <Typography variant="subtitle2" fontWeight={700}>How should your assistant work?</Typography>
          <RadioGroup aria-label="How should your assistant work?" value={checked ? "automatic" : "review"}
            onChange={event => update(event.target.value === "automatic", [])}>
            <FormControlLabel value="review" disabled={disabled} control={<Radio size="small" />}
              label={<Typography variant="body2">Ask me before making changes</Typography>} />
            <FormControlLabel value="automatic" disabled={disabled || !groups.length} control={<Radio size="small" />}
              label={<Typography variant="body2">Automatically complete eligible tasks</Typography>} />
          </RadioGroup>
          {!groups.length && <Typography variant="caption" color="text.secondary">
            No automatic tasks are available with this access.
          </Typography>}
        </>
      ) : (
        <>
          <Typography variant="subtitle2" fontWeight={700}>
            {editing ? "Proposed setting" : "Review before applying"}
          </Typography>
          <Typography variant="body2">
            {editing ? (checked ? "Automatic execution for the selected tasks" : "Review before applying")
              : "By default, you review these changes in Schedulaa."}
          </Typography>
          <FormControlLabel control={<Checkbox checked={checked} disabled={disabled}
            onChange={event => update(event.target.checked, [])} />}
            label="Allow my AI assistant to apply authorized changes automatically without additional approval in my Schedulaa dashboard." />
        </>
      )}
      {checked && <>
        <Typography variant="body2" fontWeight={600}>
          Changes may take effect immediately and affect your employees, customers and business operations. You can change this setting or disconnect your assistant at any time.
        </Typography>
        <Typography variant="body2">
          Choose which actions this connection can perform on your direct instruction, up to 12 requests per hour.
          Unselected actions and pending requests still require review.
        </Typography>
        {hasEmail && <Typography variant="body2">
          Eligible individual customer emails require a separate choice. The system queues each email for delivery.
          Delivery is not guaranteed. Internal notes and routine operations have their own permissions.
        </Typography>}
        {groups.map(group => (
          <Box key={group.key}>
            <Typography variant="subtitle2" fontWeight={700}>{group.label}</Typography>
            <FormGroup>
              {group.actions.map(action => (
                <FormControlLabel key={action.tool} control={
                  <Checkbox checked={selected.includes(action.tool)} disabled={disabled}
                    onChange={event => update(true, event.target.checked
                      ? [...selected, action.tool] : selected.filter(name => name !== action.tool))} />
                } label={<Typography variant="body2">{action.description}</Typography>} />
              ))}
            </FormGroup>
          </Box>
        ))}
        {editing && <Typography variant="body2" color="text.secondary">
          Confirm your choices again before saving. This acknowledgment starts unchecked.
        </Typography>}
        <FormControlLabel control={<Checkbox checked={Boolean(value?.acknowledged)} disabled={disabled || !selected.length}
          onChange={event => update(true, selected, event.target.checked)} />}
          label={"I understand and accept responsibility for actions performed through this connection."} />
      </>}
    </Stack>
  );
}
