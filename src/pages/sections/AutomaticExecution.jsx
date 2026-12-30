import React from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Box, Checkbox, FormControlLabel, FormGroup, Radio, RadioGroup, Stack, Typography } from "@mui/material";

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


const modes = { ask: "Ask every time", always: "Always allow", disabled: "Disabled" };

export function ActionConfirmation({ option, assistant, busy, approve, onCancel, onConfirm }) {
  const [acknowledged, setAcknowledged] = React.useState(false);
  return (
    <Dialog open fullWidth maxWidth="sm" onClose={() => !busy && onCancel()}>
      <DialogTitle>Always allow {option.label}</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Typography>{option.description}</Typography>
          <Typography>
            {approve && "This also approves the current request. "}On your direct instruction, {assistant}
            {" "}can perform this action in the future without another approval. You can revoke this permission in AI Assistant settings.
          </Typography>
          <FormControlLabel control={<Checkbox disabled={busy} checked={acknowledged}
            onChange={event => setAcknowledged(event.target.checked)} />}
            label="I understand that future changes can take effect immediately and accept responsibility for this action." />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={onCancel}>Cancel</Button>
        <Button variant="contained" disabled={busy || !acknowledged} onClick={onConfirm}>
          {approve ? "Approve and always allow" : "Always allow"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function ActionPermissions({ connection, busy, onSave }) {
  const [choice, setChoice] = React.useState(null);
  const { actions, history = [] } = connection.automatic;
  const assistant = connection.reported_client_name || "this assistant";
  const close = () => setChoice(null);
  const save = payload => {
    close();
    onSave(payload);
  };
  const change = (action, mode) => {
    if (mode === "disabled") save({ action: action.tool, mode });
    else setChoice({ action, mode });
  };
  return (
    <Box component="details" sx={{ typography: "body2", overflowWrap: "anywhere" }}>
      <summary>Action permissions</summary>
      <Stack spacing={2} sx={{ mt: 1 }}>
        <Typography variant="body2">
          Ask every time requires review. Always allow applies to eligible requests on your direct instruction.
          Disabled blocks this action.
        </Typography>
        {actions.map(action => (
          <Box key={action.tool}>
            <Typography variant="caption">{action.category}</Typography>
            <Typography fontWeight={650}>{action.label}</Typography>
            <Typography variant="body2">{action.description}</Typography>
            <RadioGroup row aria-label={action.label} value={action.mode}
              onChange={event => change(action, event.target.value)}>
              {Object.entries(modes).map(([mode, label]) => (
                <FormControlLabel key={mode} value={mode} label={label}
                  disabled={busy || (mode === "always" && !action.can_enable)} control={<Radio size="small" />} />
              ))}
            </RadioGroup>
            {action.mode === "always" && <Button disabled={busy} onClick={() => change(action, "ask")}>
              Revoke permission
            </Button>}
          </Box>
        ))}
        {actions.some(action => action.mode !== "ask") && <Button disabled={busy}
          onClick={() => setChoice({ reset: true })}>Reset all action permissions</Button>}
        <Box component="details">
          <summary>Authorization history</summary>
          {history.length === 0 && <Typography variant="body2">No changes recorded.</Typography>}
          {history.map((entry, index) => (
            <Typography variant="body2" key={index}>
              {entry.label} · {modes[entry.mode]} · {entry.manager_name} · {new Date(entry.changed_at).toLocaleString()}
            </Typography>
          ))}
        </Box>
      </Stack>
      {choice?.mode === "always" && <ActionConfirmation option={choice.action} assistant={assistant}
        busy={busy} onCancel={close} onConfirm={() => save({ action: choice.action.tool, mode: "always", acknowledged: true })} />}
      {(choice?.reset || choice?.mode === "ask") && <Dialog open onClose={close}>
        <DialogTitle>{choice.reset ? "Reset all action permissions?" : choice.action.label}</DialogTitle>
        <DialogContent>
          {choice.reset ? "All actions for this connection will require review, including disabled actions."
            : "Future requests for this action will require review."}
        </DialogContent>
        <DialogActions>
          <Button onClick={close}>Cancel</Button>
          <Button onClick={() => save(choice.reset ? { reset: true } : { action: choice.action.tool, mode: "ask" })}>
            {choice.reset ? "Reset all" : "Ask every time"}
          </Button>
        </DialogActions>
      </Dialog>}
    </Box>
  );
}
