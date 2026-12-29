// src/pages/sections/management/WebsiteSuite.js
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Box,
  Tabs,
  Tab,
  Typography,
  Dialog,
  DialogContent,
  AppBar,
  Toolbar,
  IconButton,
  Alert,
  Button,
  Paper,
  Stack,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import FullscreenIcon from "@mui/icons-material/Fullscreen";
import FullscreenExitIcon from "@mui/icons-material/FullscreenExit";
import WebsiteManager from "./WebsiteManager";
import WebsiteAnalyticsView from "./WebsiteAnalyticsView";
import VisualSiteBuilder from "./VisualSiteBuilder";
import { WebsiteEditorSurface } from "../../../components/signature/Signature";
import InlineSiteEditor from "./InlineSiteEditor";
import ManagementFrame from "../../../components/ui/ManagementFrame";
import WebsiteDesignReviewDialog from "../../../components/website/WebsiteDesignReviewDialog";
import useWebsiteDesignOffer from "../../../components/website/useWebsiteDesignOffer";
import { formatWebsiteDesignMoney, isWebsiteDesignOfferActive } from "../../../components/website/websiteDesignOfferState";

const TAB_KEYS = ["manager", "privacy", "analytics", "editor", "templates", "builder", "seo"];
function initialWebsiteTab(defaultTab = "") {
  try {
    const params = new URLSearchParams(window.location.search || "");
    const requested = params.get("websiteTab") || (window.location.hash === "#seo" ? "seo" : defaultTab);
    return TAB_KEYS.indexOf(requested);
  } catch {
    return TAB_KEYS.indexOf(defaultTab);
  }
}

export default function WebsiteSuite({ initialTab = "" }) {
  const { t } = useTranslation();
  const requestedTab = initialWebsiteTab(initialTab);
  const [tab, setTab] = useState(requestedTab >= 0 ? requestedTab : 0);
  const [open, setOpen] = useState(requestedTab >= 0);
  const [full, setFull] = useState(true);
  const [websiteDesignReviewOpen, setWebsiteDesignReviewOpen] = useState(false);
  const { offer: websiteDesignOffer, package: websiteDesignPackage, resolved: websiteDesignOfferResolved } = useWebsiteDesignOffer();
  const activeWebsiteDesignOffer = isWebsiteDesignOfferActive(websiteDesignOffer) ? websiteDesignOffer : null;
  const [websiteDesignOfferVisible, setWebsiteDesignOfferVisible] = useState(() => {
    try { return window.sessionStorage.getItem("website_design_offer_dismissed") !== "1"; } catch { return true; }
  });
  const openerRef = useRef(null);
  const supportSessionId = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search || "").get("support_session");
    } catch {
      return null;
    }
  }, []);

  const tabConfig = useMemo(
    () => [
      {
        key: "manager",
        label: t("manager.websiteSuite.tabs.manager.label"),
        dialogTitle: t("manager.websiteSuite.tabs.manager.dialogTitle"),
      },
      {
        key: "privacy",
        label: t("management.website.privacy.title", "Privacy & Cookies"),
        dialogTitle: t("management.website.privacy.title", "Privacy & Cookies"),
      },
      {
        key: "analytics",
        label: t("management.website.analytics.title", "Website Analytics"),
        dialogTitle: t("management.website.analytics.title", "Website Analytics"),
      },
      {
        key: "editor",
        label: t("manager.websiteSuite.tabs.editor.label"),
        dialogTitle: t("manager.websiteSuite.tabs.editor.dialogTitle"),
      },
      {
        key: "templates",
        label: t("manager.websiteSuite.tabs.templates.label"),
        dialogTitle: t("manager.websiteSuite.tabs.templates.dialogTitle"),
      },
      {
        key: "builder",
        label: t("manager.websiteSuite.tabs.builder.label"),
        dialogTitle: t("manager.websiteSuite.tabs.builder.dialogTitle"),
      },
      {
        key: "seo",
        label: t("management.domainSettings.seo.title", "SEO & Metadata"),
        dialogTitle: t("management.domainSettings.seo.title", "SEO & Metadata"),
      },
    ],
    [t]
  );

  const activeKey = tabConfig[tab]?.key ?? TAB_KEYS[0];

  const syncWebsiteTabUrl = useCallback((key) => {
    try {
      const next = new URL(window.location.href);
      if (key) next.searchParams.set("websiteTab", key);
      else next.searchParams.delete("websiteTab");
      next.hash = "";
      window.history.replaceState(null, "", `${next.pathname}${next.search}`);
    } catch {
      // Route state is a convenience only; the Website Suite remains usable without it.
    }
  }, []);

  const openWebsiteTool = useCallback((nextTab, event) => {
    const nextIndex = typeof nextTab === "number" ? nextTab : TAB_KEYS.indexOf(nextTab);
    if (nextIndex < 0 || nextIndex >= tabConfig.length) return;
    openerRef.current = event?.currentTarget || document.activeElement;
    setTab(nextIndex);
    setFull(true);
    setOpen(true);
    syncWebsiteTabUrl(tabConfig[nextIndex]?.key || TAB_KEYS[0]);
  }, [syncWebsiteTabUrl, tabConfig]);

  const closeWebsiteTool = useCallback(() => {
    setOpen(false);
    syncWebsiteTabUrl(null);
    window.requestAnimationFrame(() => openerRef.current?.focus?.());
  }, [syncWebsiteTabUrl]);

  useEffect(() => {
    const handlePopState = () => {
      const nextIndex = initialWebsiteTab(initialTab);
      if (nextIndex >= 0) {
        setTab(nextIndex);
        setOpen(true);
      } else {
        setOpen(false);
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [initialTab]);

  return (
    <ManagementFrame
      title={t("manager.websiteSuite.title")}
      subtitle={t("manager.websiteSuite.subtitle")}
    >
      {supportSessionId && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Support session active. Changes will apply to the tenant’s website.
        </Alert>
      )}
      {websiteDesignOfferVisible && websiteDesignOfferResolved && (
        <Paper variant="outlined" sx={{ mb: 2, p: { xs: 2, sm: 2.25 }, borderRadius: 2, bgcolor: "rgba(255, 128, 56, 0.06)", borderColor: "rgba(255, 128, 56, 0.24)" }}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ sm: "center" }} justifyContent="space-between">
            <Box>
              <Typography variant="subtitle1" fontWeight={800}>Need help building your website?</Typography>
              <Typography variant="body2" color="text.secondary">Let our team design and launch a professional website for your business.</Typography>
              <Typography variant="caption" sx={{ display: "block", mt: 0.5, fontWeight: 700 }}>{activeWebsiteDesignOffer ? `${activeWebsiteDesignOffer.promotion_code}: ${formatWebsiteDesignMoney(activeWebsiteDesignOffer.final_amount, activeWebsiteDesignOffer.currency)} after ${formatWebsiteDesignMoney(activeWebsiteDesignOffer.discount_amount, activeWebsiteDesignOffer.currency)} savings` : websiteDesignPackage?.original_amount != null ? `From ${formatWebsiteDesignMoney(websiteDesignPackage.original_amount, websiteDesignPackage.currency)} · One-time setup` : null}</Typography>
            </Box>
            <Stack direction="row" spacing={0.5} alignItems="center">
              <Button variant="contained" size="small" onClick={() => setWebsiteDesignReviewOpen(true)}>Explore website design services</Button>
              <IconButton size="small" aria-label="Dismiss website design services" onClick={() => { setWebsiteDesignOfferVisible(false); try { window.sessionStorage.setItem("website_design_offer_dismissed", "1"); } catch {} }}><CloseIcon fontSize="small" /></IconButton>
            </Stack>
          </Stack>
        </Paper>
      )}
      <Tabs
        value={tab}
        onChange={(event, value) => openWebsiteTool(value, event)}
        variant="scrollable"
        allowScrollButtonsMobile
        sx={{ borderBottom: 1, borderColor: "divider" }}
      >
        {tabConfig.map((config, index) => (
          <Tab
            key={config.key}
            label={config.label}
            onClick={(event) => {
              // MUI does not emit Tabs.onChange when the active tab is clicked
              // again. Handle only that case here; different tabs are opened by
              // onChange so one click cannot invoke the dialog twice.
              if (index === tab) openWebsiteTool(index, event);
            }}
            aria-haspopup="dialog"
          />
        ))}
      </Tabs>

      <Dialog
        fullScreen={full}
        maxWidth="xl"
        fullWidth
        open={open}
        onClose={closeWebsiteTool}
      >
        <AppBar sx={{ position: "relative" }} color="default" elevation={0}>
          <Toolbar>
            <Typography sx={{ flex: 1 }} variant="h6" component="div">
              {tabConfig[tab]?.dialogTitle || ""}
            </Typography>
            <IconButton
              edge="end"
              color="inherit"
              onClick={() => setFull(!full)}
              aria-label="toggle-fullscreen"
            >
              {full ? <FullscreenExitIcon /> : <FullscreenIcon />}
            </IconButton>
            <IconButton edge="end" color="inherit" onClick={closeWebsiteTool} aria-label="close"
            >
              <CloseIcon />
            </IconButton>
          </Toolbar>
        </AppBar>
        <DialogContent dividers sx={{ p: 0 }}>
          <Box sx={{ p: 2 }}>
            {activeKey === "manager" && <WebsiteManager />}
            <WebsiteEditorSurface>
              {activeKey === "editor" && <InlineSiteEditor />}
              {activeKey === "templates" && <VisualSiteBuilder initialBuilderTabIndex={1} />}
              {activeKey === "builder" && <VisualSiteBuilder />}
            </WebsiteEditorSurface>
            {activeKey === "seo" && <WebsiteManager focusSeo />}
            {activeKey === "privacy" && <WebsiteManager focusPrivacy />}
            {activeKey === "analytics" && <WebsiteAnalyticsView />}
          </Box>
        </DialogContent>
      </Dialog>
      <WebsiteDesignReviewDialog open={websiteDesignReviewOpen} onClose={() => setWebsiteDesignReviewOpen(false)} />
    </ManagementFrame>
  );
}
