import { normalizeLoopbackBaseUrl } from "../../../utils/publicWebsite";

const configuredNextBaseUrl = process.env.REACT_APP_TENANT_WEB_NEXT_URL || "";

export const TENANT_WEB_NEXT_BASE_URL = normalizeLoopbackBaseUrl(configuredNextBaseUrl);
export const NEXTJS_THEME_PREVIEW_CONFIG_ERROR =
  "Next.js website preview service is not configured.";

export function hasConfiguredNextJsThemeBaseUrl() {
  return Boolean(TENANT_WEB_NEXT_BASE_URL);
}

function absolutizeThemePreview(path) {
  if (!path) return null;
  if (/^https?:\/\//i.test(String(path))) return String(path);
  if (String(path).startsWith("/")) {
    return String(path);
  }
  return `/${String(path).replace(/^\/+/, "")}`;
}

function resolveThemeCardPreview(previewAssets) {
  const explicitCard = absolutizeThemePreview(previewAssets?.card || null);
  if (explicitCard) return explicitCard;
  const desktop = absolutizeThemePreview(previewAssets?.desktop || null);
  if (desktop?.endsWith("-desktop.png")) {
    return desktop.replace(/-desktop\.png$/, "-card.webp");
  }
  return desktop;
}

// Signed preview tokens currently begin with a dot. Next normalizes that raw
// path segment away (`/preview/.token/services` becomes `/preview/services`).
// A stable route prefix keeps the dynamic segment non-dot-prefixed; the Next
// preview route removes it before using the signed token with the backend.
export function encodePreviewPathToken(token) {
  return `t-${encodeURIComponent(String(token || ""))}`;
}

export function buildWebsiteStyleChoices({
  catalog = null,
  status = null,
} = {}) {
  const currentContentPackKey = status?.current_content_pack_key || null;
  const compatibleThemes = Array.isArray(catalog?.compatible_visual_themes)
    ? catalog.compatible_visual_themes
    : [];

  const styles = [
    {
      key: "classic",
      version: 1,
      renderer_engine: "legacy-react",
      name: "Keep Current Classic Design",
      description: "Stay on the current React/MUI public website renderer and legacy template path.",
      selectable: true,
      currentContentPackKey,
    },
  ];

  compatibleThemes.forEach((theme) => {
    const key = String(theme?.key || "").trim();
    if (!key || key === "classic") return;
    if (theme?.renderer_engine !== "nextjs") return;
    if (theme?.approved_product_theme === false) return;
    if (theme?.status === "deprecated" || theme?.status === "hidden") return;
    if (theme?.hidden) return;
    styles.push({
      key,
      version: Number(theme.version || 1),
      renderer_engine: "nextjs",
      name: theme.label || key,
      description:
        theme.description ||
        `${theme.label || key} rendered through the standalone Next.js public renderer.`,
      selectable: true,
      beta: theme.status === "beta",
      badgeLabel:
        theme.status === "beta"
          ? "Beta"
          : null,
      previewAssets:
        typeof theme.preview_assets === "object" && theme.preview_assets
          ? {
              card: resolveThemeCardPreview(theme.preview_assets),
              desktop: absolutizeThemePreview(theme.preview_assets.desktop || null),
              mobile: absolutizeThemePreview(theme.preview_assets.mobile || null),
            }
          : {},
      recommended: Boolean(theme.recommended_for_profession),
      recommendedProfessions: Array.isArray(theme.recommended_professions)
        ? theme.recommended_professions
        : [],
      recommendedProfessionLabels: Array.isArray(theme.recommended_profession_labels)
        ? theme.recommended_profession_labels
        : [],
      designTags: Array.isArray(theme.design_tags) ? theme.design_tags : [],
      sourceFamily: theme.source_family || null,
      starterMediaPolicy: theme.starter_media_policy || null,
      supportedPages: Array.isArray(theme.supported_pages) ? theme.supported_pages : [],
      supportedSemanticModules: Array.isArray(theme.supported_semantic_modules)
        ? theme.supported_semantic_modules
        : [],
      readiness: theme.readiness || null,
      approvedProductTheme: theme.approved_product_theme !== false,
      currentContentPackKey,
      starterContentPackKey: theme.starter_content_pack_key || currentContentPackKey || null,
    });
  });

  return styles;
}

const PREVIEW_PAGE_DEFINITIONS = {
  home: { key: "home", label: "Home", path: [] },
  about: { key: "about", label: "About", path: ["about"] },
  services: { key: "services", label: "Services", path: ["services"] },
  maintenance: { key: "maintenance", label: "Maintenance", path: ["maintenance"] },
  "service-areas": { key: "service-areas", label: "Service Areas", path: ["service-areas"] },
  "get-involved": { key: "get-involved", label: "Get Involved", path: ["get-involved"] },
  events: { key: "events", label: "Events", path: ["events"] },
  reviews: { key: "reviews", label: "Reviews", path: ["reviews"] },
  contact: { key: "contact", label: "Contact", path: ["contact"] },
  gallery: { key: "gallery", label: "Gallery / Work", path: ["projects"] },
  products: { key: "products", label: "Products", path: ["products"] },
  jobs: { key: "jobs", label: "Jobs", path: ["jobs"] },
};

export function buildWebsiteStylePreviewPages(supportedPages = []) {
  const supported = new Set(
    (Array.isArray(supportedPages) ? supportedPages : [])
      .map((page) => String(page || "").trim().toLowerCase())
      .filter(Boolean)
  );
  supported.add("home");

  return Object.values(PREVIEW_PAGE_DEFINITIONS)
    .filter((page) => supported.has(page.key))
    .map((page) => ({ ...page, path: [...page.path] }));
}

export function isNextJsStyle(style) {
  return style?.renderer_engine === "nextjs";
}

/**
 * Every approved Next renderer consumes the same backend-owned directory
 * records. The Builder therefore needs the persisted directory pages for any
 * selected Next theme, not only for the theme used during the initial rollout.
 */
export function shouldProvisionNextPublicBuilderPages(themeKey) {
  const key = String(themeKey || "").trim().toLowerCase();
  // These themes ship complete, intentionally concise six-route starters.
  // Reopening the Builder must not append generic commerce, testimonial,
  // jobs, blog, or location pages to their authored sitemaps.
  if (["quiet-harbor", "touchline-club", "eldora-dark", "aerogrid-hvac", "aurelia"].includes(key)) return false;
  return Boolean(key);
}

export function sitePublicationLabel(settings, published = "Published", privateSite = "Private site") {
  if (settings?.is_live === false) return privateSite;
  if (settings?.is_live !== true) return null;
  const stamp = settings.last_published_at;
  if (!stamp) return published;
  const date = new Date(/T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(stamp) ? stamp : stamp + "Z");
  return Number.isNaN(date.getTime()) ? published : `${published} ${date.toLocaleString()}`;
}

export function pagePublicationState(page, { siteLive, liveUrl, dirty, pending }) {
  const unpublished = siteLive !== true || page?.published === false;
  return {
    unpublished,
    showLivePage: !unpublished && Boolean(liveUrl),
    showUnpublishSite: !unpublished,
    matchesPublished: !unpublished && !dirty && !pending,
  };
}

export function buildNextJsPreviewUrl({ token, pagePath = [] }) {
  if (!hasConfiguredNextJsThemeBaseUrl()) {
    throw new Error(NEXTJS_THEME_PREVIEW_CONFIG_ERROR);
  }
  const cleanPath = Array.isArray(pagePath)
    ? pagePath.filter(Boolean).map((item) => String(item).replace(/^\/+|\/+$/g, ""))
    : [];
  const suffix = cleanPath.length ? `/${cleanPath.join("/")}` : "";
  return `${TENANT_WEB_NEXT_BASE_URL}/preview/${encodePreviewPathToken(token)}${suffix}`;
}
