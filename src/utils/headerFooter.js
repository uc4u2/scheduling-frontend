// src/utils/headerFooter.js
import { DEFAULT_COPYRIGHT_TEXT } from "./footerDefaults";
export const SOCIAL_ICON_OPTIONS = [
  { value: "psychologytoday", label: "Psychology Today" },
  { value: "directory", label: "Professional directory" },
  { value: "instagram", label: "Instagram" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "facebook", label: "Facebook" },
  { value: "youtube", label: "YouTube" },
  { value: "tiktok", label: "TikTok" },
  { value: "twitter", label: "Twitter / X" },
  { value: "threads", label: "Threads" },
  { value: "pinterest", label: "Pinterest" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "telegram", label: "Telegram" },
  { value: "wechat", label: "WeChat" },
  { value: "snapchat", label: "Snapchat" },
  { value: "discord", label: "Discord" },
  { value: "slack", label: "Slack" },
  { value: "messenger", label: "Messenger" },
  { value: "line", label: "LINE" },
  { value: "reddit", label: "Reddit" },
  { value: "github", label: "GitHub" },
  { value: "medium", label: "Medium" },
  { value: "vimeo", label: "Vimeo" },
  { value: "rss", label: "RSS" },
];

export const SOCIAL_PLACEMENT_OPTIONS = [
  { value: "footer", label: "Footer only" },
  { value: "header", label: "Header only" },
  { value: "both", label: "Header and footer" },
  { value: "hidden", label: "Hidden" },
];

const clampNumber = (value, min, max, fallback) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  let clamped = num;
  if (typeof min === "number") clamped = Math.max(min, clamped);
  if (typeof max === "number") clamped = Math.min(max, clamped);
  return clamped;
};

const alignChoice = (value, fallback = "left") => {
  const allowed = new Set([
    "far-left",
    "left",
    "center",
    "right",
    "far-right",
  ]);
  if (typeof value === "string") {
    const candidate = value.trim().toLowerCase();
    if (allowed.has(candidate)) return candidate;
  }
  return fallback;
};

const socialPositionChoice = (value, fallback = "inline") => {
  const allowed = new Set(["inline", "above", "below", "after"]);
  if (typeof value === "string") {
    const candidate = value.trim().toLowerCase();
    if (allowed.has(candidate)) return candidate;
  }
  return fallback;
};

const socialPlacementChoice = (value, fallback = "footer") => {
  const allowed = new Set(["footer", "header", "both", "hidden"]);
  if (typeof value === "string") {
    const candidate = value.trim().toLowerCase();
    if (allowed.has(candidate)) return candidate;
  }
  return fallback;
};

const cleanLinks = (items = [], limit = 8) =>
  (Array.isArray(items) ? items : [])
    .map((item) => ({
      label: (item?.label || "").trim(),
      href: normalizeLegacyHref(item?.href || ""),
    }))
    .filter((item) => item.label || item.href)
    .slice(0, limit);

const cleanSocial = (items = [], limit = 8) =>
  (Array.isArray(items) ? items : [])
    .map((item) => ({
      icon: (item?.icon || "").toLowerCase().trim(),
      href: (item?.href || "").trim(),
      label: (item?.label || "").trim(),
    }))
    .filter((item) => item.icon && item.href)
    .slice(0, limit);

const cleanColumns = (columns = [], columnLimit = 4, linksLimit = 6) =>
  (Array.isArray(columns) ? columns : [])
    .map((col) => ({
      title: (col?.title || "").trim(),
      links: cleanLinks(col?.links || [], linksLimit),
    }))
    .filter((col) => col.title || col.links.length)
    .slice(0, columnLimit);

export const defaultHeaderConfig = () => ({
  logo_asset_id: null,
  logo_asset: null,
  layout: "simple",
  sticky: true,
  overlay_hero: false,
  transparent_on_top: false,
  transparent_bg: "",
  scrolled_bg: "",
  scrolled_text_color: "",
  scrolled_shadow: true,
  scroll_threshold: 64,
  scroll_cta_enabled: false,
  scroll_cta_label: "",
  scroll_cta_href: "",
  scroll_cta_after: 120,
  full_width: true,
  bg: "",
  text_color: "",
  text: "",
  tagline: "",
  utility_left_text: "",
  utility_right_text: "",
  nav_items: [],
  social_links: [],
  logo_width: 140,
  logo_height: null,
  logo_alignment: "left",
  nav_alignment: "right",
  social_alignment: "right",
  social_position: "inline",
  padding_y: 20,
  show_brand_text: true,
});

export const defaultFooterConfig = () => ({
  logo_asset_id: null,
  logo_asset: null,
  logo_width: 160,
  bg: "",
  text_color: "",
  link_color: "",
  text: "",
  columns: [],
  show_navigation: true,
  legal_links: [],
  social_links: [],
  social_placement: "footer",
  show_contact_card: true,
  show_public_email: true,
  contact_email: null,
  show_phone: true,
  show_address: true,
  contact_eyebrow: "",
  contact_introduction: "",
  contact_cta_label: "",
  contact_cta_href: "",
  show_copyright: true,
  copyright_text: DEFAULT_COPYRIGHT_TEXT,
});

export const normalizeHeaderConfig = (value, { preserveAssets = true } = {}) => {
  const base = defaultHeaderConfig();
  if (!value || typeof value !== "object") return base;
  return {
    ...base,
    ...value,
    logo_asset_id: value.logo_asset_id ?? base.logo_asset_id,
    logo_asset: preserveAssets ? value.logo_asset || null : null,
    layout: value.layout || base.layout,
    sticky: value.sticky !== undefined ? Boolean(value.sticky) : base.sticky,
    overlay_hero:
      value.overlay_hero === undefined
        ? base.overlay_hero
        : Boolean(value.overlay_hero),
    transparent_on_top:
      value.transparent_on_top === undefined
        ? base.transparent_on_top
        : Boolean(value.transparent_on_top),
    transparent_bg:
      typeof value.transparent_bg === "string" ? value.transparent_bg : base.transparent_bg,
    scrolled_bg:
      typeof value.scrolled_bg === "string" ? value.scrolled_bg : base.scrolled_bg,
    scrolled_text_color:
      typeof value.scrolled_text_color === "string"
        ? value.scrolled_text_color
        : base.scrolled_text_color,
    scrolled_shadow:
      value.scrolled_shadow === undefined
        ? base.scrolled_shadow
        : Boolean(value.scrolled_shadow),
    scroll_threshold: clampNumber(value.scroll_threshold, 0, 400, base.scroll_threshold),
    scroll_cta_enabled:
      value.scroll_cta_enabled === undefined
        ? base.scroll_cta_enabled
        : Boolean(value.scroll_cta_enabled),
    scroll_cta_label:
      typeof value.scroll_cta_label === "string"
        ? value.scroll_cta_label
        : base.scroll_cta_label,
    scroll_cta_href:
      typeof value.scroll_cta_href === "string"
        ? normalizeLegacyHref(value.scroll_cta_href)
        : base.scroll_cta_href,
    scroll_cta_after: clampNumber(value.scroll_cta_after, 0, 600, base.scroll_cta_after),
    bg: value.bg ?? base.bg,
    text_color: value.text_color ?? base.text_color,
    text: value.text ?? base.text,
    tagline:
      typeof value.tagline === "string"
        ? value.tagline
        : base.tagline,
    utility_left_text:
      typeof value.utility_left_text === "string"
        ? value.utility_left_text
        : base.utility_left_text,
    utility_right_text:
      typeof value.utility_right_text === "string"
        ? value.utility_right_text
        : base.utility_right_text,
    nav_items: value.custom_navigation === true && Array.isArray(value.nav_items)
      ? value.nav_items.slice(0, 6).map(item => ({
          label: item.label || "",
          href: item.href || "",
          ...(Array.isArray(item.children) ? { children: item.children.slice(0, 6) } : {}),
        }))
      : cleanLinks(value.nav_items, 8),
    social_links: cleanSocial(value.social_links, 6),
    logo_width: clampNumber(value.logo_width, 40, 360, base.logo_width),
    logo_height: value.logo_height != null
      ? clampNumber(value.logo_height, 20, 200, base.logo_height)
      : base.logo_height,
    logo_alignment: alignChoice(value.logo_alignment, base.logo_alignment),
    nav_alignment: alignChoice(value.nav_alignment, base.nav_alignment),
    social_alignment: alignChoice(value.social_alignment, base.social_alignment),
    social_position: socialPositionChoice(value.social_position, base.social_position),
    padding_y: clampNumber(value.padding_y, 4, 160, base.padding_y),
    show_brand_text:
      value.show_brand_text === undefined
        ? base.show_brand_text
        : Boolean(value.show_brand_text),
    full_width:
      value.full_width === undefined
        ? base.full_width
        : Boolean(value.full_width),
  };
};

export const normalizeFooterConfig = (value, { preserveAssets = true } = {}) => {
  const base = defaultFooterConfig();
  if (!value || typeof value !== "object") return base;
  return {
    ...base,
    ...value,
    logo_asset_id: value.logo_asset_id ?? base.logo_asset_id,
    logo_asset: preserveAssets ? value.logo_asset || null : null,
    logo_width: clampNumber(value.logo_width, 40, 360, base.logo_width),
    bg: value.bg ?? base.bg,
    text_color: value.text_color ?? base.text_color,
    link_color: value.link_color ?? base.link_color,
    text: value.text ?? base.text,
    columns: cleanColumns(value.columns, 4, 6),
    show_navigation:
      value.show_navigation === undefined
        ? base.show_navigation
        : Boolean(value.show_navigation),
    legal_links: cleanLinks(value.legal_links, 6),
    social_links: cleanSocial(value.social_links, 6),
    social_placement: socialPlacementChoice(value.social_placement, base.social_placement),
    show_contact_card:
      value.show_contact_card === undefined
        ? base.show_contact_card
        : Boolean(value.show_contact_card),
    show_public_email:
      value.show_public_email === undefined
        ? base.show_public_email
        : Boolean(value.show_public_email),
    contact_email:
      typeof value.contact_email === "string"
        ? value.contact_email.trim()
        : base.contact_email,
    show_phone:
      value.show_phone === undefined
        ? base.show_phone
        : Boolean(value.show_phone),
    show_address:
      value.show_address === undefined
        ? base.show_address
        : Boolean(value.show_address),
    contact_eyebrow:
      typeof value.contact_eyebrow === "string"
        ? value.contact_eyebrow
        : base.contact_eyebrow,
    contact_introduction:
      typeof value.contact_introduction === "string"
        ? value.contact_introduction
        : base.contact_introduction,
    contact_cta_label:
      typeof value.contact_cta_label === "string"
        ? value.contact_cta_label
        : base.contact_cta_label,
    contact_cta_href:
      typeof value.contact_cta_href === "string"
        ? normalizeLegacyHref(value.contact_cta_href)
        : base.contact_cta_href,
    show_copyright:
      value.show_copyright === undefined
        ? base.show_copyright
        : Boolean(value.show_copyright),
    copyright_text:
      typeof value.copyright_text === "string"
        ? value.copyright_text
        : base.copyright_text,
  };
};

export const mergeHeaderFooterIntoSettings = (settings = {}, header, footer) => ({
  ...settings,
  header: normalizeHeaderConfig(header || settings.header || {}),
  footer: normalizeFooterConfig(footer || settings.footer || {}),
});
const LEGAL_PATH_MAP = {
  "/terms": "?page=terms",
  "/terms-of-service": "?page=terms",
  "/privacy": "?page=privacy",
  "/privacy-policy": "?page=privacy",
  "/policies": "?page=policies",
  "/policy": "?page=policies",
  "/cookies": "?page=cookies",
  "/cookie-policy": "?page=cookies",
};

const normalizeLegacyHref = (value) => {
  if (!value || typeof value !== "string") return value;
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./i, "").toLowerCase();
    if (host === "schedulaa.com") {
      const mapped = LEGAL_PATH_MAP[url.pathname.toLowerCase()];
      if (mapped) return mapped;
    }
  } catch (err) {
    const lower = trimmed.toLowerCase();
    const plain = LEGAL_PATH_MAP[lower];
    if (plain) return plain;
  }
  return trimmed;
};
