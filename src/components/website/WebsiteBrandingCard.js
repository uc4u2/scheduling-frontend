// src/components/website/WebsiteBrandingCard.js
import { StudioHeaderControls } from "./StudioDesignControls";
import { WebsiteChromeControls } from "./WebsiteChromeControls";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  Chip,
  FormControl,
  FormControlLabel,
  Grid,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Portal,
  Select,
  Stack,
  Slider,
  Switch,
  TextField,
  Tooltip,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import UploadIcon from "@mui/icons-material/Upload";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { website } from "../../utils/api";
import {
  SOCIAL_ICON_OPTIONS,
  SOCIAL_PLACEMENT_OPTIONS,
  defaultFooterConfig,
  defaultHeaderConfig,
  normalizeFooterConfig,
  normalizeHeaderConfig,
} from "../../utils/headerFooter";
import {
  cloneFooterColumns,
  cloneLegalLinks,
  DEFAULT_COPYRIGHT_TEXT,
  formatCopyrightText,
} from "../../utils/footerDefaults";
import { colorToPickerValue } from "../../utils/color";

const THEME_PRESETS = [
  {
    key: "classic",
    label: "Classic",
    overrides: {
      brandColor: "#6366F1",
      surface: "light",
      header: { background: "#0f172a", text: "#ffffff" },
      footer: { background: "#0b1120", text: "#e2e8f0" },
      radius: 20,
      shadow: "md",
    },
  },
  {
    key: "noir",
    label: "Noir",
    overrides: {
      brandColor: "#F472B6",
      surface: "dark",
      header: { background: "#050505", text: "#fefefe" },
      footer: { background: "#111111", text: "#e5e7eb" },
      radius: 12,
      shadow: "lg",
    },
  },
  {
    key: "sunset",
    label: "Sunset",
    overrides: {
      brandColor: "#F97316",
      surface: "light",
      header: { background: "linear-gradient(120deg,#F97316,#FDE68A)", text: "#111827" },
      footer: { background: "#1f2937", text: "#fef3c7" },
      radius: 28,
      shadow: "md",
    },
  },
  {
    key: "minimal",
    label: "Minimal",
    overrides: {
      brandColor: "#0ea5e9",
      surface: "light",
      header: { background: "#ffffff", text: "#111827" },
      footer: { background: "#f1f5f9", text: "#0f172a" },
      radius: 8,
      shadow: "sm",
    },
  },
];

const COLOR_PRESETS = [
  { label: "Brand", value: "var(--brand-color)" },
  { label: "Surface", value: "var(--page-secondary-bg, #0f172a)" },
  { label: "White", value: "#ffffff" },
  { label: "Black", value: "#000000" },
];

const ALIGN_OPTIONS = [
  { value: "far-left", label: "Far left" },
  { value: "left", label: "Left" },
  { value: "center", label: "Center" },
  { value: "right", label: "Right" },
  { value: "far-right", label: "Far right" },
];

const SOCIAL_POSITION_OPTIONS = [
  { value: "above", label: "Above menu" },
  { value: "inline", label: "Inline with menu" },
  { value: "after", label: "After menu tabs" },
  { value: "below", label: "Below menu" },
];

const LOGO_WIDTH_MIN = 48;
const LOGO_WIDTH_MAX = 320;
const LOGO_HEIGHT_MIN = 20;
const LOGO_HEIGHT_MAX = 200;
const HEADER_PADDING_MIN = 8;
const HEADER_PADDING_MAX = 160;

const LAYOUT_PRESETS = [
  { value: "simple", label: "Logo + nav inline" },
  { value: "center", label: "Centered stack" },
  { value: "split", label: "Logo left, nav right" },
];

const HEADER_MODE_PRESETS = [
  {
    key: "classic-solid",
    label: "Classic Solid",
    description: "Traditional solid header with no hero overlap.",
    values: {
      sticky: false,
      overlay_hero: false,
      transparent_on_top: false,
      scrolled_shadow: false,
      scroll_threshold: 64,
      scroll_cta_enabled: false,
    },
  },
  {
    key: "transparent-hero",
    label: "Transparent Hero",
    description: "Header overlays the hero and becomes solid on scroll.",
    values: {
      sticky: true,
      overlay_hero: true,
      transparent_on_top: true,
      scrolled_shadow: true,
      scroll_threshold: 56,
      scroll_cta_enabled: false,
    },
  },
  {
    key: "compact-cta",
    label: "Compact CTA",
    description: "Hero overlay that collapses to a compact CTA header on scroll.",
    values: {
      sticky: true,
      overlay_hero: true,
      transparent_on_top: true,
      scrolled_shadow: true,
      scroll_threshold: 48,
      scroll_cta_enabled: true,
      scroll_cta_after: 96,
    },
  },
  {
    key: "minimal-solid",
    label: "Minimal Solid",
    description: "Always-solid sticky header with restrained scrolled shadow.",
    values: {
      sticky: true,
      overlay_hero: false,
      transparent_on_top: false,
      scrolled_shadow: true,
      scroll_threshold: 40,
      scroll_cta_enabled: false,
    },
  },
];

const FOOTER_STYLE_PRESETS = [
  {
    key: "soft-medspa",
    label: "Soft Medspa",
    description: "Airy blush footer with soft typography.",
    values: {
      bg: "#fff4f7",
      text_color: "#4a2331",
      link_color: "#c85d7c",
    },
  },
  {
    key: "minimal-light",
    label: "Minimal Light",
    description: "Clean light footer for modern brands.",
    values: {
      bg: "#f8fafc",
      text_color: "#1f2937",
      link_color: "#475569",
    },
  },
  {
    key: "editorial-dark",
    label: "Editorial Dark",
    description: "High-contrast footer for premium/editorial sites.",
    values: {
      bg: "#17141b",
      text_color: "#f7eff4",
      link_color: "#d88ba5",
    },
  },
  {
    key: "corporate-dense",
    label: "Corporate Dense",
    description: "Structured dark footer with restrained contrast.",
    values: {
      bg: "#1f2b37",
      text_color: "#f8fafc",
      link_color: "#93c5fd",
    },
  },
];

const HeaderModePreview = ({ preset }) => {
  const values = preset?.values || {};
  const topTone = values.overlay_hero
    ? values.transparent_on_top
      ? "rgba(255,255,255,0.18)"
      : "#f5f5f5"
    : "#f5f5f5";
  const bottomTone = values.scrolled_shadow ? "rgba(15,23,42,0.08)" : "rgba(148,163,184,0.08)";
  const showCompact = Boolean(values.scroll_cta_enabled);
  return (
    <Box
      sx={{
        borderRadius: 2,
        border: "1px solid",
        borderColor: "divider",
        overflow: "hidden",
        background: "linear-gradient(180deg, #eef2f7 0%, #ffffff 100%)",
      }}
    >
      <Box
        sx={{
          height: 22,
          px: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: showCompact ? "space-between" : "center",
          background: topTone,
          backdropFilter: values.transparent_on_top ? "blur(8px)" : "none",
          borderBottom: "1px solid rgba(255,255,255,0.24)",
        }}
      >
        <Box sx={{ width: 16, height: 10, borderRadius: 0.75, bgcolor: "rgba(0,0,0,0.45)" }} />
        {showCompact ? (
          <Box sx={{ width: 34, height: 10, borderRadius: 1, bgcolor: "rgba(0,0,0,0.22)" }} />
        ) : (
          <Stack direction="row" spacing={0.5}>
            {[1, 2, 3].map((idx) => (
              <Box key={idx} sx={{ width: 16, height: 5, borderRadius: 1, bgcolor: "rgba(0,0,0,0.14)" }} />
            ))}
          </Stack>
        )}
      </Box>
      <Box sx={{ height: 26, px: 1, display: "flex", alignItems: "center", justifyContent: "center", background: bottomTone }}>
        <Box sx={{ width: "100%", height: 12, borderRadius: 1.5, bgcolor: "rgba(255,255,255,0.72)" }} />
      </Box>
    </Box>
  );
};

const FooterStylePreview = ({ preset }) => {
  const values = preset?.values || {};
  return (
    <Box
      sx={{
        borderRadius: 2,
        border: "1px solid",
        borderColor: "divider",
        overflow: "hidden",
        background: "#fff",
      }}
    >
      <Box
        sx={{
          minHeight: 44,
          px: 1.25,
          py: 1,
          background: values.bg || "#0f172a",
          color: values.text_color || "#fff",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1,
        }}
      >
        <Box sx={{ width: 36, height: 7, borderRadius: 999, bgcolor: "currentColor", opacity: 0.9 }} />
        <Stack direction="row" spacing={0.5}>
          {[0, 1, 2].map((idx) => (
            <Box
              key={idx}
              sx={{
                width: 18,
                height: 5,
                borderRadius: 999,
                bgcolor: values.link_color || "currentColor",
                opacity: 0.85,
              }}
            />
          ))}
        </Stack>
      </Box>
    </Box>
  );
};

const clampValue = (val, min, max) => {
  const num = Number(val);
  if (!Number.isFinite(num)) return min;
  return Math.min(max, Math.max(min, num));
};

const clamp01 = (val) => {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.min(1, Math.max(0, num));
};

const normalizeHexColor = (hex) => {
  if (typeof hex !== "string") return "";
  const raw = hex.trim();
  if (!raw) return "";
  if (!raw.startsWith("#")) return raw;
  let body = raw.slice(1);
  if (body.length === 3 || body.length === 4) {
    body = body
      .slice(0, 3)
      .split("")
      .map((c) => c + c)
      .join("");
  } else if (body.length === 8) {
    body = body.slice(0, 6);
  }
  if (body.length < 6) body = body.padEnd(6, "0");
  return `#${body.toLowerCase()}`;
};

const parseCssColor = (css, fallback = { hex: "#ffffff", opacity: 1 }) => {
  if (!css || typeof css !== "string") return fallback;
  const str = css.trim();
  if (!str) return fallback;
  if (str.toLowerCase() === "transparent") {
    return { hex: "#ffffff", opacity: 0 };
  }
  const rgba = /^rgba?\((\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\)$/i.exec(str);
  if (rgba) {
    const r = Number(rgba[1]).toString(16).padStart(2, "0");
    const g = Number(rgba[2]).toString(16).padStart(2, "0");
    const b = Number(rgba[3]).toString(16).padStart(2, "0");
    return {
      hex: `#${r}${g}${b}`,
      opacity: clamp01(rgba[4] != null ? parseFloat(rgba[4]) : 1),
    };
  }
  if (str.startsWith("#")) {
    const normalized = normalizeHexColor(str);
    const raw = str.slice(1);
    let opacity = 1;
    if (raw.length === 4) opacity = parseInt(raw[3] + raw[3], 16) / 255;
    if (raw.length === 8) opacity = parseInt(raw.slice(6, 8), 16) / 255;
    return { hex: normalized || fallback.hex, opacity: clamp01(opacity) };
  }
  return { hex: colorToPickerValue(str), opacity: 1 };
};

const hexToRgba = (hex, opacity = 1) => {
  const normalized = normalizeHexColor(hex);
  if (!normalized.startsWith("#")) return normalized;
  const raw = normalized.slice(1);
  const r = parseInt(raw.slice(0, 2), 16);
  const g = parseInt(raw.slice(2, 4), 16);
  const b = parseInt(raw.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${clamp01(opacity)})`;
};

const MAX_NAV_ITEMS = 10;
const MAX_LEGAL_LINKS = 6;
const isValidHref = (href = "") => {
  const trimmed = href.trim();
  if (!trimmed) return false;
  if (/[\u0000-\u001f\u007f\\<>"\x60]/.test(href) || trimmed.startsWith("//")) return false;
  if (/^https:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      const authority = trimmed.split(/[/?#]/)[2];
      return Boolean(authority && !/[@\s%]/.test(authority) && !url.username && !url.password &&
        url.hostname.includes(".") && !/^(?:\d+\.){3}\d+$/.test(url.hostname) &&
        !/(?:^|\.)(?:localhost|local|internal|lan|home|corp)\.?$/i.test(url.hostname));
    } catch {
      return false;
    }
  }
  if (/^mailto:[^@\s/?#]+@[^@\s/?#]+(?:\?.*)?$/i.test(trimmed)) return !/%0[ad]/i.test(trimmed);
  if (/^tel:\+?[\d(). -]+(?:;ext=\d+)?$/i.test(trimmed)) return /\d/.test(trimmed);
  if (trimmed.startsWith("/") || trimmed.startsWith("#")) return true;
  if (trimmed.startsWith("?page=")) return true;
  return false;
};

const ErrorHelper = ({ message }) =>
  message ? (
    <Alert severity="error" sx={{ mt: 1 }}>
      {message}
    </Alert>
  ) : null;

function LogoPicker({ label, asset, onUpload, onClear, uploading, disabled }) {
  return (
    <Stack spacing={1.5}>
      <Typography variant="subtitle2">{label}</Typography>
      {asset?.url ? (
        <Box
          component="img"
          src={asset.url}
          alt=""
          sx={{
            width: 160,
            height: "auto",
            borderRadius: 1,
            border: (theme) => `1px solid ${theme.palette.divider}`,
          }}
        />
      ) : (
        <Typography variant="body2" color="text.secondary">
          No logo selected.
        </Typography>
      )}
      <Stack direction="row" spacing={1}>
        <Button
          component="label"
          variant="outlined"
          startIcon={<UploadIcon />}
          disabled={disabled || uploading}
        >
          {uploading ? "Uploading…" : "Upload logo"}
          <input
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUpload?.(file);
              e.target.value = "";
            }}
          />
        </Button>
        {asset?.url && (
          <Button
            variant="text"
            color="inherit"
            onClick={onClear}
            startIcon={<DeleteOutlineIcon fontSize="small" />}
          >
            Remove
          </Button>
        )}
      </Stack>
    </Stack>
  );
}

function ColorTokenInput({
  label,
  value,
  onChange,
  helperText,
  presets = COLOR_PRESETS,
}) {
  const handleToken = (token) => {
    onChange?.(token);
  };
  const handleColorInput = (evt) => {
    onChange?.(evt.target.value || "");
  };
  return (
    <Stack spacing={0.5}>
      <Typography variant="subtitle2">{label}</Typography>
      <Stack direction="row" spacing={1} alignItems="center">
        <TextField
          size="small"
          fullWidth
          value={value || ""}
          onChange={handleColorInput}
          placeholder="CSS color or token"
          helperText={helperText}
        />
        <input
          type="color"
          value={colorToPickerValue(value)}
          onChange={(e) => onChange?.(e.target.value)}
          style={{ width: 36, height: 36, border: "none", background: "transparent" }}
        />
      </Stack>
      <Stack direction="row" spacing={1} flexWrap="wrap">
        {presets.map((preset) => (
          <Chip
            key={preset.value}
            label={preset.label}
            size="small"
            onClick={() => handleToken(preset.value)}
            sx={{ color: "inherit" }}
          />
        ))}
      </Stack>
    </Stack>
  );
}

function ColorOpacityInput({
  label,
  value,
  onChange,
  helperText,
  defaultOpacity = 0.18,
  emptyActionLabel = "",
  onEmptyAction,
}) {
  const parsed = useMemo(
    () => parseCssColor(value, { hex: "#ffffff", opacity: defaultOpacity }),
    [value, defaultOpacity]
  );
  return (
    <Stack spacing={0.75}>
      <Typography variant="subtitle2">{label}</Typography>
      <Stack direction="row" spacing={1} alignItems="center">
        <TextField
          size="small"
          fullWidth
          label="Color"
          value={parsed.hex}
          onChange={(e) => onChange?.(hexToRgba(e.target.value || "#ffffff", parsed.opacity))}
          helperText={helperText}
        />
        <input
          type="color"
          value={colorToPickerValue(parsed.hex)}
          onChange={(e) => onChange?.(hexToRgba(e.target.value || "#ffffff", parsed.opacity))}
          style={{ width: 36, height: 36, border: "none", background: "transparent" }}
        />
      </Stack>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Box sx={{ flex: 1 }}>
          <Typography variant="caption" color="text.secondary">
            Transparency
          </Typography>
          <Slider
            min={0}
            max={100}
            step={1}
            value={Math.round(parsed.opacity * 100)}
            valueLabelDisplay="auto"
            valueLabelFormat={(v) => `${v}%`}
            onChange={(_, val) =>
              typeof val === "number" &&
              onChange?.(hexToRgba(parsed.hex || "#ffffff", val / 100))
            }
          />
        </Box>
        {emptyActionLabel && onEmptyAction ? (
          <Button size="small" onClick={onEmptyAction}>
            {emptyActionLabel}
          </Button>
        ) : null}
      </Stack>
    </Stack>
  );
}

function LayoutPresetSelector({ value, onChange }) {
  return (
    <Stack spacing={0.5}>
      <Typography variant="subtitle2">Layout</Typography>
      <ToggleButtonGroup
        size="small"
        color="primary"
        exclusive
        value={value || "simple"}
        onChange={(_, val) => val && onChange?.(val)}
      >
        {LAYOUT_PRESETS.map((preset) => (
          <ToggleButton key={preset.value} value={preset.value}>
            {preset.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Stack>
  );
}

function AlignmentSelector({ label, value, onChange }) {
  return (
    <Stack spacing={0.5}>
      <Typography variant="subtitle2">{label}</Typography>
      <ToggleButtonGroup
        size="small"
        exclusive
        value={value || "left"}
        onChange={(_, val) => val && onChange?.(val)}
      >
        {ALIGN_OPTIONS.map((opt) => (
          <ToggleButton key={opt.value} value={opt.value}>
            {opt.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Stack>
  );
}

function LinkListEditor({
  title,
  items,
  onChange,
  addLabel = "Add link",
  max = 6,
  helperText,
  disabled = false,
}) {
  const list = Array.isArray(items) ? items : [];
  const handleChange = (idx, field, value) => {
    if (disabled) return;
    const next = list.map((item, i) =>
      i === idx ? { ...item, [field]: value } : item
    );
    onChange?.(next);
  };
  const handleAdd = () => {
    if (disabled) return;
    if (list.length >= max) return;
    onChange?.([...list, { label: "", href: "" }]);
  };
  const handleRemove = (idx) => {
    if (disabled) return;
    const next = list.filter((_, i) => i !== idx);
    onChange?.(next);
  };
  const move = (idx, dir) => {
    if (disabled) return;
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    const next = [...list];
    [next[idx], next[target]] = [next[target], next[idx]];
    onChange?.(next);
  };
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" alignItems="center" spacing={1}>
        <Typography variant="subtitle2">{title}</Typography>
        <Button
          size="small"
          startIcon={<AddCircleOutlineIcon fontSize="small" />}
          onClick={handleAdd}
          disabled={disabled || list.length >= max}
        >
          {addLabel}
        </Button>
      </Stack>
      {helperText && (
        <Typography variant="caption" color="text.secondary">
          {helperText}
        </Typography>
      )}
      {list.length === 0 && (
        <Typography variant="body2" color="text.secondary">
          No links yet.
        </Typography>
      )}
      {list.map((item, idx) => (
        <Grid key={`link-${idx}`} container spacing={1} alignItems="center">
          <Grid item xs={12} md={4}>
            <TextField
              size="small"
              fullWidth
              label="Label"
              value={item.label || ""}
              onChange={(e) => handleChange(idx, "label", e.target.value)}
              inputProps={{ maxLength: 32 }}
              disabled={disabled}
            />
          </Grid>
          <Grid item xs={12} md={6}>
            <TextField
              size="small"
              fullWidth
              label="Href"
              value={item.href || ""}
              onChange={(e) => handleChange(idx, "href", e.target.value)}
              placeholder="/pricing or https://example.com"
              disabled={disabled}
            />
          </Grid>
          <Grid item xs={12} md={2}>
            <Stack direction="row" spacing={0.5}>
              <IconButton size="small" onClick={() => move(idx, -1)} disabled={disabled}>
                <ArrowUpwardIcon fontSize="inherit" />
              </IconButton>
              <IconButton size="small" onClick={() => move(idx, 1)} disabled={disabled}>
                <ArrowDownwardIcon fontSize="inherit" />
              </IconButton>
              <IconButton size="small" onClick={() => handleRemove(idx)} disabled={disabled}>
                <DeleteOutlineIcon fontSize="small" />
              </IconButton>
            </Stack>
          </Grid>
        </Grid>
      ))}
    </Stack>
  );
}

function PageDrivenMenuPreview({
  items,
  onEditPages,
  manualCount = 0,
  onClearManual,
}) {
  const list = Array.isArray(items) ? items : [];
  return (
    <Box
      sx={{
        borderRadius: 1,
        border: (theme) => `1px dashed ${theme.palette.divider}`,
        p: 2,
        backgroundColor: (theme) =>
          theme.palette.mode === "dark"
            ? "rgba(148,163,184,0.08)"
            : "rgba(148,163,184,0.08)",
      }}
    >
      <Stack spacing={1.25}>
        {list.length ? (
          list.map((item, idx) => (
            <Stack key={`${item.slug || item.href}-${idx}`} spacing={0.25}>
              <Typography variant="body2" fontWeight={600}>
                {item.label}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {item.href}
              </Typography>
            </Stack>
          ))
        ) : (
          <Typography variant="body2" color="text.secondary">
            Mark pages as “Show in menu” to populate the navigation automatically.
          </Typography>
        )}
        {manualCount > 0 && (
          <Alert severity="info" variant="outlined" sx={{ mt: 1 }}>
            Manual navigation currently stores {manualCount} link
            {manualCount === 1 ? "" : "s"}. They’re ignored while Page-driven
            mode is active.
            <Box sx={{ mt: 1, display: "flex", gap: 1, flexWrap: "wrap" }}>
              <Button
                size="small"
                variant="outlined"
                onClick={onClearManual}
                disabled={!onClearManual}
              >
                Clear manual list
              </Button>
            </Box>
          </Alert>
        )}
        <Box>
          <Button
            size="small"
            variant="outlined"
            onClick={onEditPages}
            disabled={!onEditPages}
          >
            Edit in Pages
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}

function SocialLinksEditor({ title, items, onChange }) {
  const list = Array.isArray(items) ? items : [];
  const isDisabled = !onChange;
  const handleAdd = () => {
    if (isDisabled) return;
    // Seed with a non-empty href so normalization doesn't drop the row.
    onChange([...list, { icon: "instagram", href: "https://" }]);
  };
  const handleRemove = (idx) => {
    if (isDisabled) return;
    onChange(list.filter((_, i) => i !== idx));
  };
  const handleChange = (idx, patch) => {
    if (isDisabled) return;
    onChange(list.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" alignItems="center" spacing={1}>
        <Typography variant="subtitle2">{title}</Typography>
        <Button
          size="small"
          startIcon={<AddCircleOutlineIcon fontSize="small" />}
          onClick={handleAdd}
          disabled={isDisabled || list.length >= 6}
        >
          Add social link
        </Button>
      </Stack>
      {list.length === 0 && (
        <Typography variant="body2" color="text.secondary">
          No social links configured.
        </Typography>
      )}
      {list.map((item, idx) => (
        <Grid key={`social-${idx}`} container spacing={1} alignItems="center">
          <Grid item xs={12} md={3}>
            <FormControl size="small" fullWidth>
              <InputLabel>Icon</InputLabel>
              <Select
                label="Icon"
                value={item.icon || "instagram"}
                onChange={(e) => handleChange(idx, { icon: e.target.value })}
              >
                {SOCIAL_ICON_OPTIONS.map((opt) => (
                  <MenuItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} md={7}>
            <TextField
              size="small"
              fullWidth
              label="URL"
              value={item.href || ""}
              onChange={(e) => handleChange(idx, { href: e.target.value })}
              placeholder="https://instagram.com/acme"
            />
          </Grid>
          <Grid item xs={12} md={2}>
            <IconButton size="small" onClick={() => handleRemove(idx)}>
              <DeleteOutlineIcon fontSize="small" />
            </IconButton>
          </Grid>
        </Grid>
      ))}
    </Stack>
  );
}

function SocialPlacementSelector({ value, onChange }) {
  return (
    <Stack spacing={0.5}>
      <FormControl size="small" fullWidth>
        <InputLabel>Show social icons</InputLabel>
        <Select
          label="Show social icons"
          value={value || "footer"}
          onChange={(event) => onChange(event.target.value)}
        >
          {SOCIAL_PLACEMENT_OPTIONS.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      <Typography variant="caption" color="text.secondary">
        Next.js themes use this one social-link list in the selected placement.
      </Typography>
    </Stack>
  );
}

function ColumnsEditor({ columns, onChange }) {
  const list = Array.isArray(columns) ? columns : [];
  const handleAdd = () => {
    if (list.length >= 4) return;
    onChange?.([...list, { title: "", links: [] }]);
  };
  const handleRemove = (idx) => {
    onChange?.(list.filter((_, i) => i !== idx));
  };
  const updateColumn = (idx, patch) => {
    onChange?.(
      list.map((col, i) => (i === idx ? { ...col, ...patch } : col))
    );
  };
  return (
    <Stack spacing={2}>
      <Stack direction="row" alignItems="center" spacing={1}>
        <Typography variant="subtitle2">Footer Columns</Typography>
        <Button
          size="small"
          startIcon={<AddCircleOutlineIcon fontSize="small" />}
          onClick={handleAdd}
          disabled={list.length >= 4}
        >
          Add column
        </Button>
      </Stack>
      {list.length === 0 && (
        <Typography variant="body2" color="text.secondary">
          No columns yet.
        </Typography>
      )}
      {list.map((col, idx) => (
        <Box
          key={`column-${idx}`}
          sx={{
            border: (theme) => `1px solid ${theme.palette.divider}`,
            borderRadius: 1,
            p: 2,
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <TextField
              label="Column title"
              size="small"
              fullWidth
              value={col.title || ""}
              onChange={(e) => updateColumn(idx, { title: e.target.value })}
            />
            <IconButton onClick={() => handleRemove(idx)} size="small">
              <DeleteOutlineIcon fontSize="small" />
            </IconButton>
          </Stack>
          <Box sx={{ mt: 1.5 }}>
            <LinkListEditor
              title="Links"
              items={col.links || []}
              onChange={(links) => updateColumn(idx, { links })}
              addLabel="Add link"
              max={6}
            />
          </Box>
        </Box>
      ))}
    </Stack>
  );
}

function deslug(value) {
  return (value || "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function HeaderPreview({ header, theme, onLogoDragStart, companySlug = "Preview brand" }) {
  const bg = header.bg || theme.header?.background || "#0f172a";
  const textColor = header.text_color || theme.header?.text || "#ffffff";
  const logoWidth = clampValue(header.logo_width ?? 140, LOGO_WIDTH_MIN, LOGO_WIDTH_MAX);
  const paddingY = clampValue(header.padding_y ?? 20, HEADER_PADDING_MIN, HEADER_PADDING_MAX);
  const alignToFlex = (val) => {
    switch ((val || "").toLowerCase()) {
      case "center":
        return "center";
      case "right":
      case "far-right":
        return "flex-end";
      default:
        return "flex-start";
    }
  };
  const inlinePlacementFromAlign = (val, forced) => {
    if (forced) return forced;
    const raw = (val || "").toLowerCase();
    switch (raw) {
      case "far-left":
      case "left":
        return "before";
      case "center":
        return "center";
      default:
        return "after";
    }
  };
  const inlineSocial = ["inline", "after"].includes(
    (header.social_position || "inline").toLowerCase()
  );
  const showBrandText = header.show_brand_text !== false;
  const brandLabel = showBrandText
    ? header.text || deslug(companySlug) || "Brand headline"
    : "";
  const forcedInlinePlacement = header.social_position === "after" ? "after" : null;
  const inlinePlacement = inlineSocial
    ? inlinePlacementFromAlign(header.social_alignment, forcedInlinePlacement)
    : null;
  const renderSocialStack = (inline = false, placement = "after") => (
    <Stack
      direction="row"
      spacing={0.75}
      justifyContent={inline ? "flex-start" : alignToFlex(header.social_alignment)}
      flexWrap={inline ? "nowrap" : "wrap"}
      sx={{
        width: inline ? "auto" : "100%",
        mt: inline ? 0 : 1,
        flexShrink: inline ? 0 : undefined,
        ml: inline && placement === "after" ? 1.5 : 0,
        mr: inline && placement === "before" ? 1.5 : 0,
        ...(inline && placement === "center"
          ? { marginLeft: "auto", marginRight: "auto" }
          : {}),
      }}
    >
      {[0, 1, 2].map((idx) => (
        <Box
          key={`preview-social-${idx}`}
          sx={{
            width: 22,
            height: 22,
            borderRadius: "50%",
            backgroundColor: "rgba(255,255,255,0.35)",
          }}
        />
      ))}
    </Stack>
  );
  const inlineSocialNode = inlineSocial
    ? renderSocialStack(true, inlinePlacement || "after")
    : null;

  return (
    <Box
      sx={{
        borderRadius: 1,
        border: (t) => `1px solid ${t.palette.divider}`,
        overflow: "hidden",
      }}
    >
      <Box
        sx={{
          background: bg,
          color: textColor,
          px: header.full_width ? 0 : 3,
          py: `${paddingY}px`,
          display: "flex",
          flexDirection: "column",
          gap: 1.5,
        }}
      >
        {header.social_position === "above" && renderSocialStack(false)}
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={2}
          alignItems={{ xs: "flex-start", md: "center" }}
        >
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            justifyContent={alignToFlex(header.logo_alignment)}
            sx={{ flexBasis: { md: "30%" }, width: "100%" }}
          >
            <Box
              sx={{
                width: `${logoWidth}px`,
                height: 46,
                background: "rgba(255,255,255,0.18)",
                borderRadius: 1,
                position: "relative",
              }}
            >
              <Box
                sx={{
                  position: "absolute",
                  right: -6,
                  top: "50%",
                  transform: "translateY(-50%)",
                  width: 10,
                  height: 30,
                  borderRadius: 1,
                  backgroundColor: "rgba(255,255,255,0.65)",
                  cursor: "ew-resize",
                  border: "1px solid rgba(15,23,42,0.4)",
                }}
                onMouseDown={onLogoDragStart}
                onTouchStart={onLogoDragStart}
              />
            </Box>
            {showBrandText && (
              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                {brandLabel}
              </Typography>
            )}
          </Stack>
          <Stack
            direction="row"
            spacing={1}
            flexWrap="wrap"
            justifyContent={alignToFlex(header.nav_alignment)}
            sx={{ flex: 1 }}
          >
            {inlineSocial && inlinePlacement === "before" && inlineSocialNode}
            {["Home", "Services", "Pricing", "Contact"].map((label) => (
              <Box
                key={label}
                sx={{
                  px: 1.5,
                  py: 0.75,
                  borderRadius: 999,
                  backgroundColor: "rgba(255,255,255,0.18)",
                  fontSize: 12,
                }}
              >
                {label}
              </Box>
            ))}
            {inlineSocial && inlinePlacement !== "before" && inlineSocialNode}
          </Stack>
        </Stack>
        {header.social_position === "below" && renderSocialStack(false)}
      </Box>
    </Box>
  );
}

const normalizeComparableEmail = (value) =>
  String(value || "").trim().toLowerCase();

function footerColumnDuplicatesEmail(footer, email) {
  const target = normalizeComparableEmail(email);
  if (!target) return false;
  return (footer?.columns || []).some((column) =>
    (column?.links || []).some((link) => {
      const href = String(link?.href || "").trim();
      if (!/^mailto:/i.test(href)) return false;
      return normalizeComparableEmail(href.replace(/^mailto:/i, "").split("?")[0]) === target;
    })
  );
}

function FooterContactControls({ footer, updateFooter, resolvedContact, onRequestContactJump }) {
  const contact = resolvedContact || {};
  const configuredFooterEmail = String(footer.contact_email || "").trim();
  const footerEmail = configuredFooterEmail || String(contact.email || "").trim();
  const rows = [
    { key: "show_phone", label: "Show phone", value: contact.phone, empty: "No Company Profile phone configured" },
    { key: "show_address", label: "Show address", value: contact.address, empty: "No Company Profile address configured" },
  ];
  const duplicateEmail = footerColumnDuplicatesEmail(footer, footerEmail);
  return (
    <Stack spacing={2}>
      <FormControlLabel
        control={<Switch checked={footer.show_contact_card !== false} onChange={(_, value) => updateFooter({ show_contact_card: value })} />}
        label="Show contact card"
      />
      <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} alignItems={{ xs: "stretch", md: "center" }}>
        <FormControlLabel
          sx={{ minWidth: 190, m: 0 }}
          control={<Switch checked={footer.show_public_email !== false} onChange={(_, value) => updateFooter({ show_public_email: value })} />}
          label="Show public email"
        />
        <TextField
          size="small"
          fullWidth
          type="email"
          label="Footer email (website only)"
          value={footer.contact_email ?? contact.email ?? ""}
          placeholder="No Company Profile email configured"
          helperText={configuredFooterEmail
            ? "Footer-only override. Clear and save to use the Company Profile email again."
            : "Using the Company Profile email as the fallback. Editing this changes only the website footer."}
          onChange={(event) => updateFooter({ contact_email: event.target.value })}
        />
      </Stack>
      {rows.map((row) => (
        <Stack key={row.key} direction={{ xs: "column", md: "row" }} spacing={1.5} alignItems={{ xs: "stretch", md: "center" }}>
          <FormControlLabel
            sx={{ minWidth: 190, m: 0 }}
            control={<Switch checked={footer[row.key] !== false} onChange={(_, value) => updateFooter({ [row.key]: value })} />}
            label={row.label}
          />
          <TextField
            size="small"
            fullWidth
            label="Resolved Company Profile value"
            value={row.value || ""}
            placeholder={row.empty}
            multiline={row.key === "show_address"}
            inputProps={{ readOnly: true }}
          />
        </Stack>
      ))}
      {duplicateEmail ? (
        <Alert severity="warning" variant="outlined">
          A Footer Column contains the same email as the Contact Card. It is preserved for backward compatibility, but showing both would duplicate the public email.
        </Alert>
      ) : null}
      <Button variant="outlined" size="small" onClick={onRequestContactJump} sx={{ alignSelf: "flex-start" }}>
        Edit in Company Profile
      </Button>
      <TextField size="small" fullWidth label="Contact eyebrow" value={footer.contact_eyebrow || ""} placeholder="CONTACT" onChange={(event) => updateFooter({ contact_eyebrow: event.target.value })} />
      <TextField size="small" fullWidth label="Contact introduction" value={footer.contact_introduction || ""} placeholder="Start a conversation" onChange={(event) => updateFooter({ contact_introduction: event.target.value })} />
      <Stack direction={{ xs: "column", md: "row" }} spacing={1.5}>
        <TextField size="small" fullWidth label="Contact CTA label" value={footer.contact_cta_label || ""} placeholder="Contact us" onChange={(event) => updateFooter({ contact_cta_label: event.target.value })} />
        <TextField size="small" fullWidth label="Contact CTA destination" value={footer.contact_cta_href || ""} placeholder="/contact" onChange={(event) => updateFooter({ contact_cta_href: event.target.value })} />
      </Stack>
      <Typography variant="caption" color="text.secondary">
        The footer email can override Company Profile for this website only. Phone and address continue to come from Company Profile.
      </Typography>
    </Stack>
  );
}

function FooterPreview({ footer, theme, companySlug, companyName, siteTitle, resolvedContact }) {
  const bg = footer.bg || theme.footer?.background || "#0b1120";
  const textColor = footer.text_color || theme.footer?.text || "#e2e8f0";
  const linkColor = footer.link_color || textColor;
  const footerLogoWidth = clampValue(footer.logo_width ?? 160, 40, 360);
  const showCopyright = footer.show_copyright !== false;
  const copyrightSample = formatCopyrightText(footer.copyright_text, {
    company: companyName || companySlug,
    siteTitle,
  });
  const contact = resolvedContact || {};
  const footerEmail = String(footer.contact_email || "").trim() || String(contact.email || "").trim();
  const socialLinks = footer.social_placement === "hidden" || footer.social_placement === "header" ? [] : footer.social_links || [];
  const showContactCard = footer.show_contact_card !== false;
  const duplicateProfileEmail = footerColumnDuplicatesEmail(footer, footerEmail);
  return (
    <Box
      sx={{
        borderRadius: 1,
        border: (t) => `1px solid ${t.palette.divider}`,
        overflow: "hidden",
      }}
    >
      <Box
        sx={{
          background: bg,
          color: textColor,
          px: 3,
          py: 2,
          a: { color: linkColor },
        }}
      >
        <Box
          sx={{
            width: `${footerLogoWidth}px`,
            height: 40,
            maxWidth: "100%",
            border: "1px dashed rgba(255,255,255,0.28)",
            borderRadius: 1,
            mb: 1.5,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 12,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            opacity: 0.9,
          }}
        >
          Footer logo
        </Box>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Footer preview</Typography>
        <Typography variant="body2" sx={{ opacity: 0.9 }}>{footer.text || "Add a concise description or CTA for your footer."}</Typography>
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          {(footer.columns || []).map((column, index) => (
            <Grid item xs={12} sm={4} key={`${column.title || "column"}-${index}`}>
              <Typography variant="caption" sx={{ fontWeight: 700, textTransform: "uppercase" }}>{column.title || "Links"}</Typography>
              {(column.links || []).map((link, linkIndex) => <Typography variant="body2" key={`${link.href}-${linkIndex}`} sx={{ mt: 0.5, opacity: 0.9 }}>{link.label || link.href}</Typography>)}
            </Grid>
          ))}
          {showContactCard ? (
            <Grid item xs={12} sm={4}>
              <Box sx={{ border: "1px solid rgba(255,255,255,.22)", borderRadius: 2, p: 1.5 }}>
                <Typography variant="caption" sx={{ textTransform: "uppercase" }}>{footer.contact_eyebrow || "Contact"}</Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>{footer.contact_introduction || "Start a conversation"}</Typography>
                <Typography variant="subtitle2">{siteTitle || companyName || companySlug}</Typography>
                {footer.show_public_email !== false && footerEmail && !duplicateProfileEmail ? <Typography variant="caption" sx={{ display: "block", mt: 1, overflowWrap: "anywhere" }}>{footerEmail}</Typography> : null}
                {footer.show_phone !== false && contact.phone ? <Typography variant="caption" sx={{ display: "block" }}>{contact.phone}</Typography> : null}
                {footer.show_address !== false && contact.address ? <Typography variant="caption" sx={{ display: "block" }}>{contact.address}</Typography> : null}
                <Typography variant="caption" sx={{ display: "block", mt: 1 }}>{footer.contact_cta_label || "Contact us"} →</Typography>
              </Box>
            </Grid>
          ) : null}
        </Grid>
        {socialLinks.length ? <Typography variant="caption" sx={{ mt: 1.5, display: "block" }}>Social: {socialLinks.map((link) => link.label || link.icon).join(" · ")}</Typography> : null}
        {(footer.legal_links || []).length ? <Typography variant="caption" sx={{ mt: 1, display: "block" }}>Legal: {(footer.legal_links || []).map((link) => link.label || link.href).join(" · ")}</Typography> : null}
        {showCopyright ? <Typography variant="caption" sx={{ mt: 2, display: "block", opacity: 0.8 }}>{copyrightSample}</Typography> : null}
      </Box>
    </Box>
  );
}

function BuilderSectionAccordion({ title, tooltip, children }) {
  return (
    <Accordion
      disableGutters
      elevation={0}
      sx={{
        border: (theme) => `1px solid ${theme.palette.divider}`,
        borderRadius: 2,
        overflow: "hidden",
        "&:before": { display: "none" },
      }}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreIcon />}
        sx={{
          px: 2,
          minHeight: 56,
          bgcolor: "background.default",
          "& .MuiAccordionSummary-content": {
            alignItems: "center",
            gap: 1,
            my: 1,
          },
        }}
      >
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
          {title}
        </Typography>
        {tooltip ? (
          <Tooltip title={tooltip}>
            <InfoOutlinedIcon sx={{ fontSize: 16, color: "text.secondary" }} />
          </Tooltip>
        ) : null}
      </AccordionSummary>
      <AccordionDetails sx={{ p: 2.25 }}>
        <Stack spacing={2}>{children}</Stack>
      </AccordionDetails>
    </Accordion>
  );
}

function validateConfig(header, footer, { menuSource = "pages" } = {}) {
  const errors = [];
  if ((header.text || "").length > 140) {
    errors.push("Header tagline must be 140 characters or less.");
  }
  if (menuSource === "manual" && (header.nav_items || []).length > MAX_NAV_ITEMS) {
    errors.push("Limit header navigation to 10 items.");
  }
  if ((footer.legal_links || []).length > MAX_LEGAL_LINKS) {
    errors.push("Legal links should be 6 or fewer.");
  }
  if (menuSource === "manual") {
    (header.nav_items || []).forEach((item, idx) => {
      if (!isValidHref(item.href || "")) {
        errors.push(`Nav item ${idx + 1} must have a valid link.`);
      }
      if ((item.label || "").length > 32) {
        errors.push(`Nav item ${idx + 1} label should be 32 characters or less.`);
      }
    });
  }
  (footer.legal_links || []).forEach((item, idx) => {
    if (!isValidHref(item.href || "")) {
      errors.push(`Legal link ${idx + 1} needs a valid URL.`);
    }
  });
  (footer.social_links || []).forEach((item, idx) => {
    if (!isValidHref(item.href || "")) {
      errors.push(`Footer social link ${idx + 1} needs a valid URL.`);
    }
  });
  if (header.primary_cta && (!header.primary_cta.label?.trim() || !isValidHref(header.primary_cta.href))) {
    errors.push("Enter a label and a valid link for the header button.");
  }
  if (header.custom_navigation) {
    const links = header.nav_items.flatMap(item => [item, ...(item.children || [])]);
    if (!links.length || links.some(item => !item.label?.trim() || !isValidHref(item.href))) {
      errors.push("Add a label and a valid link for each menu item.");
    }
  }
  if (header.scroll_cta_href && !isValidHref(header.scroll_cta_href)) {
    errors.push("Header CTA destination needs a valid page path or URL.");
  }
  if (footer.contact_cta_href && !isValidHref(footer.contact_cta_href)) {
    errors.push("Contact CTA destination needs a valid page path or URL.");
  }
  if (footer.contact_email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(footer.contact_email).trim())) {
    errors.push("Footer email must be a valid email address.");
  }
  (header.social_links || []).forEach((item, idx) => {
    if (!isValidHref(item.href || "")) {
      errors.push(`Header social link ${idx + 1} needs a valid URL.`);
    }
  });
  return errors;
}

export default function WebsiteBrandingCard({
  studioDesign = false,
  companyId,
  companySlug = "Preview Co.",
  companyName = "",
  siteTitle = "",
  resolvedContact = {},
  headerValue,
  footerValue,
  themeOverridesValue,
  defaultThemeOverrides = THEME_PRESETS[0].overrides,
  onChangeHeader,
  onChangeFooter,
  onChangeThemeOverrides,
  onSave,
  saving = false,
  message = "",
  error = "",
  navOverridesValue,
  onChangeNavOverrides,
  pagesMeta = [],
  onRequestPagesJump,
  onRequestContactJump,
  surface = "classic",
  floatingSaveVisible = true,
  floatingSavePlacement = "bottom-right",
  hasUnsavedChanges = false,
  hasUnpublishedChanges = false,
}) {
  const header = useMemo(
    () => normalizeHeaderConfig(headerValue || defaultHeaderConfig()),
    [headerValue]
  );
  const footer = useMemo(
    () => normalizeFooterConfig(footerValue || defaultFooterConfig()),
    [footerValue]
  );
  const themeOverrides = useMemo(() => {
    const base = {
      ...defaultThemeOverrides,
      ...(themeOverridesValue || {}),
    };
    return {
      ...base,
      header: { ...(defaultThemeOverrides.header || {}), ...(themeOverridesValue?.header || {}) },
      footer: { ...(defaultThemeOverrides.footer || {}), ...(themeOverridesValue?.footer || {}) },
    };
  }, [themeOverridesValue, defaultThemeOverrides]);
  const navOverrides = useMemo(() => {
    const base = { ...(navOverridesValue || {}) };
    if (!base.menu_source) {
      base.menu_source = "pages";
    }
    return base;
  }, [navOverridesValue]);
  const menuSource = navOverrides.menu_source || "pages";
  const derivedPageNav = useMemo(() => {
    const list = Array.isArray(pagesMeta) ? pagesMeta : [];
    return list
      .filter((p) => p && p.show_in_menu !== false)
      .sort((a, b) => {
        const orderA = Number.isFinite(a?.sort_order) ? a.sort_order : 0;
        const orderB = Number.isFinite(b?.sort_order) ? b.sort_order : 0;
        if (orderA !== orderB) return orderA - orderB;
        const slugA = (a?.slug || "").toString();
        const slugB = (b?.slug || "").toString();
        return slugA.localeCompare(slugB);
      })
      .map((p) => ({
        label: p.menu_title || p.title || p.slug,
        href: p.slug ? `?page=${p.slug}` : "#",
        slug: p.slug || p.menu_title || p.title || "",
      }));
  }, [pagesMeta]);
  const [uploading, setUploading] = useState(false);
  const [uploadErr, setUploadErr] = useState("");
  const [validationErrors, setValidationErrors] = useState([]);
  const manualNavCount = Array.isArray(header.nav_items)
    ? header.nav_items.length
    : 0;
  const previewBrandSlug = companySlug || "Preview Co.";
  const [selectedThemePreset, setSelectedThemePreset] = useState(() => {
    const preset = THEME_PRESETS.find((preset) =>
      JSON.stringify(preset.overrides) === JSON.stringify(themeOverrides)
    );
    return preset?.key || "custom";
  });

  const updateHeader = useCallback(
    (patch) => {
      const next = normalizeHeaderConfig({ ...header, ...patch, ...(surface === "psychology-studio" ? { studio_chrome: true } : {}) });
      onChangeHeader?.(next);
    },
    [header, onChangeHeader, surface]
  );
  const applyHeaderModePreset = useCallback(
    (preset) => {
      if (!preset) return;
      updateHeader(preset.values || {});
    },
    [updateHeader]
  );
  const handleClearManualNav = useCallback(() => {
    if (!manualNavCount) return;
    onChangeHeader?.(
      normalizeHeaderConfig({
        ...header,
        nav_items: [],
      })
    );
  }, [manualNavCount, header, onChangeHeader]);

  const logoDragStateRef = useRef(null);

  const handleLogoDragMove = useCallback(
    (event) => {
      if (!logoDragStateRef.current) return;
      const point = event.touches ? event.touches[0] : event;
      if (!point) return;
      const delta = point.clientX - logoDragStateRef.current.startX;
      const nextWidth = clampValue(
        logoDragStateRef.current.base + delta,
        LOGO_WIDTH_MIN,
        LOGO_WIDTH_MAX
      );
      updateHeader({ logo_width: nextWidth });
      if (event.cancelable) {
        event.preventDefault();
      }
    },
    [updateHeader]
  );

  const stopLogoDrag = useCallback(() => {
    logoDragStateRef.current = null;
    window.removeEventListener("mousemove", handleLogoDragMove);
    window.removeEventListener("mouseup", stopLogoDrag);
    window.removeEventListener("touchmove", handleLogoDragMove);
    window.removeEventListener("touchend", stopLogoDrag);
  }, [handleLogoDragMove]);

  const startLogoDrag = useCallback(
    (event) => {
      const point = event.touches ? event.touches[0] : event;
      if (!point) return;
      if (event.cancelable) {
        event.preventDefault();
      }
      logoDragStateRef.current = {
        startX: point.clientX,
        base: Number(header.logo_width ?? 140),
      };
      window.addEventListener("mousemove", handleLogoDragMove);
      window.addEventListener("mouseup", stopLogoDrag);
      window.addEventListener("touchmove", handleLogoDragMove, { passive: false });
      window.addEventListener("touchend", stopLogoDrag);
    },
    [header.logo_width, handleLogoDragMove, stopLogoDrag]
  );

  useEffect(() => () => stopLogoDrag(), [stopLogoDrag]);

  const updateFooter = useCallback((patch) => {
    const next = normalizeFooterConfig({ ...footer, ...patch, ...(surface === "psychology-studio" ? { studio_chrome: true } : {}) });
    onChangeFooter?.(next);
  }, [footer, onChangeFooter, surface]);

  const applyFooterStylePreset = useCallback(
    (preset) => {
      if (!preset) return;
      updateFooter(preset.values || {});
    },
    [updateFooter]
  );

  const updateThemeOverrides = (patch) => {
    const next = {
      ...themeOverrides,
      ...patch,
    };
    onChangeThemeOverrides?.(next);
    setSelectedThemePreset("custom");
  };

  const updateNavOverrides = (patch) => {
    if (!onChangeNavOverrides) return;
    const next = {
      ...(navOverridesValue || {}),
      ...patch,
    };
    if (!next.menu_source) {
      next.menu_source = "pages";
    }
    onChangeNavOverrides(next);
  };

  const handleThemePreset = (presetKey) => {
    const preset = THEME_PRESETS.find((p) => p.key === presetKey);
    if (!preset) return;
    setSelectedThemePreset(presetKey);
    onChangeThemeOverrides?.(preset.overrides);
  };

  const uploadLogo = async (file, target) => {
    if (!file || !companyId) return;
    // Client-side guard to avoid server 413s
    const MAX_LOGO_BYTES = 5 * 1024 * 1024; // 5MB budget to stay under backend limits
    if (file.size > MAX_LOGO_BYTES) {
      setUploadErr("Image is too large. Max size 5MB. Please upload a smaller JPG/PNG/WebP.");
      return;
    }
    setUploading(true);
    setUploadErr("");
    try {
      const res = await website.uploadMedia(file, { companyId });
      const asset = res?.items?.[0];
      if (!asset) throw new Error("Upload failed");
      if (target === "header") {
        updateHeader({ logo_asset_id: asset.id, logo_asset: asset });
      } else {
        updateFooter({ logo_asset_id: asset.id, logo_asset: asset });
      }
    } catch (e) {
      const status = e?.response?.status;
      if (status === 413) {
        setUploadErr("Image is too large. Max size 5MB. Please upload a smaller JPG/PNG/WebP.");
      } else {
        setUploadErr(
          e?.response?.data?.error ||
            e?.message ||
            "Upload failed. Try a smaller image or check your connection."
        );
      }
    } finally {
      setUploading(false);
    }
  };

  const handleSave = () => {
    const issues = validateConfig(header, footer, { menuSource });
    setValidationErrors(issues);
    if (issues.length) return;
    onSave?.({
      header,
      footer,
      theme_overrides: themeOverrides,
      nav_overrides: navOverrides,
    });
  };

  // Next.js themes keep their visual shell in the renderer. This focused
  // surface deliberately reuses the exact same draft object, uploader, and
  // save callback as Classic while avoiding controls that are still truly
  // renderer-specific (utility bars and generic presets). Footer columns are
  // shared control-plane data and are rendered by every Next theme.
  // VisualSiteBuilder passes a named surface only after validating that the
  // active renderer is a supported Next.js theme. Avoid a second theme list
  // here, which previously left newer themes showing non-functional Classic
  // controls until this component was manually updated.
  if (surface && surface !== "classic") {
    const themeName = surface.split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
    const pageNavLabels = derivedPageNav.map((item) => item.label).filter(Boolean);
    const usesCompanyNameFallback = !String(header.text || "").trim() && Boolean(companyName);
    return (
      <Stack spacing={2} data-testid={`${surface}-branding-surface`}>
        <Alert severity="info">
          {themeName} uses its own header and footer composition. These shared
          settings update that composition without changing your pages. Save
          your changes to refresh the Canvas preview.
        </Alert>
        {hasUnsavedChanges ? (
          <Alert severity="warning" data-testid="footer-unsaved-status">
            Unsaved local header or footer changes. Save &amp; refresh updates the Draft Canvas only; it does not publish the public website.
          </Alert>
        ) : hasUnpublishedChanges ? (
          <Alert severity="info" data-testid="footer-draft-status">
            Draft preview: the saved Canvas configuration differs from the currently published public website. Publish when you are ready to make it live.
          </Alert>
        ) : (
          <Alert severity="success" variant="outlined" data-testid="footer-published-status">
            Published configuration: the saved footer settings match the public website.
          </Alert>
        )}
        {floatingSaveVisible ? (
          <Portal>
            <Box
              sx={{
                position: "fixed",
                zIndex: (theme) => theme.zIndex.tooltip + 1,
                pointerEvents: "none",
                ...(floatingSavePlacement === "top-left"
                  ? { top: { xs: 96, md: 104 }, left: { xs: 16, md: 32 } }
                  : floatingSavePlacement === "top-right"
                  ? { top: { xs: 96, md: 104 }, right: { xs: 16, md: 32 } }
                  : floatingSavePlacement === "bottom-left"
                  ? { bottom: { xs: 88, md: 48 }, left: { xs: 16, md: 32 } }
                  : { bottom: { xs: 88, md: 48 }, right: { xs: 16, md: 40 } }),
              }}
            >
              <Paper
                elevation={6}
                sx={{
                  px: 2,
                  py: 1,
                  borderRadius: 999,
                  display: "flex",
                  alignItems: "center",
                  gap: 1.5,
                  pointerEvents: "auto",
                  boxShadow: "0 10px 25px rgba(15,23,42,0.2)",
                  backdropFilter: "blur(12px)",
                  backgroundColor: "background.paper",
                }}
              >
                <Typography variant="body2" sx={{ display: { xs: "none", md: "block" }, fontWeight: 600 }}>
                  {saving ? "Saving…" : "Update the Canvas preview"}
                </Typography>
                <Button variant="contained" disabled={saving || uploading} onClick={handleSave}>
                  {saving ? "Saving…" : "Save & refresh"}
                </Button>
              </Paper>
            </Box>
          </Portal>
        ) : null}
        <Card variant="outlined">
          <CardHeader
            title="Header Brand"
            subheader="Use the shared logo asset and independently choose whether the editable text name and subtitle appear."
          />
          <CardContent>
            <Stack spacing={2}>
              <LogoPicker
                label="Header logo"
                asset={header.logo_asset}
                onUpload={(file) => uploadLogo(file, "header")}
                onClear={() => updateHeader({ logo_asset_id: null, logo_asset: null })}
                uploading={uploading}
                disabled={!companyId}
              />
              <Box>
                <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2} flexWrap="wrap" useFlexGap>
                  <Typography variant="subtitle2">Logo size</Typography>
                  <Stack direction="row" spacing={1}>
                    <TextField
                      size="small"
                      type="number"
                      label="Logo width (px)"
                      value={Math.round(header.logo_width ?? 140)}
                      onChange={(event) =>
                        updateHeader({
                          logo_width: clampValue(
                            event.target.value,
                            LOGO_WIDTH_MIN,
                            LOGO_WIDTH_MAX
                          ),
                        })
                      }
                      inputProps={{ min: LOGO_WIDTH_MIN, max: LOGO_WIDTH_MAX }}
                      sx={{ width: 145 }}
                    />
                    <TextField
                      size="small"
                      type="number"
                      label="Max height (px)"
                      value={header.logo_height ?? ""}
                      placeholder="Auto"
                      onChange={(event) =>
                        updateHeader({
                          logo_height: event.target.value === ""
                            ? null
                            : clampValue(
                                event.target.value,
                                LOGO_HEIGHT_MIN,
                                LOGO_HEIGHT_MAX
                              ),
                        })
                      }
                      inputProps={{ min: LOGO_HEIGHT_MIN, max: LOGO_HEIGHT_MAX }}
                      sx={{ width: 145 }}
                    />
                  </Stack>
                </Stack>
                <Slider
                  size="small"
                  min={LOGO_WIDTH_MIN}
                  max={LOGO_WIDTH_MAX}
                  value={header.logo_width ?? 140}
                  valueLabelDisplay="auto"
                  onChange={(_, value) =>
                    typeof value === "number" &&
                    updateHeader({
                      logo_width: clampValue(value, LOGO_WIDTH_MIN, LOGO_WIDTH_MAX),
                    })
                  }
                  aria-label="Header logo size"
                />
                <Typography variant="caption" color="text.secondary">
                  Width follows the legacy website setting. Add an optional maximum height for square or portrait marks; proportions are always preserved.
                </Typography>
              </Box>
              <FormControlLabel
                control={<Switch checked={header.show_brand_text !== false} onChange={(_, value) => updateHeader({ show_brand_text: value })} />}
                label="Show text brand"
              />
              {(studioDesign || surface === "psychology-studio") && <StudioHeaderControls value={header} onChange={updateHeader} />}
              {header.show_brand_text === false && !header.logo_asset && !header.logo_asset_id ? (
                <Alert severity="warning">
                  The header has no visible brand. Upload a logo or enable the text brand before publishing if you want visitors to see an identity mark.
                </Alert>
              ) : null}
              <TextField
                size="small"
                label="Text brand"
                value={header.text || companyName || ""}
                onChange={(event) => updateHeader({ text: event.target.value })}
                helperText={
                  usesCompanyNameFallback
                    ? "Using the company name as the default. Editing this changes only the website header."
                    : "Website header override. This does not change the company name."
                }
                fullWidth
              />
              <TextField
                size="small"
                label="Text brand subtitle"
                value={header.tagline || ""}
                onChange={(event) => updateHeader({ tagline: event.target.value })}
                helperText="Optional. Leave blank to hide this line in every Next.js template."
                fullWidth
              />
            </Stack>
          </CardContent>
        </Card>
        <Card variant="outlined">
          <CardHeader title="Header Navigation" subheader={header.custom_navigation ? "Choose the links and order visitors see." : `${themeName} navigation is generated from canonical Website Pages.`} />
          <CardContent>
            <Stack spacing={1.5}>
              {(studioDesign || surface === "psychology-studio") && <WebsiteChromeControls
                header={header} onChange={updateHeader} onMenu={updateNavOverrides} MenuEditor={LinkListEditor}
                allowChildren={surface !== "ivory-studio"} />}
              {!header.custom_navigation && <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {pageNavLabels.length ? pageNavLabels.map((label) => <Chip key={label} size="small" label={label} />) : <Typography variant="body2" color="text.secondary">No visible Website Pages are available yet.</Typography>}
              </Stack>}
              <Button variant="outlined" size="small" onClick={onRequestPagesJump} sx={{ alignSelf: "flex-start" }}>
                Manage pages and navigation
              </Button>
            </Stack>
          </CardContent>
        </Card>
        <Card variant="outlined">
          <CardHeader title="Footer Brand" subheader={`${themeName} reuses the shared header logo in the footer.`} />
          <CardContent>
            <TextField
              size="small"
              multiline
              minRows={3}
              fullWidth
              label="Footer summary"
              value={footer.text || ""}
              onChange={(event) => updateFooter({ text: event.target.value })}
            />
          </CardContent>
        </Card>
        <Card variant="outlined">
          <CardHeader title="Footer Contact" subheader="Phone, email, and address are shared business contact details." />
          <CardContent>
            {(studioDesign || surface === "psychology-studio") && <Stack spacing={1}>
              {["show_phone", "show_public_email", "show_address", ...(studioDesign ? ["show_contact_card"] : [])].map((key) =>
                <FormControlLabel key={key} label={key.replaceAll("_", " ")} control={<Switch checked={footer[key] !== false}
                  onChange={(_, checked) => updateFooter({ [key]: checked })} />} />)}
              {studioDesign && <>
                <TextField label="Footer button label" size="small" value={footer.contact_cta_label || ""} onChange={e => updateFooter({ contact_cta_label: e.target.value })} />
                <TextField label="Footer button link" size="small" value={footer.contact_cta_href || ""} onChange={e => updateFooter({ contact_cta_href: e.target.value })} />
              </>}
            </Stack>}
            {surface === "quiet-harbor" ? (
              <FooterContactControls footer={footer} updateFooter={updateFooter} resolvedContact={resolvedContact} onRequestContactJump={onRequestContactJump} />
            ) : (
              <Button variant="outlined" size="small" onClick={onRequestContactJump}>Edit business contact details</Button>
            )}
          </CardContent>
        </Card>
        <Card variant="outlined">
          <CardHeader title="Footer Links" subheader="Choose whether to repeat page navigation, then create independent footer-only link columns." />
          <CardContent>
            <Stack spacing={2}>
              <FormControlLabel
                control={
                  <Switch
                    checked={footer.show_navigation !== false}
                    onChange={(_, value) => updateFooter({ show_navigation: value })}
                  />
                }
                label="Repeat header page navigation in footer"
              />
              <Typography variant="caption" color="text.secondary">
                When custom footer columns are empty, this repeats the visible Website Pages.
                Custom columns below take priority without changing the header navigation.
              </Typography>
              {footer.show_navigation !== false ? (
                <Button
                  variant="outlined"
                  size="small"
                  onClick={() => updateFooter({ show_navigation: false })}
                  sx={{ alignSelf: "flex-start" }}
                >
                  Use custom footer links only
                </Button>
              ) : null}
              <ColumnsEditor
                columns={footer.columns}
                onChange={(columns) => updateFooter({ columns })}
              />
              <Stack direction="row" spacing={1} flexWrap="wrap">
                <Button size="small" onClick={() => updateFooter({ columns: cloneFooterColumns() })}>
                  Insert default columns
                </Button>
                <Button size="small" onClick={() => updateFooter({ legal_links: cloneLegalLinks() })}>
                  Insert legal links
                </Button>
              </Stack>
            </Stack>
          </CardContent>
        </Card>
        <Card variant="outlined">
          <CardHeader title="Footer Social & Legal" subheader={`Only configured links are displayed by ${themeName}.`} />
          <CardContent>
            <Stack spacing={2}>
              <SocialPlacementSelector
                value={footer.social_placement}
                onChange={(social_placement) => updateFooter({ social_placement })}
              />
              <SocialLinksEditor
                title="Footer social links"
                items={footer.social_links}
                onChange={(items) => updateFooter({ social_links: items })}
              />
              <LinkListEditor
                title="Legal links"
                items={footer.legal_links}
                onChange={(links) => updateFooter({ legal_links: links })}
                addLabel="Add legal link"
                max={MAX_LEGAL_LINKS}
              />
              <FormControlLabel
                control={<Switch checked={footer.show_copyright !== false} onChange={(_, value) => updateFooter({ show_copyright: value })} />}
                label="Show copyright line"
              />
              {footer.show_copyright !== false ? (
                <TextField
                  size="small"
                  fullWidth
                  label="Copyright text"
                  helperText="Use {{year}}, {{company}}, and {{siteTitle}} tokens."
                  value={footer.copyright_text || ""}
                  onChange={(event) => updateFooter({ copyright_text: event.target.value })}
                />
              ) : null}
            </Stack>
          </CardContent>
        </Card>
        {surface === "quiet-harbor" ? (
          <Card variant="outlined">
            <CardHeader title="Footer Preview" subheader="Content preview using the current draft and resolved Company Profile values." />
            <CardContent>
              <FooterPreview footer={footer} theme={themeOverrides} companySlug={companySlug} companyName={companyName} siteTitle={siteTitle} resolvedContact={resolvedContact} />
            </CardContent>
          </Card>
        ) : null}
        {uploadErr && <ErrorHelper message={uploadErr} />}
        {error && <ErrorHelper message={error} />}
        {message ? <Alert severity="success">{message}</Alert> : null}
        {validationErrors.length ? <Alert severity="warning">{validationErrors.map((issue) => <div key={issue}>{issue}</div>)}</Alert> : null}
        <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
          <Button variant="contained" disabled={saving || uploading} onClick={handleSave}>
            {saving ? "Saving…" : "Save & refresh Canvas"}
          </Button>
        </Box>
      </Stack>
    );
  }

  return (
    <Stack spacing={3}>
      <Card variant="outlined">
        <CardHeader
          title="Header"
          subheader="Choose layout, logo, and navigation style."
          action={
            <FormControl size="small" sx={{ minWidth: 180 }}>
              <InputLabel>Theme preset</InputLabel>
              <Select
                label="Theme preset"
                value={selectedThemePreset}
                onChange={(e) => handleThemePreset(e.target.value)}
              >
                {THEME_PRESETS.map((preset) => (
                  <MenuItem key={preset.key} value={preset.key}>
                    {preset.label}
                  </MenuItem>
                ))}
                <MenuItem value="custom">Custom</MenuItem>
              </Select>
            </FormControl>
          }
        />
        <CardContent sx={{ display: "grid", gap: 2 }}>
          <BuilderSectionAccordion
            title="Layout & Size"
            tooltip="Choose the header layout and set the logo width and vertical header spacing."
          >
            <LayoutPresetSelector
              value={header.layout}
              onChange={(val) => updateHeader({ layout: val })}
            />
            <Stack spacing={1}>
              <Typography variant="subtitle2">Logo size</Typography>
              <Slider
                size="small"
                min={LOGO_WIDTH_MIN}
                max={LOGO_WIDTH_MAX}
                value={header.logo_width ?? 140}
                valueLabelDisplay="auto"
                onChange={(_, val) =>
                  typeof val === "number" &&
                  updateHeader({
                    logo_width: clampValue(val, LOGO_WIDTH_MIN, LOGO_WIDTH_MAX),
                  })
                }
              />
              <TextField
                size="small"
                type="number"
                label="Logo width (px)"
                value={Math.round(header.logo_width ?? 140)}
                onChange={(e) =>
                  updateHeader({
                    logo_width: clampValue(
                      e.target.value,
                      LOGO_WIDTH_MIN,
                      LOGO_WIDTH_MAX
                    ),
                  })
                }
              />
            </Stack>
            <Stack spacing={1}>
              <Typography variant="subtitle2">Header height</Typography>
              <Slider
                size="small"
                min={HEADER_PADDING_MIN}
                max={HEADER_PADDING_MAX}
                value={header.padding_y ?? 20}
                valueLabelDisplay="auto"
                onChange={(_, val) =>
                  typeof val === "number" &&
                  updateHeader({
                    padding_y: clampValue(
                      val,
                      HEADER_PADDING_MIN,
                      HEADER_PADDING_MAX
                    ),
                  })
                }
              />
            </Stack>
          </BuilderSectionAccordion>

          <BuilderSectionAccordion
            title="Behavior on Scroll"
            tooltip="Control sticky behavior, hero overlay mode, transparency, and when the scrolled style kicks in."
          >
            <Stack direction={{ xs: "column", md: "row" }} spacing={2} flexWrap="wrap">
              <FormControlLabel
                control={
                  <Switch
                    checked={Boolean(header.sticky)}
                    onChange={(_, v) => updateHeader({ sticky: v })}
                  />
                }
                label="Sticky header"
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={Boolean(header.overlay_hero)}
                    onChange={(_, v) => updateHeader({ overlay_hero: v })}
                  />
                }
                label="Overlay header on hero"
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={Boolean(header.transparent_on_top)}
                    onChange={(_, v) => updateHeader({ transparent_on_top: v })}
                    disabled={!header.overlay_hero}
                  />
                }
                label="Transparent header at top"
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={Boolean(header.scrolled_shadow)}
                    onChange={(_, v) => updateHeader({ scrolled_shadow: v })}
                  />
                }
                label="Show shadow after scroll"
              />
            </Stack>
            <Stack spacing={1}>
              <Typography variant="subtitle2">Header scroll threshold</Typography>
              <Slider
                size="small"
                min={0}
                max={240}
                value={header.scroll_threshold ?? 64}
                valueLabelDisplay="auto"
                onChange={(_, val) =>
                  typeof val === "number" &&
                  updateHeader({ scroll_threshold: clampValue(val, 0, 240) })
                }
              />
            </Stack>
            <Stack spacing={1}>
              <Typography variant="subtitle2">Header mode presets</Typography>
              <Typography variant="caption" color="text.secondary">
                Apply a ready-made header behavior, then fine-tune colors or spacing if needed.
              </Typography>
              <Grid container spacing={1}>
                {HEADER_MODE_PRESETS.map((preset) => (
                  <Grid item xs={12} sm={6} key={preset.key}>
                    <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2, borderColor: "divider" }}>
                      <Stack spacing={1}>
                        <HeaderModePreview preset={preset} />
                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                          {preset.label}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {preset.description}
                        </Typography>
                        <Button size="small" variant="outlined" onClick={() => applyHeaderModePreset(preset)}>
                          Apply header mode
                        </Button>
                      </Stack>
                    </Paper>
                  </Grid>
                ))}
              </Grid>
            </Stack>
          </BuilderSectionAccordion>

          <BuilderSectionAccordion
            title="Sticky CTA"
            tooltip="Show a compact call-to-action button after the visitor scrolls down."
          >
            <FormControlLabel
              control={
                <Switch
                  checked={Boolean(header.scroll_cta_enabled)}
                  onChange={(_, checked) =>
                    updateHeader({ scroll_cta_enabled: checked })
                  }
                />
              }
              label="Show sticky CTA after scrolling"
            />
            <TextField
              size="small"
              label="CTA label"
              value={header.scroll_cta_label || ""}
              onChange={(e) => updateHeader({ scroll_cta_label: e.target.value })}
              disabled={!header.scroll_cta_enabled}
            />
            <TextField
              size="small"
              label="CTA link"
              value={header.scroll_cta_href || ""}
              onChange={(e) => updateHeader({ scroll_cta_href: e.target.value })}
              placeholder="?page=booking"
              disabled={!header.scroll_cta_enabled}
            />
            <Stack spacing={1}>
              <Typography variant="caption" color="text.secondary">
                CTA appears after this many pixels of scrolling
              </Typography>
              <Slider
                size="small"
                min={0}
                max={400}
                value={header.scroll_cta_after ?? 120}
                valueLabelDisplay="auto"
                disabled={!header.scroll_cta_enabled}
                onChange={(_, val) =>
                  typeof val === "number" &&
                  updateHeader({ scroll_cta_after: clampValue(val, 0, 400) })
                }
              />
            </Stack>
          </BuilderSectionAccordion>

          <BuilderSectionAccordion
            title="Branding & Colors"
            tooltip="Manage the header logo, brand text, width mode, and color states for top and scrolled views."
          >
            <LogoPicker
              label="Header logo"
              asset={header.logo_asset}
              onUpload={(file) => uploadLogo(file, "header")}
              onClear={() =>
                updateHeader({ logo_asset_id: null, logo_asset: null })
              }
              uploading={uploading}
              disabled={!companyId}
            />
            <TextField
              label="Header text"
              size="small"
              value={header.text || ""}
              onChange={(e) => updateHeader({ text: e.target.value })}
              helperText="Used for brand headline."
            />
            <TextField
              label="Header subtitle"
              size="small"
              value={header.tagline || ""}
              onChange={(e) => updateHeader({ tagline: e.target.value })}
              helperText="Optional small line under the brand name for compatible website styles."
            />
            <TextField
              label="Utility bar left text"
              size="small"
              value={header.utility_left_text || ""}
              onChange={(e) => updateHeader({ utility_left_text: e.target.value })}
              helperText="Shown in template utility strips when supported. Leave blank to hide."
            />
            <TextField
              label="Utility bar right text"
              size="small"
              value={header.utility_right_text || ""}
              onChange={(e) => updateHeader({ utility_right_text: e.target.value })}
              helperText="Shown on the right side of template utility strips when supported."
            />
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
              <FormControlLabel
                control={
                  <Switch
                    checked={header.show_brand_text !== false}
                    onChange={(_, checked) =>
                      updateHeader({ show_brand_text: checked })
                    }
                  />
                }
                label="Show brand text"
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={Boolean(header.full_width)}
                    onChange={(_, checked) =>
                      updateHeader({ full_width: checked })
                    }
                  />
                }
                label="Edge-to-edge header"
              />
              <Button
                size="small"
                onClick={() => updateHeader({ text: "" })}
                disabled={!header.text}
              >
                Clear text
              </Button>
            </Stack>
            <ColorTokenInput
              label="Header background"
              value={header.bg || themeOverrides.header?.background}
              onChange={(val) => updateHeader({ bg: val })}
            />
            <ColorTokenInput
              label="Header text color"
              value={header.text_color || themeOverrides.header?.text}
              onChange={(val) => updateHeader({ text_color: val })}
            />
            <ColorOpacityInput
              label="Transparent top background"
              value={header.transparent_bg || "rgba(255,255,255,0.18)"}
              onChange={(val) => updateHeader({ transparent_bg: val })}
              helperText="Pick a normal color, then use the transparency slider. Used only when transparent top mode is enabled."
              defaultOpacity={0.18}
            />
            <ColorOpacityInput
              label="Scrolled header background"
              value={header.scrolled_bg || ""}
              onChange={(val) => updateHeader({ scrolled_bg: val })}
              helperText="Pick the scrolled header color and use the transparency slider. Reset to reuse the main header background."
              defaultOpacity={0.72}
              emptyActionLabel="Use main header"
              onEmptyAction={() => updateHeader({ scrolled_bg: "" })}
            />
            <ColorTokenInput
              label="Scrolled header text color"
              value={header.scrolled_text_color || ""}
              onChange={(val) => updateHeader({ scrolled_text_color: val })}
              helperText="Leave empty to reuse the main header text color."
            />
          </BuilderSectionAccordion>

          <BuilderSectionAccordion
            title="Navigation"
            tooltip="Choose whether the menu follows Pages or uses a manual list, then set logo and menu alignment."
          >
            <Stack spacing={1}>
              <Typography variant="subtitle2">Navigation source</Typography>
              <ToggleButtonGroup
                size="small"
                exclusive
                color="primary"
                value={menuSource}
                onChange={(_, val) => val && updateNavOverrides({ menu_source: val })}
              >
                <ToggleButton value="pages">Page-driven</ToggleButton>
                <ToggleButton value="manual">Manual list</ToggleButton>
              </ToggleButtonGroup>
              <Typography variant="body2" color="text.secondary">
                {menuSource === "pages"
                  ? "Menu follows Pages (show in menu + order)."
                  : "Use a custom list when you need external or special links."}
              </Typography>
            </Stack>
            {menuSource === "pages" ? (
              <PageDrivenMenuPreview
                items={derivedPageNav}
                onEditPages={onRequestPagesJump}
                manualCount={manualNavCount}
                onClearManual={manualNavCount ? handleClearManualNav : undefined}
              />
            ) : (
              <LinkListEditor
                title="Navigation links"
                items={header.nav_items}
                onChange={(items) => updateHeader({ nav_items: items })}
                addLabel="Add nav item"
                max={MAX_NAV_ITEMS}
                helperText="Supports up to 10 items."
              />
            )}
            <AlignmentSelector
              label="Logo alignment"
              value={header.logo_alignment}
              onChange={(val) => updateHeader({ logo_alignment: val })}
            />
            <AlignmentSelector
              label="Navigation alignment"
              value={header.nav_alignment}
              onChange={(val) => updateHeader({ nav_alignment: val })}
            />
          </BuilderSectionAccordion>

          <BuilderSectionAccordion
            title="Social Links"
            tooltip="Manage header social icons, where they appear, and how they align with the menu."
          >
            <Alert severity="info" variant="outlined">
              These settings remain for the Classic public layout. Next.js themes use the Footer Social links and placement setting below.
            </Alert>
            <SocialLinksEditor
              title="Header social links"
              items={header.social_links}
              onChange={(items) => updateHeader({ social_links: items })}
            />
            <AlignmentSelector
              label="Social icon alignment"
              value={header.social_alignment}
              onChange={(val) => updateHeader({ social_alignment: val })}
            />
            <Stack spacing={0.5}>
              <Typography variant="subtitle2">Social icon position</Typography>
              <ToggleButtonGroup
                size="small"
                exclusive
                value={header.social_position || "inline"}
                onChange={(_, val) => val && updateHeader({ social_position: val })}
              >
                {SOCIAL_POSITION_OPTIONS.map((opt) => (
                  <ToggleButton key={opt.value} value={opt.value}>
                    {opt.label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Stack>
          </BuilderSectionAccordion>

          <BuilderSectionAccordion
            title="Preview"
            tooltip="See how the current header configuration will look before publishing."
          >
            <HeaderPreview
              header={header}
              theme={themeOverrides}
              onLogoDragStart={startLogoDrag}
              companySlug={previewBrandSlug}
            />
          </BuilderSectionAccordion>
        </CardContent>
      </Card>

      <Card variant="outlined">
        <CardHeader
          title="Theme tokens"
          subheader="Tune brand color, radius, and header/footer palettes."
        />
        <CardContent sx={{ display: "grid", gap: 3 }}>
          <ColorTokenInput
            label="Brand color"
            value={themeOverrides.brandColor || defaultThemeOverrides.brandColor || "#6366f1"}
            onChange={(val) => updateThemeOverrides({ brandColor: val })}
          />
          <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
            <ColorTokenInput
              label="Header background token"
              value={themeOverrides.header?.background || ""}
              onChange={(val) =>
                updateThemeOverrides({
                  header: { ...(themeOverrides.header || {}), background: val },
                })
              }
            />
            <ColorTokenInput
              label="Header text token"
              value={themeOverrides.header?.text || ""}
              onChange={(val) =>
                updateThemeOverrides({
                  header: { ...(themeOverrides.header || {}), text: val },
                })
              }
            />
          </Stack>
          <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
            <ColorTokenInput
              label="Footer background token"
              value={themeOverrides.footer?.background || ""}
              onChange={(val) =>
                updateThemeOverrides({
                  footer: { ...(themeOverrides.footer || {}), background: val },
                })
              }
            />
            <ColorTokenInput
              label="Footer text token"
              value={themeOverrides.footer?.text || ""}
              onChange={(val) =>
                updateThemeOverrides({
                  footer: { ...(themeOverrides.footer || {}), text: val },
                })
              }
            />
          </Stack>
          <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
            <TextField
              size="small"
              type="number"
              label="Border radius"
              value={themeOverrides.radius ?? 20}
              onChange={(e) =>
                updateThemeOverrides({
                  radius: Number(e.target.value || 0),
                })
              }
            />
            <FormControl size="small">
              <InputLabel>Shadow</InputLabel>
              <Select
                label="Shadow"
                value={themeOverrides.shadow || "md"}
                onChange={(e) =>
                  updateThemeOverrides({
                    shadow: e.target.value,
                  })
                }
              >
                <MenuItem value="none">None</MenuItem>
                <MenuItem value="sm">Small</MenuItem>
                <MenuItem value="md">Medium</MenuItem>
                <MenuItem value="lg">Large</MenuItem>
              </Select>
            </FormControl>
          </Stack>
        </CardContent>
      </Card>

      <Card variant="outlined">
        <CardHeader
          title="Footer"
          subheader="Columns, legal links, and social profiles."
        />
        <CardContent sx={{ display: "grid", gap: 2 }}>
          <BuilderSectionAccordion
            title="Footer Style"
            tooltip="Apply a ready-made footer palette that matches your site direction."
          >
            <Stack spacing={1}>
              <Typography variant="subtitle2">Footer style presets</Typography>
              <Typography variant="caption" color="text.secondary">
                Apply a ready-made footer palette that matches the current theme direction.
              </Typography>
              <Grid container spacing={1}>
                {FOOTER_STYLE_PRESETS.map((preset) => (
                  <Grid item xs={12} sm={6} key={preset.key}>
                    <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2, borderColor: "divider" }}>
                      <Stack spacing={1}>
                        <FooterStylePreview preset={preset} />
                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                          {preset.label}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {preset.description}
                        </Typography>
                        <Button size="small" variant="outlined" onClick={() => applyFooterStylePreset(preset)}>
                          Apply footer style
                        </Button>
                      </Stack>
                    </Paper>
                  </Grid>
                ))}
              </Grid>
            </Stack>
          </BuilderSectionAccordion>

          <BuilderSectionAccordion
            title="Footer Branding & Colors"
            tooltip="Manage the footer logo, summary text, and color palette."
          >
            <LogoPicker
              label="Footer logo"
              asset={footer.logo_asset}
              onUpload={(file) => uploadLogo(file, "footer")}
              onClear={() =>
                updateFooter({ logo_asset_id: null, logo_asset: null })
              }
              uploading={uploading}
              disabled={!companyId}
            />
            <Stack spacing={1}>
              <Typography variant="subtitle2">Footer logo size</Typography>
              <Slider
                size="small"
                min={LOGO_WIDTH_MIN}
                max={LOGO_WIDTH_MAX}
                value={footer.logo_width ?? 160}
                valueLabelDisplay="auto"
                onChange={(_, val) =>
                  typeof val === "number" &&
                  updateFooter({
                    logo_width: clampValue(val, LOGO_WIDTH_MIN, LOGO_WIDTH_MAX),
                  })
                }
              />
              <TextField
                size="small"
                type="number"
                label="Footer logo width (px)"
                value={Math.round(footer.logo_width ?? 160)}
                onChange={(e) =>
                  updateFooter({
                    logo_width: clampValue(
                      e.target.value,
                      LOGO_WIDTH_MIN,
                      LOGO_WIDTH_MAX
                    ),
                  })
                }
              />
            </Stack>
            <ColorTokenInput
              label="Footer background"
              value={footer.bg || themeOverrides.footer?.background}
              onChange={(val) => updateFooter({ bg: val })}
            />
            <ColorTokenInput
              label="Footer text colour"
              value={footer.text_color || ""}
              onChange={(val) => updateFooter({ text_color: val })}
            />
            <ColorTokenInput
              label="Footer link colour"
              value={footer.link_color || ""}
              onChange={(val) => updateFooter({ link_color: val })}
            />
            <TextField
              size="small"
              multiline
              minRows={2}
              fullWidth
              label="Footer summary"
              value={footer.text || ""}
              onChange={(e) => updateFooter({ text: e.target.value })}
            />
          </BuilderSectionAccordion>

          <BuilderSectionAccordion
            title="Footer Links"
            tooltip="Edit footer columns and legal links shown at the bottom of the site."
          >
            <ColumnsEditor
              columns={footer.columns}
              onChange={(cols) => updateFooter({ columns: cols })}
            />
            <Stack direction="row" spacing={1} flexWrap="wrap">
              <Button
                size="small"
                onClick={() => updateFooter({ columns: cloneFooterColumns() })}
              >
                Insert default columns
              </Button>
              <Button
                size="small"
                onClick={() => updateFooter({ legal_links: cloneLegalLinks() })}
              >
                Insert legal links
              </Button>
            </Stack>
            <LinkListEditor
              title="Legal links"
              items={footer.legal_links}
              onChange={(links) => updateFooter({ legal_links: links })}
              addLabel="Add legal link"
              max={MAX_LEGAL_LINKS}
            />
          </BuilderSectionAccordion>

          <BuilderSectionAccordion
            title="Footer Social"
            tooltip="Manage the footer social links displayed near the bottom of the website."
          >
            <SocialPlacementSelector
              value={footer.social_placement}
              onChange={(social_placement) => updateFooter({ social_placement })}
            />
            <SocialLinksEditor
              title="Footer social links"
              items={footer.social_links}
              onChange={(items) => updateFooter({ social_links: items })}
            />
          </BuilderSectionAccordion>

          <BuilderSectionAccordion
            title="Footer Copyright"
            tooltip="Control the copyright line and its text tokens."
          >
            <Stack spacing={1}>
              <FormControlLabel
                control={
                  <Switch
                    checked={footer.show_copyright !== false}
                    onChange={(_, val) => updateFooter({ show_copyright: val })}
                  />
                }
                label="Show copyright line"
              />
              {footer.show_copyright !== false && (
                <Stack direction={{ xs: "column", md: "row" }} spacing={1} alignItems="center">
                  <TextField
                    size="small"
                    fullWidth
                    label="Copyright text"
                    helperText="Use {{year}}, {{company}}, and {{siteTitle}} tokens"
                    value={footer.copyright_text || ""}
                    onChange={(e) => updateFooter({ copyright_text: e.target.value })}
                  />
                  <Button
                    size="small"
                    onClick={() => updateFooter({ copyright_text: DEFAULT_COPYRIGHT_TEXT })}
                  >
                    Reset
                  </Button>
                </Stack>
              )}
            </Stack>
          </BuilderSectionAccordion>

          <BuilderSectionAccordion
            title="Preview"
            tooltip="See how the footer will look before publishing."
          >
            <FooterPreview footer={footer} theme={themeOverrides} companySlug={companySlug} companyName={companyName} siteTitle={siteTitle} resolvedContact={resolvedContact} />
          </BuilderSectionAccordion>
        </CardContent>
      </Card>

      {uploadErr && <ErrorHelper message={uploadErr} />}
      {error && <ErrorHelper message={error} />}
      {message && (
        <Alert severity="success" sx={{ mt: 1 }}>
          {message}
        </Alert>
      )}
      {validationErrors.length > 0 && (
        <Alert severity="warning" sx={{ mt: 1 }}>
          {validationErrors.map((msg) => (
            <div key={msg}>{msg}</div>
          ))}
        </Alert>
      )}
      <Box sx={{ height: 80 }} />

      {floatingSaveVisible && (
        <Portal>
          <Box
            sx={{
              position: "fixed",
              zIndex: (theme) => theme.zIndex.tooltip + 1,
              pointerEvents: "none",
              ...(floatingSavePlacement === "top-left"
                ? {
                    top: { xs: 96, md: 104 },
                    left: { xs: 16, md: 32 },
                  }
                : floatingSavePlacement === "top-right"
                ? {
                    top: { xs: 96, md: 104 },
                    right: { xs: 16, md: 32 },
                  }
                : floatingSavePlacement === "bottom-left"
                ? {
                    bottom: { xs: 88, md: 48 },
                    left: { xs: 16, md: 32 },
                  }
                : {
                    bottom: { xs: 88, md: 48 },
                    right: { xs: 16, md: 40 },
                  }),
            }}
          >
            <Paper
              elevation={6}
              sx={{
                px: 2,
                py: 1,
                borderRadius: 999,
                display: "flex",
                alignItems: "center",
                gap: 1.5,
                pointerEvents: "auto",
                boxShadow: "0 10px 25px rgba(15,23,42,0.2)",
                backdropFilter: "blur(12px)",
                backgroundColor: (theme) =>
                  theme.palette.mode === "dark"
                    ? theme.palette.background.paper
                    : theme.palette.background.default,
              }}
            >
              <Typography
                variant="body2"
                sx={{ display: { xs: "none", md: "block" }, fontWeight: 600 }}
              >
                {saving ? "Saving…" : "Save branding draft"}
              </Typography>
              <Button
                variant="contained"
                disabled={saving || uploading}
                onClick={handleSave}
              >
                {saving ? "Saving…" : "Save now"}
              </Button>
            </Paper>
          </Box>
        </Portal>
      )}
    </Stack>
  );
}
