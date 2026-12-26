// src/pages/client/ServiceList.js
import React, { useEffect, useMemo, useRef, useState } from "react";
import { api, publicSite } from "../../utils/api";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import {
  Container,
  Grid,
  Card,
  CardContent,
  CardActions,
  Button,
  Typography,
  CircularProgress,
  Alert,
  Box,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
  Stack,
  Tooltip,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import CloseIcon from "@mui/icons-material/Close";
import FullscreenIcon from "@mui/icons-material/Fullscreen";
import FullscreenExitIcon from "@mui/icons-material/FullscreenExit";
import { useEmbedConfig } from "../../embed";
import PublicPageShell, { usePublicSite } from "./PublicPageShell";
import { clampWebsiteRadius } from "../../utils/websiteRadius";
import { getTenantHostMode } from "../../utils/tenant";
import { addPackageToCart, CartErrorCodes } from "../../utils/cart";
import PublicCatalogFilters, { UNCATEGORIZED_VALUE } from "../../components/public/PublicCatalogFilters";
import { toWebsiteRadiusPx } from "../../utils/websiteRadius";
import { normalizeTransactionalReturnPath, TRANSACTIONAL_NAVIGATE_MESSAGE } from "../../utils/transactionalFrameBridge";

const isPlainObject = (val) => !!val && typeof val === "object" && !Array.isArray(val);

const cloneStyle = (val) => {
  if (!isPlainObject(val)) return null;
  try {
    return JSON.parse(JSON.stringify(val));
  } catch {
    return { ...val };
  }
};

const extractPageStyleProps = (page) => {
  if (!page) return null;
  const sections = Array.isArray(page?.content?.sections) ? page.content.sections : [];
  const section = sections.find((s) => s?.type === "pageStyle");
  if (section?.props && isPlainObject(section.props)) {
    const copy = cloneStyle(section.props);
    if (copy && Object.keys(copy).length) return copy;
  }
  const meta = cloneStyle(page?.content?.meta?.pageStyle);
  if (meta && Object.keys(meta).length) return meta;
  return null;
};

const clamp01 = (n) => {
  const num = Number(n);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(1, num));
};

const hexToRgba = (hex, alpha = 1) => {
  if (!hex) return undefined;
  let h = String(hex).replace("#", "").trim();
  if (!h) return undefined;
  if (h.length === 3) {
    h = h.split("").map((c) => c + c).join("");
  } else if (h.length === 4) {
    alpha = parseInt(h[3] + h[3], 16) / 255;
    h = h.slice(0, 3).split("").map((c) => c + c).join("");
  } else if (h.length === 8) {
    alpha = parseInt(h.slice(6, 8), 16) / 255;
    h = h.slice(0, 6);
  }
  if (h.length !== 6) return undefined;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${clamp01(alpha)})`;
};

const overlayColor = (color, opacity) => {
  if (!color) return null;
  const alpha = clamp01(opacity ?? 0);
  if (alpha <= 0) return null;
  const trimmed = String(color).trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("#")) {
    return hexToRgba(trimmed, alpha);
  }
  return trimmed;
};

const getSiteDefaultPageStyle = (site) => {
  if (!site) return null;
  const candidates = [
    site?.settings?.settings?.page_style_default,
    site?.settings?.page_style_default,
    site?.settings?.settings?.pageStyleDefault,
    site?.settings?.pageStyleDefault,
  ];
  for (const candidate of candidates) {
    const copy = cloneStyle(candidate);
    if (copy && Object.keys(copy).length) return copy;
  }
  return null;
};

const resolveServicePageStyle = (context) => {
  if (!context) return null;
  const pages = Array.isArray(context.pages) ? context.pages : [];
  const site = context.site || null;
  const target = pages.find(
    (p) => String(p?.slug || "").toLowerCase() === "services-classic"
  );
  const home = pages.find((p) => p?.is_homepage) || pages[0] || null;

  const candidates = [
    extractPageStyleProps(target),
    extractPageStyleProps(home),
    getSiteDefaultPageStyle(site),
  ];

  for (const candidate of candidates) {
    if (candidate && Object.keys(candidate).length) return candidate;
  }
  return null;
};

const resolveServicePageMeta = (context) => {
  if (!context) return {};
  const pages = Array.isArray(context.pages) ? context.pages : [];
  const target = pages.find(
    (p) => String(p?.slug || "").toLowerCase() === "services-classic"
  );
  const meta = target?.content?.meta || {};
  return meta && typeof meta === "object" ? meta : {};
};

const toPx = (val) => (val === 0 || Number.isFinite(val) ? `${val}px` : undefined);

const pageStyleToCssVars = (style) => {
  if (!style) return {};
  const vars = {};
  const assign = (key, value) => {
    if (value !== undefined && value !== null && value !== "") {
      vars[key] = value;
    }
  };
  assign("--page-heading-color", style.headingColor);
  assign("--page-body-color", style.bodyColor);
  assign("--page-link-color", style.linkColor);
  assign("--page-heading-font", style.headingFont);
  assign("--page-body-font", style.bodyFont);
  assign("--page-hero-heading-shadow", style.heroHeadingShadow);
  assign("--page-body-bg", style.backgroundColor);
  assign("--page-card-bg", style.cardBg || style.cardColor);
  assign("--page-card-radius", toWebsiteRadiusPx(style.cardRadius));
  assign("--page-card-shadow", style.cardShadow);
  assign("--page-card-blur", toPx(style.cardBlur));
  assign("--page-btn-bg", style.btnBg);
  assign("--page-btn-color", style.btnColor);
  assign("--page-btn-radius", toWebsiteRadiusPx(style.btnRadius));
  return vars;
};

const pageStyleToBackgroundSx = (style) => {
  if (!style) return {};
  const sx = {};
  if (style.backgroundColor) sx.backgroundColor = style.backgroundColor;
  if (style.bodyColor) sx.color = style.bodyColor;
  const overlay = overlayColor(style.overlayColor, style.overlayOpacity);
  if (style.backgroundImage) {
    const layers = [];
    if (overlay) layers.push(`linear-gradient(${overlay}, ${overlay})`);
    layers.push(`url(${style.backgroundImage})`);
    sx.backgroundImage = layers.join(", ");
  } else if (overlay) {
    sx.backgroundImage = `linear-gradient(${overlay}, ${overlay})`;
  }
  if (style.backgroundRepeat) sx.backgroundRepeat = style.backgroundRepeat;
  if (style.backgroundSize) sx.backgroundSize = style.backgroundSize;
  if (style.backgroundPosition) sx.backgroundPosition = style.backgroundPosition;
  if (style.backgroundAttachment) sx.backgroundAttachment = style.backgroundAttachment;
  return sx;
};

const ServiceListContent = ({ effectiveSlug, isModalView, disableModal, origin, pageStyleOverride, headingOverride }) => {
  const isCustomDomain = getTenantHostMode() === "custom";
  const basePath = useMemo(() => (isCustomDomain ? "" : `/${effectiveSlug}`), [isCustomDomain, effectiveSlug]);
  const navigate = useNavigate();
  const theme = useTheme();
  const isMdDown = useMediaQuery(theme.breakpoints.down("md"));
  const embedCfg = useEmbedConfig();
  const siteContext = usePublicSite();
  const pageStyle = useMemo(
    () => pageStyleOverride || resolveServicePageStyle(siteContext),
    [pageStyleOverride, siteContext]
  );
  const serviceMeta = useMemo(
    () => resolveServicePageMeta(siteContext),
    [siteContext]
  );
  const serviceHeading = useMemo(() => {
    const override = String(headingOverride || "").trim();
    if (override) return override;
    return (
      String(
        serviceMeta.servicesHeading ||
          serviceMeta.services_heading ||
          serviceMeta.servicesTitle ||
          serviceMeta.services_title ||
          ""
      ).trim() || "Available Services"
    );
  }, [serviceMeta, headingOverride]);
  const embedSuffix = useMemo(() => {
    try {
      const qs = new URLSearchParams(window.location.search || "");
      const keys = ["embed", "mode", "dialog", "primary", "text"];
      const entries = keys
        .map((key) => {
          const val = qs.get(key);
          return val ? [key, val] : null;
        })
        .filter(Boolean);
      if (!entries.length) return "";
      const next = new URLSearchParams();
      entries.forEach(([key, val]) => next.set(key, val));
      const query = next.toString();
      return query ? `?${query}` : "";
    } catch {
      return "";
    }
  }, []);
  const cssVarStyle = useMemo(() => {
    const vars = pageStyleToCssVars(pageStyle);
    return Object.keys(vars).length ? vars : undefined;
  }, [pageStyle]);
  const backgroundSx = useMemo(
    () => pageStyleToBackgroundSx(pageStyle),
    [pageStyle]
  );

  const buttonShadowHoverVar = "var(--page-btn-shadow-hover, 0 20px 40px rgba(15,23,42,0.2))";
  const catalogCardSx = {
    height: "100%",
    borderRadius: "14px",
    backgroundColor: "var(--page-card-bg, rgba(255,255,255,0.96))",
    boxShadow: "0 14px 34px rgba(15,23,42,0.075)",
    border: "1px solid rgba(148,163,184,0.2)",
    transition: "transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease",
    display: "flex",
    flexDirection: "column",
    color: "var(--page-body-color)",
    overflow: "hidden",
    "&:hover": {
      transform: "translateY(-2px)",
      boxShadow: "0 18px 42px rgba(15,23,42,0.11)",
      borderColor: "rgba(100,116,139,0.28)",
    },
  };
  const catalogBadgeSx = {
    height: 24,
    borderRadius: "7px",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.015em",
    "& .MuiChip-label": { px: 0.9 },
  };
  const catalogPrimaryButtonSx = {
    backgroundColor: "var(--page-btn-bg, var(--sched-primary))",
    color: "var(--page-btn-color, #ffffff)",
    borderRadius: "10px",
    fontWeight: 750,
    textTransform: "none",
    minHeight: 42,
    py: 1,
    boxShadow: "0 10px 22px rgba(15,23,42,0.12)",
    "&:hover": {
      backgroundColor: "var(--page-btn-bg-hover, var(--page-btn-bg, var(--sched-primary)))",
      color: "var(--page-btn-color, #ffffff)",
      boxShadow: buttonShadowHoverVar,
    },
  };

  useEffect(() => {
    if (!isModalView) return;
    const { style } = document.body;
    const { style: rootStyle } = document.documentElement;
    const prevBodyBg = style.backgroundColor;
    const prevRootBg = rootStyle.backgroundColor;
    style.backgroundColor = "transparent";
    rootStyle.backgroundColor = "transparent";
    return () => {
      style.backgroundColor = prevBodyBg;
      rootStyle.backgroundColor = prevRootBg;
    };
  }, [isModalView]);

  const [departments, setDepartments] = useState([]);
  const [selectedDept, setSelectedDept] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [services, setServices] = useState([]);
  const [allServices, setAllServices] = useState([]);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [packagesLoading, setPackagesLoading] = useState(true);
  const [packagesError, setPackagesError] = useState("");
  const [packageCheckoutError, setPackageCheckoutError] = useState("");
  const [bootstrapLoaded, setBootstrapLoaded] = useState(false);
  const packageServiceIds = useMemo(() => {
    const ids = new Set();
    packages.forEach((pkg) => {
      const id = pkg?.service_id ?? pkg?.service?.id;
      if (id != null) ids.add(Number(id));
    });
    return ids;
  }, [packages]);
  const [deptLoading, setDeptLoading] = useState(true);
  const [error, setError] = useState("");
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingServiceId, setBookingServiceId] = useState(null);
  const [bookingFullScreen, setBookingFullScreen] = useState(isMdDown);
  const [imagePreview, setImagePreview] = useState(null);

  useEffect(() => {
    if (bookingOpen) {
      setBookingFullScreen(isMdDown);
    }
  }, [isMdDown, bookingOpen]);

  useEffect(() => {
    if (typeof window === "undefined" || !bookingOpen) return undefined;
    const eventName = "schedulaa:chatbot-suppression";
    const detail = { source: "service-booking-modal", hidden: true };
    window.dispatchEvent(new CustomEvent(eventName, { detail }));
    return () => {
      window.dispatchEvent(
        new CustomEvent(eventName, {
          detail: { source: detail.source, hidden: false },
        })
      );
    };
  }, [bookingOpen]);

  useEffect(() => {
    let active = true;
    setDeptLoading(true);

    if (!effectiveSlug) {
      if (active) {
        setDepartments([]);
        setDeptLoading(false);
      }
      return () => {
        active = false;
      };
    }

    publicSite
      .getBootstrap(effectiveSlug, "services,departments,packages")
      .then((data) => {
        if (!active) return;
        const payload = data || {};
        if (Array.isArray(payload.departments)) {
          setDepartments(payload.departments);
        }
        if (Array.isArray(payload.services)) {
          setServices(payload.services);
          setAllServices(payload.services);
          setLoading(false);
        }
        if (Array.isArray(payload.packages)) {
          setPackages(payload.packages);
          setPackagesLoading(false);
        }
        setBootstrapLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setDepartments([]);
      })
      .finally(() => active && setDeptLoading(false));
    return () => {
      active = false;
    };
  }, [effectiveSlug]);

  const handleBuyPackage = async (pkg) => {
    if (!pkg?.id) return;
    try {
      setPackageCheckoutError("");
      addPackageToCart(pkg, effectiveSlug);
      navigate(`${basePath}/checkout${embedSuffix || ""}`);
    } catch (err) {
      if (err?.code === CartErrorCodes.MIXED_TYPES) {
        setPackageCheckoutError("Complete your current checkout before purchasing a package.");
        return;
      }
      setPackageCheckoutError("Unable to start checkout.");
    }
  };

  const serviceCategoryOptions = useMemo(() => {
    const counts = new Map();
    (Array.isArray(allServices) ? allServices : []).forEach((service) => {
      const name = String(service?.category || "").trim();
      if (!name) {
        counts.set(UNCATEGORIZED_VALUE, (counts.get(UNCATEGORIZED_VALUE) || 0) + 1);
        return;
      }
      counts.set(name, (counts.get(name) || 0) + 1);
    });
    const named = Array.from(counts.entries())
      .filter(([name]) => name !== UNCATEGORIZED_VALUE)
      .map(([name, count]) => ({ value: name, label: name, count }))
      .sort((a, b) => a.label.localeCompare(b.label));
    if (counts.has(UNCATEGORIZED_VALUE)) {
      named.push({ value: UNCATEGORIZED_VALUE, label: "Uncategorized", count: counts.get(UNCATEGORIZED_VALUE) });
    }
    return named;
  }, [allServices]);

  const departmentOptions = useMemo(
    () => departments.map((d) => ({ value: String(d.id), label: d.name })),
    [departments]
  );

  const selectedCategoryLabel = useMemo(() => {
    if (categoryFilter === "all") return "";
    return serviceCategoryOptions.find((item) => item.value === categoryFilter)?.label || categoryFilter;
  }, [categoryFilter, serviceCategoryOptions]);

  const serviceFiltersActive = Boolean(selectedDept || categoryFilter !== "all");
  const clearServiceFilters = () => {
    setSelectedDept("");
    setCategoryFilter("all");
  };

  useEffect(() => {
    if (!effectiveSlug || !bootstrapLoaded) return;
    if (!selectedDept && categoryFilter === "all") {
      setServices(allServices);
      setLoading(false);
      setError("");
      return;
    }
    let active = true;
    setLoading(true);
    setError("");

    const params = {};
    if (selectedDept) params.department_id = selectedDept;
    if (categoryFilter !== "all") params.category = categoryFilter;
    api
      .get(`/public/${effectiveSlug}/services`, { noCompanyHeader: true, params })
      .then((res) => {
        if (!active) return;
        setServices(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {
        if (!active) return;
        setError("Failed to load services. Please try again.");
        setServices([]);
      })
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [effectiveSlug, selectedDept, categoryFilter, bootstrapLoaded, allServices]);

  useEffect(() => {
    if (!effectiveSlug) return;
    if (bootstrapLoaded && packages.length) return;
    let active = true;
    setPackagesLoading(true);
    setPackagesError("");

    api
      .get(`/public/${effectiveSlug}/packages`, { noCompanyHeader: true })
      .then((res) => {
        if (!active) return;
        setPackages(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {
        if (!active) return;
        setPackages([]);
        setPackagesError("Failed to load packages.");
      })
      .finally(() => active && setPackagesLoading(false));

    return () => {
      active = false;
    };
  }, [effectiveSlug]);

  const numOr = (v, d) => (v === null || v === undefined || v === "" ? d : Number(v));
  const formatPrice = (val) => {
    const n = Number(val);
    if (Number.isNaN(n)) return "N/A";
    return `💲${n.toFixed(2)}`;
  };

  const prefetchService = (svcId) => {
    if (!svcId || !effectiveSlug) return;
    publicSite.getService(effectiveSlug, svcId, selectedDept);
    publicSite.getServiceEmployees(effectiveSlug, svcId, selectedDept);
  };

  useEffect(() => {
    if (!services.length) return;
    services.slice(0, 4).forEach((svc) => prefetchService(svc.id));
  }, [services]);

  const openService = (serviceId) => {
    const dept = selectedDept ? `?department_id=${selectedDept}` : "";
    const targetPath = `${basePath || ""}/services/${serviceId}${dept}`;

    if (disableModal) {
      try {
        if (typeof window !== "undefined" && window.self !== window.top) {
          window.top.location.href = targetPath;
          return;
        }
      } catch {}
      navigate(targetPath);
      return;
    }

    prefetchService(serviceId);
    setBookingServiceId(serviceId);
    setBookingFullScreen(isMdDown);
    setBookingOpen(true);
  };

  const closeServiceModal = () => {
    setBookingOpen(false);
    setBookingServiceId(null);
  };

  const openImagePreview = (src, alt) => {
    if (!src) return;
    setImagePreview({ src, alt: alt || "Preview" });
  };

  const closeImagePreview = () => setImagePreview(null);

  const bookingService = useMemo(
    () => services.find((svc) => String(svc.id) === String(bookingServiceId)) || null,
    [services, bookingServiceId]
  );

  const [bookingLoaded, setBookingLoaded] = useState(false);
  const bookingFrameRef = useRef(null);

  const bookingUrl = useMemo(() => {
    if (!bookingServiceId) return "";
    const params = new URLSearchParams();
    params.set("embed", "1");
    params.set("site", effectiveSlug);
    if (embedCfg.primary) params.set("primary", embedCfg.primary);
    if (embedCfg.text) params.set("text", embedCfg.text);
    params.set("mode", "modal");
    params.set("dialog", "1");
    if (selectedDept) params.set("department_id", selectedDept);
    const base = `${origin}${basePath || ""}/services/${bookingServiceId}`;
    return `${base}?${params.toString()}`;
  }, [bookingServiceId, embedCfg, selectedDept, origin, basePath]);

  useEffect(() => {
    setBookingLoaded(false);
  }, [bookingUrl]);

  useEffect(() => {
    if (!bookingOpen || !bookingUrl) return;
    const expectedOrigin = new URL(bookingUrl, window.location.href).origin;
    const servicesPath = `${basePath}/services`;
    const onMessage = (event) => {
      const frameWindow = bookingFrameRef.current?.contentWindow;
      if (!frameWindow || event.source !== frameWindow || event.origin !== expectedOrigin) return;
      if (event.data?.type !== TRANSACTIONAL_NAVIGATE_MESSAGE ||
          normalizeTransactionalReturnPath(event.data.href) !== servicesPath) return;
      // The current tenant catalog is already beneath the booking iframe.
      setBookingOpen(false);
      setBookingServiceId(null);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [basePath, bookingOpen, bookingUrl]);

  if (loading && !services.length) {
    return (
      <Container
        maxWidth={false}
        sx={{
          textAlign: "center",
          mt: 6,
          color: "var(--page-btn-bg, var(--sched-primary))",
          px: { xs: 3, md: 6 },
        }}
        style={cssVarStyle}
      >
        <CircularProgress sx={{ color: "currentColor" }} />
        <Typography sx={{ mt: 2 }}>Loading services…</Typography>
      </Container>
    );
  }

  return (
    <Box
      sx={{
        position: "relative",
        width: "100%",
        py: isModalView ? 0 : { xs: 4, md: 6 },
        px: isModalView ? 0 : { xs: 2, md: 4, xl: 6 },
        ...backgroundSx,
      }}
      style={cssVarStyle}
    >
      <Box
        sx={{
          position: "relative",
          zIndex: 1,
          maxWidth: isModalView ? "100%" : 1600,
          mx: "auto",
        }}
      >
        <Box sx={{ mb: 3 }}>
          <Typography variant="h4" fontWeight={800} sx={{ color: "var(--page-heading-color, inherit)" }}>
            {serviceHeading}
          </Typography>
        </Box>

        <PublicCatalogFilters
          categoryValue={categoryFilter}
          onCategoryChange={setCategoryFilter}
          categoryOptions={serviceCategoryOptions}
          showCategory={serviceCategoryOptions.length > 0}
          departmentValue={selectedDept}
          onDepartmentChange={setSelectedDept}
          departmentOptions={departmentOptions}
          showDepartment={departments.length > 0}
          resultSummary={`Showing ${services.length} ${services.length === 1 ? "service" : "services"}`}
          activeSummary={
            serviceFiltersActive
              ? `Showing ${services.length} ${services.length === 1 ? "service" : "services"}${
                  selectedCategoryLabel ? ` in ${selectedCategoryLabel}` : ""
                }`
              : ""
          }
          hasActiveFilters={serviceFiltersActive}
          onClear={clearServiceFilters}
          showCategoryChips={serviceCategoryOptions.length > 0}
        />

        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}

        {services.length === 0 ? (
          <Box sx={{ py: 6, textAlign: "center" }}>
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              No services match these filters.
            </Typography>
            {serviceFiltersActive && (
              <Button variant="outlined" onClick={clearServiceFilters} sx={{ textTransform: "none" }}>
                Clear filters
              </Button>
            )}
          </Box>
        ) : (
          <Grid container spacing={3} justifyContent="center">
            {services.map((service) => {
              const duration = numOr(service.duration, null);
              const price = service.starting_price ?? service.base_price;
              const imageUrl = Array.isArray(service.images) && service.images.length > 0
                ? service.images[0]?.url_public || service.images[0]?.url || service.images[0]?.source
                : null;
              return (
                <Grid item xs={12} sm={6} md={4} lg={3} xl={2} key={service.id}>
                  <Card
                    variant="outlined"
                    sx={catalogCardSx}
                    onMouseEnter={() => prefetchService(service.id)}
                    onTouchStart={() => prefetchService(service.id)}
                  >
                    {imageUrl && (
                      <Box
                        sx={{
                          position: "relative",
                          pt: "56.25%",
                          overflow: "hidden",
                          cursor: "zoom-in",
                          "& img": {
                            transition: "transform 0.35s ease",
                            transform: "scale(1)",
                          },
                          "&:hover img": {
                            transform: "scale(1.12)",
                          },
                        }}
                        onClick={() => openImagePreview(imageUrl, service.name)}
                      >
                        <Box
                          component="img"
                          src={imageUrl}
                          alt={service.name || "Service"}
                          loading="lazy"
                          sx={{
                            position: "absolute",
                            inset: 0,
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                            objectPosition: "center 56%",
                          }}
                        />
                      </Box>
                    )}
                    <CardContent sx={{ flexGrow: 1, p: 2.25 }}>
                      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 1, flexWrap: "wrap", rowGap: 0.75 }}>
                        <Typography
                          variant="h6"
                          sx={{
                            color: "var(--page-heading-color, inherit)",
                            fontWeight: 760,
                            lineHeight: 1.22,
                            letterSpacing: "-0.01em",
                            mr: 0.25,
                          }}
                        >
                          {service.name}
                        </Typography>
                        {service.category && (
                          <Chip
                            size="small"
                            label={service.category}
                            variant="outlined"
                            sx={{
                              ...catalogBadgeSx,
                              bgcolor: "rgba(255,255,255,0.66)",
                              borderColor: "rgba(148,163,184,0.42)",
                              color: "rgba(51,65,85,0.86)",
                            }}
                          />
                        )}
                        {packageServiceIds.has(Number(service.id)) && (
                          <Chip
                            size="small"
                            label="Package available"
                            sx={{
                              ...catalogBadgeSx,
                              backgroundColor: "var(--page-btn-bg, rgba(15,23,42,0.12))",
                              color: "var(--page-btn-color, inherit)",
                            }}
                          />
                        )}
                      </Stack>
                      <Typography
                        variant="body2"
                        sx={{
                          mt: 0.75,
                          minHeight: 62,
                          color: "color-mix(in srgb, var(--page-body-color, #475569) 78%, transparent)",
                          display: "-webkit-box",
                          WebkitLineClamp: 3,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                          lineHeight: 1.48,
                        }}
                      >
                        {service.description || "No description available."}
                      </Typography>
                      <Typography
                        variant="subtitle2"
                        sx={{
                          mt: 1.75,
                          color: `var(--page-link-color, ${theme.palette.primary.main})`,
                          fontWeight: 760,
                          fontSize: 13,
                          letterSpacing: "0.01em",
                        }}
                      >
                        ⏱ {duration ? `${duration} min` : "—"} &nbsp; | &nbsp; {service.starting_price != null && "From "}{formatPrice(price)}
                      </Typography>
                    </CardContent>
                    <CardActions sx={{ p: 2.25, pt: 0 }}>
                      <Button
                        fullWidth
                        variant="contained"
                        onClick={() => openService(service.id)}
                        onMouseEnter={() => prefetchService(service.id)}
                        onTouchStart={() => prefetchService(service.id)}
                        sx={catalogPrimaryButtonSx}
                      >
                        View & Book
                      </Button>
                    </CardActions>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        )}

        <Box sx={{ mt: { xs: 5, md: 7 } }}>
          <Stack spacing={1} sx={{ mb: 3 }}>
            <Typography variant="h4" fontWeight={800} sx={{ color: "var(--page-heading-color, inherit)" }}>
              Packages
            </Typography>
            <Typography color="text.secondary">
              Save by booking multiple sessions at once. Each package includes a set number of visits.
            </Typography>
          </Stack>

          {packagesLoading ? (
            <Stack direction="row" spacing={1} alignItems="center">
              <CircularProgress size={18} />
              <Typography color="text.secondary">Loading packages…</Typography>
            </Stack>
          ) : packages.length === 0 ? (
            <Typography color="text.secondary">No packages available right now.</Typography>
          ) : (
            <>
              {(packagesError || packageCheckoutError) && (
                <Alert severity="warning" sx={{ mb: 2 }}>
                  {packagesError || packageCheckoutError}
                </Alert>
              )}
              <Grid container spacing={3} justifyContent="center">
                {packages.map((pkg) => {
                  const svcName = pkg?.service?.name || "Service package";
                  const rawName = String(pkg?.name || "").trim();
                  const lowerName = rawName.toLowerCase();
                  const isGenericName = !rawName || lowerName.includes("template") || lowerName.includes("package");
                  const displayName = isGenericName
                    ? `${pkg.session_qty}-Session ${svcName} Pack`
                    : rawName;
                  return (
                    <Grid item xs={12} sm={6} md={4} lg={3} key={`pkg-${pkg.id}`}>
                      <Card
                        variant="outlined"
                        sx={catalogCardSx}
                      >
                        <CardContent sx={{ p: 2.25 }}>
                          <Typography variant="overline" color="text.secondary">
                            {svcName}
                          </Typography>
                          <Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>
                            {displayName}
                          </Typography>
                          <Typography color="text.secondary" sx={{ mb: 1 }}>
                            {pkg.session_qty} sessions
                          </Typography>
                          <Typography variant="h5" fontWeight={800}>
                            {formatPrice(pkg.price)}
                          </Typography>
                          {pkg.expires_in ? (
                            <Typography variant="caption" color="text.secondary">
                              Expires in {pkg.expires_in} days
                            </Typography>
                          ) : (
                            <Typography variant="caption" color="text.secondary">
                              No expiration
                            </Typography>
                          )}
                        </CardContent>
                        <CardActions sx={{ mt: "auto", px: 2.25, pb: 2.25, pt: 0 }}>
                          <Button
                            fullWidth
                            variant="contained"
                            onClick={() => handleBuyPackage(pkg)}
                            sx={catalogPrimaryButtonSx}
                          >
                            Buy package
                          </Button>
                        </CardActions>
                      </Card>
                    </Grid>
                  );
                })}
              </Grid>
            </>
          )}
        </Box>
      </Box>

      {!!imagePreview && (
        <Dialog
          open={Boolean(imagePreview)}
          onClose={closeImagePreview}
          fullWidth
          maxWidth="sm"
          PaperProps={{
            sx: {
              maxWidth: 560,
              borderRadius: `${clampWebsiteRadius(2)}px`,
              overflow: "hidden",
            },
          }}
        >
          <DialogTitle sx={{ py: 1.5 }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between">
              <Typography variant="h6" fontWeight={700} noWrap>
                {imagePreview?.alt || "Image preview"}
              </Typography>
              <Tooltip title="Close">
                <IconButton onClick={closeImagePreview} size="small">
                  <CloseIcon />
                </IconButton>
              </Tooltip>
            </Stack>
          </DialogTitle>
          <DialogContent dividers sx={{ p: 0 }}>
            <Box
              component="img"
              src={imagePreview?.src}
              alt={imagePreview?.alt || "Preview"}
              loading="lazy"
              sx={{
                width: "100%",
                height: "auto",
                display: "block",
                maxHeight: "70vh",
                objectFit: "contain",
                bgcolor: "background.paper",
              }}
            />
          </DialogContent>
        </Dialog>
      )}

      {!disableModal && (
        <Dialog
          fullScreen={bookingFullScreen}
          fullWidth
          maxWidth="lg"
          open={bookingOpen}
          onClose={closeServiceModal}
          PaperProps={{
            sx: {
              width: "100%",
              maxWidth: bookingFullScreen ? "100%" : 1200,
              mx: 0,
              borderRadius: bookingFullScreen ? 0 : 2,
              height: bookingFullScreen ? "100dvh" : undefined,
              minHeight: bookingFullScreen ? 0 : undefined,
            },
          }}
        >
          <DialogTitle sx={{ py: 1.5, flexShrink: 0 }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between">
              <Typography variant="h6" fontWeight={700} noWrap>
                {bookingService?.name || "View & Book"}
              </Typography>
              <Stack direction="row" spacing={0.5} alignItems="center">
                <Tooltip title={bookingFullScreen ? "Exit full screen" : "Full screen"}>
                  <IconButton onClick={() => setBookingFullScreen((prev) => !prev)} size="small">
                    {bookingFullScreen ? <FullscreenExitIcon /> : <FullscreenIcon />}
                  </IconButton>
                </Tooltip>
                <Tooltip title="Close">
                  <IconButton onClick={closeServiceModal} size="small">
                    <CloseIcon />
                  </IconButton>
                </Tooltip>
              </Stack>
            </Stack>
          </DialogTitle>
          <DialogContent dividers sx={{ p: 0, ...(bookingFullScreen && { display: "flex", minHeight: 0, overflow: "hidden" }) }}>
            {bookingUrl ? (
              <Box sx={{ position: "relative", ...(bookingFullScreen && { flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" }) }}>
                {!bookingLoaded && (
                  <Box
                    sx={{
                      position: "absolute",
                      inset: 0,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      bgcolor: "background.paper",
                      color: "var(--page-btn-bg, var(--sched-primary))",
                      zIndex: 1,
                    }}
                  >
                    <CircularProgress sx={{ color: "currentColor" }} />
                  </Box>
                )}
                <Box
                  component="iframe"
                  ref={bookingFrameRef}
                  key={bookingUrl}
                  src={bookingUrl}
                  title="Service booking"
                  allowFullScreen
                  onLoad={() => setBookingLoaded(true)}
                  sx={{
                    display: "block",
                    border: 0,
                    width: "100%",
                    height: bookingFullScreen ? "100%" : { xs: "75vh", md: "70vh" },
                    ...(bookingFullScreen && { flex: "1 1 0", minHeight: 0 }),
                    opacity: bookingLoaded ? 1 : 0,
                  }}
                />
              </Box>
            ) : (
              <Box sx={{ p: 4, textAlign: "center", color: "var(--page-btn-bg, var(--sched-primary))" }}>
                <CircularProgress sx={{ color: "currentColor" }} />
              </Box>
            )}
          </DialogContent>
        </Dialog>
      )}
    </Box>
  );
};

const ServiceList = ({ slugOverride }) => {
  const { slug: routeSlug } = useParams();
  const [searchParams] = useSearchParams();
  const effectiveSlug = useMemo(() => {
    const qs = new URLSearchParams(window.location.search || "");
    const byQs = (qs.get("site") || "").trim();
    let byPath = "";
    try {
      byPath = (window.location.pathname || "/").split("/")[1] || "";
    } catch {}
    let byLs = "";
    try {
      byLs = localStorage.getItem("site") || "";
    } catch {}
    return (slugOverride || routeSlug || byQs || byPath || byLs || "").trim();
  }, [routeSlug, slugOverride]);

  const isEmbed = searchParams.get("embed") === "1";
  const isModalView = isEmbed && searchParams.get("mode") === "modal";
  const disableModal = searchParams.get("dialog") === "1";
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const navigate = useNavigate();
  const isCustomDomain = getTenantHostMode() === "custom";

  useEffect(() => {
    if (!isEmbed && effectiveSlug && !isCustomDomain) {
      navigate(`/${effectiveSlug}?page=services-classic`, { replace: true });
    }
  }, [isEmbed, effectiveSlug, navigate, isCustomDomain]);

  const content = (
    <ServiceListContent
      effectiveSlug={effectiveSlug}
      isModalView={isModalView}
      disableModal={disableModal}
      origin={origin}
    />
  );

  return (
    <PublicPageShell activeKey="__services" slugOverride={effectiveSlug || undefined}>
      {content}
    </PublicPageShell>
  );
};

export default ServiceList;

export function ServiceListEmbedded({ slug, pageStyle, heading }) {
  const origin =
    typeof window !== "undefined" ? window.location.origin : "";
  return (
    <ServiceListContent
      effectiveSlug={slug}
      isModalView={false}
      origin={origin}
      pageStyleOverride={pageStyle}
      headingOverride={heading}
    />
  );
}

export { ServiceListContent, pageStyleToCssVars, pageStyleToBackgroundSx };
