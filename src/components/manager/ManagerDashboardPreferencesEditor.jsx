import React, { useEffect, useMemo, useState } from "react";
import { useBookingSurface } from "../signature/BookingSurfaces";
import { useSignature } from "../signature/Signature";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  FormControlLabel,
  Grid,
  IconButton,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import ArrowDownwardOutlinedIcon from "@mui/icons-material/ArrowDownwardOutlined";
import ArrowUpwardOutlinedIcon from "@mui/icons-material/ArrowUpwardOutlined";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import RestartAltOutlinedIcon from "@mui/icons-material/RestartAltOutlined";
import ManagerDashboardActionIcon from "./ManagerDashboardActionIcon";
import {
  MANAGER_DASHBOARD_ACTION_BY_ID,
  MANAGER_DASHBOARD_PRESETS,
  MANAGER_DASHBOARD_SECTIONS,
  WORKFORCE_DASHBOARD_ACTION_IDS,
  availableManagerDashboardActions,
} from "./managerDashboardActions";

const orderedIntersection = (actionIds, availableIds, maxActions) => {
  const available = new Set(availableIds);
  return actionIds.filter((id, index) => available.has(id) && actionIds.indexOf(id) === index).slice(0, maxActions);
};

const EditorSection = ({ children, ...props }) => (
  <Paper
    variant="outlined"
    {...props}
    sx={(theme) => ({
      p: { xs: 1.5, sm: 2 },
      borderRadius: 1,
      borderColor: theme.palette.divider,
      backgroundColor: theme.palette.background.paper,
      boxShadow: `inset 3px 0 0 ${theme.palette.primary.light}`,
      ...(typeof props.sx === "object" ? props.sx : {}),
    })}
  >
    {children}
  </Paper>
);

export default function ManagerDashboardPreferencesEditor({
  preferences,
  loading = false,
  saving = false,
  error = "",
  onSave,
}) {
  const maxActions = Number(preferences?.max_actions || 10);
  const availableIds = useMemo(
    () => preferences?.available_action_ids || [],
    [preferences?.available_action_ids]
  );
  const availableActions = useMemo(
    () => availableManagerDashboardActions(availableIds),
    [availableIds]
  );
  const [actionIds, setActionIds] = useState([]);
  const [showWorkforceCards, setShowWorkforceCards] = useState(false);
  const [presetKey, setPresetKey] = useState("custom");
  const { active: signature } = useSignature();
  const surface = useBookingSurface();
  const [localError, setLocalError] = useState("");
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const matching = availableActions.filter(action =>
    [action.label, action.section, action.description].some(value => value.toLowerCase().includes(query))
  );

  useEffect(() => {
    setActionIds(orderedIntersection(preferences?.action_ids || [], availableIds, maxActions));
    setShowWorkforceCards(Boolean(preferences?.show_workforce_cards));
    setPresetKey(preferences?.preset_key || "custom");
    setLocalError("");
  }, [availableIds, maxActions, preferences?.action_ids, preferences?.preset_key, preferences?.show_workforce_cards, preferences?.version]);

  const selected = new Set(actionIds);
  const workforceAvailable = availableIds.some((id) => WORKFORCE_DASHBOARD_ACTION_IDS.has(id));

  const toggleAction = (actionId) => {
    setPresetKey("custom");
    setLocalError("");
    setActionIds((current) => {
      if (current.includes(actionId)) return current.filter((id) => id !== actionId);
      if (current.length >= maxActions) {
        setLocalError(`Choose no more than ${maxActions} quick actions.`);
        return current;
      }
      return [...current, actionId];
    });
  };

  const move = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= actionIds.length) return;
    setPresetKey("custom");
    setActionIds((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const applyPreset = (preset) => {
    const next = orderedIntersection(preset.actionIds, availableIds, maxActions);
    if (!next.length) {
      setLocalError("This preset has no actions available for your current permissions.");
      return;
    }
    setActionIds(next);
    setPresetKey(preset.id);
    setLocalError("");
  };

  const restoreDefault = () => {
    setActionIds(orderedIntersection(preferences?.default_action_ids || [], availableIds, maxActions));
    setShowWorkforceCards(workforceAvailable);
    setPresetKey("balanced");
    setLocalError("");
  };

  const submit = async () => {
    if (!actionIds.length) {
      setLocalError("Choose at least one quick action.");
      return;
    }
    try {
      await onSave?.({
        action_ids: actionIds,
        show_workforce_cards: showWorkforceCards,
        preset_key: presetKey,
      });
    } catch {
      // The shared hook exposes a scoped, manager-safe message.
    }
  };

  if (loading) {
    return <Typography color="text.secondary">Loading your dashboard layout…</Typography>;
  }

  return (
    <Stack spacing={1.5} sx={signature ? {
      ...surface,
      "& > .MuiPaper-root": { boxShadow: "none", borderRadius: 2, p: { xs: 1.5, sm: 2 } },
      "& .MuiPaper-root[aria-pressed=true]": { borderColor: "primary.main", bgcolor: "action.selected" },
      "& .MuiFormControlLabel-root:hover": { bgcolor: "action.hover" },
    } : undefined}>
      {(error || localError) && <Alert severity="warning">{localError || error}</Alert>}

      <EditorSection component="section" aria-labelledby="dashboard-presets-heading">
        <Typography id="dashboard-presets-heading" variant="subtitle1" fontWeight={800}>
          {signature ? "Workspace presets" : "Start with a workspace preset"}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          Presets only arrange shortcuts. They never change permissions.
        </Typography>
        <Box sx={{ mt: 1.5, containerType: "inline-size" }}>
          <Box sx={{
            display: "flex", flexWrap: "wrap", gap: 1.25,
            "& > button": { flex: "1 1 100%" },
            "@container (min-width: 380px)": { "& > button": { flexBasis: "calc((100% - 10px) / 2)" } },
            "@container (min-width: 570px)": { "& > button": { flexBasis: "calc((100% - 20px) / 3)" } },
            "@container (min-width: 900px)": { "& > button": { flexBasis: "calc((100% - 40px) / 5)" } },
          }}>
            {MANAGER_DASHBOARD_PRESETS.map((preset) => {
              if (preset.id === "appointments-beauty" && !availableIds.includes("booking-calendar")) return null;
              const supportedCount = orderedIntersection(preset.actionIds, availableIds, maxActions).length;
              if (!supportedCount) return null;
              const active = presetKey === preset.id;
              return (
                <Paper
                  key={preset.id}
                  component="button"
                  type="button"
                  variant="outlined"
                  onClick={() => applyPreset(preset)}
                  aria-pressed={active}
                  sx={(theme) => ({
                    minWidth: 0,
                    minHeight: 84,
                    ...(signature && { backgroundImage: "none", boxShadow: "none", borderRadius: 1,
                      "&:focus-visible": { outline: "3px solid #e77427", outlineOffset: 2 } }),
                    p: 1.25,
                    textAlign: "left",
                    cursor: "pointer",
                    borderRadius: 1,
                    borderColor: active ? theme.palette.primary.main : theme.palette.divider,
                    backgroundColor: active
                      ? theme.palette.action.selected
                      : theme.palette.background.paper,
                    color: theme.palette.text.primary,
                  })}
                >
                  <Typography fontWeight={800}>{preset.label}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.35 }}>
                    {preset.description}
                  </Typography>
                </Paper>
              );
            })}
          </Box>
        </Box>
      </EditorSection>

      <EditorSection component="section" aria-labelledby="dashboard-actions-heading">
        <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={1}>
          <Box>
            <Typography id="dashboard-actions-heading" variant="subtitle1" fontWeight={800}>Your quick actions</Typography>
            <Typography variant="body2" color="text.secondary">
              Choose and order up to {maxActions}. Only actions allowed for your account are available.
            </Typography>
          </Box>
          <Chip
            label={`${actionIds.length} of ${maxActions} selected`}
            size="small"
            sx={(theme) => ({
              alignSelf: { xs: "flex-start", sm: "center" },
              borderRadius: 1,
              color: theme.palette.info.dark,
              backgroundColor: theme.palette.info.light,
              border: `1px solid ${theme.palette.info.main}`,
              fontWeight: 700,
            })}
          />
        </Stack>

        <Grid container spacing={0.75} sx={{ mt: 0.75 }}>
          {actionIds.map((actionId, index) => {
            const action = MANAGER_DASHBOARD_ACTION_BY_ID[actionId];
            if (!action) return null;
            return (
              <Grid item xs={12} md={6} key={actionId}>
                <Paper variant="outlined" sx={{ p: 1, borderRadius: 1, height: "100%" }}>
                  <Stack direction="row" alignItems="center" spacing={{ xs: 0.25, sm: 1 }}>
                    <Box sx={{ color: "primary.main", display: "grid", placeItems: "center" }}>
                      <ManagerDashboardActionIcon icon={action.icon} fontSize="small" />
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography fontWeight={750} sx={{ fontSize: { xs: 14, sm: 16 }, overflowWrap: "anywhere" }}>{action.label}</Typography>
                      <Typography variant="caption" color="text.secondary">{action.section}</Typography>
                    </Box>
                    <IconButton size="small" aria-label={`Move ${action.label} up`} onClick={() => move(index, -1)} disabled={index === 0}>
                      <ArrowUpwardOutlinedIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" aria-label={`Move ${action.label} down`} onClick={() => move(index, 1)} disabled={index === actionIds.length - 1}>
                      <ArrowDownwardOutlinedIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" aria-label={`Remove ${action.label}`} onClick={() => toggleAction(actionId)}>
                      <CloseOutlinedIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                </Paper>
              </Grid>
            );
          })}
        </Grid>
      </EditorSection>

      <EditorSection component="section" aria-labelledby="dashboard-tools-heading">
        <Typography id="dashboard-tools-heading" variant="subtitle1" fontWeight={800}>Available tools</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, mb: 1 }}>
          Select tools to add them to your ordered quick actions above.
        </Typography>
        <TextField size="small" label="Search tools" type="search" fullWidth value={search}
          onChange={event => setSearch(event.target.value)} />
        {!matching.length && <Typography sx={{ mt: 1 }}>No matching tools</Typography>}
        {MANAGER_DASHBOARD_SECTIONS.map(section => {
          const tools = matching.filter(action => action.section === section);
          if (!tools.length) return null;
          return <Box key={section} sx={{ mt: 1.5 }}>
            <Typography component="h3" variant="subtitle2" fontWeight={800} sx={{ mb: 0.75 }}>{section}</Typography>
            <Grid container spacing={0.75}>
              {tools.map((action) => (
                <Grid item xs={12} sm={6} lg={4} key={action.id}>
                  <FormControlLabel
                    sx={{
                      width: "100%",
                      m: 0,
                      px: 1,
                      py: 0.5,
                      minHeight: 44,
                      border: "1px solid",
                      borderColor: signature && selected.has(action.id) ? "primary.main" : "divider",
                      bgcolor: signature && selected.has(action.id) ? "action.selected" : undefined,
                      borderRadius: 1,
                      alignItems: "center",
                    }}
                    control={<Checkbox checked={selected.has(action.id)} onChange={() => toggleAction(action.id)} />}
                    label={
                      <Stack direction="row" spacing={0.75} alignItems="center">
                        <Typography variant="body2" fontWeight={700}>{action.label}</Typography>
                        {action.addon && (
                          <Chip
                            label="Add-on"
                            size="small"
                            sx={(theme) => ({
                              height: 22,
                              borderRadius: 1,
                              color: theme.palette.warning.dark,
                              backgroundColor: theme.palette.warning.light,
                              border: `1px solid ${theme.palette.warning.main}`,
                              fontWeight: 700,
                            })}
                          />
                        )}
                      </Stack>
                    }
                  />
                </Grid>
              ))}
            </Grid>
          </Box>;
        })}
      </EditorSection>

      {workforceAvailable && (
        <EditorSection component="section" aria-labelledby="dashboard-workforce-heading">
          <FormControlLabel
            sx={{ m: 0, alignItems: "center" }}
            control={
              <Switch
                checked={showWorkforceCards}
                onChange={(event) => {
                  setShowWorkforceCards(event.target.checked);
                  setPresetKey("custom");
                }}
              />
            }
            label={
              <Box>
                <Typography id="dashboard-workforce-heading" fontWeight={750}>Show workforce shortcuts</Typography>
                <Typography variant="body2" color="text.secondary">
                  Shows Shift Management, Time Tracking, Leaves, and Swap Approvals when your permissions allow them.
                </Typography>
              </Box>
            }
          />
        </EditorSection>
      )}

      <Stack
        direction={{ xs: "column-reverse", sm: "row" }}
        justifyContent="space-between"
        gap={1}
        sx={signature ? { position: "sticky", bottom: 0, zIndex: 1, bgcolor: "background.paper",
          borderTop: "1px solid", borderColor: "divider", py: 1.5, pb: "max(12px, env(safe-area-inset-bottom))",
          "@media (max-height: 520px)": { position: "static" } } : { pt: 0.5 }}
      >
        <Button startIcon={<RestartAltOutlinedIcon />} onClick={restoreDefault} disabled={saving}>
          Restore recommended layout
        </Button>
        <Button variant="contained" onClick={submit} disabled={saving || !actionIds.length}>
          {saving ? "Saving…" : signature ? "Save dashboard" : "Save mobile dashboard"}
        </Button>
      </Stack>
    </Stack>
  );
}
