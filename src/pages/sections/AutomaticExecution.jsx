import React from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Box, Checkbox, FormControlLabel, FormGroup, Radio, RadioGroup, Stack, Typography } from "@mui/material";

export function eligibleGroups(groups, scopes) {
  return (groups || []).map(group => ({
    ...group, actions: group.actions.filter(action => action.scopes.every(scope => scopes.includes(scope))),
  })).filter(group => group.actions.length);
}

const websiteRisk = group => ["website_publish", "website_global"].includes(group.key);
const businessGroups = ["scheduling", "smart_shift", "availability", "booking_availability",
  "customer_email", "customer_notes", "swaps", "website_drafts", "customers", "products", "estimates",
  "services", "marketing_drafts"];

function websiteSelected(groups, selected) {
  return groups.some(group => websiteRisk(group) && group.actions.some(action => selected.includes(action.tool)));
}

export function automaticReady(value, groups) {
  return !value || (value.acknowledged && value.tools.length > 0 &&
    (value.website_acknowledged || !websiteSelected(groups, value.tools)));
}

export default function AutomaticExecution({ groups, value, onChange, disabled, compact = false, editing = false }) {
  const [preset, setPreset] = React.useState(false);
  const selected = value?.tools || [];
  const routine = groups.filter(group => businessGroups.includes(group.key));
  const hasWebsiteRisk = websiteSelected(groups, selected);
  const mode = !value ? "review" : preset ? "automatic" : "custom";
  const changeMode = next => {
    setPreset(next === "automatic");
    const tools = next === "automatic" ? routine.flatMap(group => group.actions.map(action => action.tool))
      : value ? selected : [];
    onChange(next === "review" ? null : { enabled: true, tools, acknowledged: false });
  };
  const toggle = (tool, checked) => {
    const tools = checked ? [...selected, tool] : selected.filter(name => name !== tool);
    onChange({ enabled: true, tools, acknowledged: false });
  };
  if (!compact && !groups.length) return null;
  return (
    <Stack spacing={compact ? 0.5 : 1} sx={{ border: 1, borderColor: "divider", borderRadius: 1, p: compact ? 1 : 1.5 }}>
      <Typography variant="subtitle2" fontWeight={700}>{editing ? "Proposed setting" : "How should your assistant work?"}</Typography>
      <RadioGroup aria-label="How should your assistant work?" value={mode}
        onChange={event => changeMode(event.target.value)}>
        <FormControlLabel value="review" disabled={disabled} control={<Radio size="small" />}
          label="Ask before making changes" />
        <FormControlLabel value="automatic" disabled={disabled || !routine.length} control={<Radio size="small" />}
          label="Automatically execute authorized actions" />
        <FormControlLabel value="custom" disabled={disabled || !groups.length} control={<Radio size="small" />}
          label="Customize automatic permissions" />
      </RadioGroup>
      {!groups.length && <Typography variant="caption" color="text.secondary">
        No automatic tasks are available with this access.
      </Typography>}
      {value && <>
        <Typography variant="body2">
          On your direct instruction, your assistant can make these changes immediately, up to 12 requests per hour.
          Other requests and pending changes still require review.
        </Typography>
        {preset && <Typography variant="body2" fontWeight={650}>Business preset</Typography>}
        {groups.some(group => group.key === "customer_email") && <Typography variant="body2">
          The system queues each email for delivery. Delivery is not guaranteed.
        </Typography>}
        {groups.filter(group => !preset || routine.includes(group) || websiteRisk(group)).map(group => (
          <Box key={group.key}>
            <Typography variant="subtitle2" fontWeight={700}>{group.label}</Typography>
            {websiteRisk(group) && <Typography variant="body2">
              {group.key === "website_publish"
                ? "Publishing can make all pending assistant drafts visible to visitors. Unpublishing takes a page offline."
                : "Site-wide changes can affect every page of your website."}
            </Typography>}
            {preset && !websiteRisk(group) ? group.actions.length === 1 ? (
              <Typography variant="body2">{group.actions[0].description}</Typography>
            ) : (
              <Box component="details" sx={{ typography: "body2" }}>
                <summary>Included actions ({group.actions.length})</summary>
                {group.actions.map(action => (
                  <Typography key={action.tool} variant="body2">{action.description}</Typography>
                ))}
              </Box>
            ) : <FormGroup>
              {group.actions.length > 1 && <FormControlLabel
                control={<Checkbox disabled={disabled}
                  checked={group.actions.every(action => selected.includes(action.tool))}
                  indeterminate={group.actions.some(action => selected.includes(action.tool)) &&
                    !group.actions.every(action => selected.includes(action.tool))}
                  onChange={event => {
                    const names = group.actions.map(action => action.tool);
                    const others = selected.filter(name => !names.includes(name));
                    onChange({ enabled: true, tools: event.target.checked ? [...others, ...names] : others,
                      acknowledged: false });
                  }} />}
                label={`Allow all in ${group.label}`} />}
              {group.actions.map(action => (
                <FormControlLabel key={action.tool} control={
                  <Checkbox checked={selected.includes(action.tool)} disabled={disabled}
                    onChange={event => toggle(action.tool, event.target.checked)} />
                } label={<Typography variant="body2">{action.description}</Typography>} />
              ))}
            </FormGroup>}
          </Box>
        ))}
        {hasWebsiteRisk && <FormControlLabel control={<Checkbox checked={Boolean(value.website_acknowledged)}
          disabled={disabled} onChange={event => onChange({ enabled: true, tools: selected, acknowledged: false,
            ...(event.target.checked && { website_acknowledged: true }) })} />}
          label="I understand that the selected website changes can affect the entire site or go live without another approval." />}
        <FormControlLabel control={<Checkbox checked={Boolean(value.acknowledged)}
          disabled={disabled || !selected.length || (hasWebsiteRisk && !value.website_acknowledged)}
          onChange={event => onChange({ ...value, acknowledged: event.target.checked })} />}
          label="I understand and accept responsibility for actions performed through this connection." />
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
