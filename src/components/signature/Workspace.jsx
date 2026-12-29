import React from "react";
import { Alert, Box, Button, ButtonBase, Skeleton, Stack, Typography } from "@mui/material";
import HomeOutlined from "@mui/icons-material/HomeOutlined";
import MenuOutlined from "@mui/icons-material/MenuOutlined";
import ExpandMore from "@mui/icons-material/ExpandMore";
import { useTranslation } from "react-i18next";

export function WorkspaceDock({ actions, onHome, onMore, current = "home" }) {
  const { t } = useTranslation();
  const items = [
    { label: t("signature.home", "Home"), icon: <HomeOutlined />, onClick: onHome },
    ...actions.slice(0, 2),
    { label: t("signature.more", "More"), icon: <MenuOutlined />, onClick: onMore },
  ];
  return (
    <Box component="nav" aria-label={t("signature.navigation", "Workspace shortcuts")} sx={{
      display: { xs: "grid", md: "none" }, gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
      position: "fixed", insetInline: 0, bottom: 0, zIndex: theme => theme.zIndex.appBar - 1,
      background: "#12243c", color: "#f3f7ff", pb: "env(safe-area-inset-bottom)",
      boxShadow: "0 -3px 12px #12243c18", "@media (max-height: 410px)": { display: "none" },
      "body:has(input:focus, textarea:focus, [contenteditable=true]:focus, [role=dialog], [role=menu], .MuiDrawer-modal:not(.MuiModal-hidden)) &": { display: "none" },
    }}>
      {items.map(({ label, shortLabel, icon, onClick }, i) => {
        const selected = i === 0 ? current === "home" : actions[i - 1]?.selected;
        return <ButtonBase key={label} aria-label={label} aria-current={selected ? "page" : undefined} onClick={onClick} sx={{
          minHeight: 64, flexDirection: "column", gap: 0.35, px: 0.45, py: 0.8,
          color: selected ? "#ffad72" : "inherit", fontSize: 13, lineHeight: 1.2,
          fontWeight: 650, overflowWrap: "anywhere", "&:focus-visible": { outlineOffset: -4 },
        }}>
          {icon}{shortLabel || label}
        </ButtonBase>;
      })}
    </Box>
  );
}

export function WorkspaceHeading({ name, title, children, date: snapshot }) {
  const { i18n } = useTranslation();
  const date = (snapshot?.toJSDate() || new Date()).toLocaleDateString(i18n.resolvedLanguage || "en", {
    ...(snapshot && { timeZone: snapshot.zoneName }),
    weekday: "long", month: "short", day: "numeric",
  });
  return (
    <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" useFlexGap gap={1.25}>
      <Box sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
        <Typography component="h1" sx={{ fontSize: { xs: 25, md: 30 }, fontWeight: 750, lineHeight: 1.25, letterSpacing: "-0.025em" }}>
          {name}
        </Typography>
        <Typography color="text.secondary" sx={{ fontSize: 14 }}>{date} · {title}</Typography>
      </Box>
      {children && <Stack direction="row" gap={0.5} flexWrap="wrap" useFlexGap sx={{
        width: { xs: "100%", md: "auto" }, "& .MuiButton-root": { minHeight: 44, fontSize: 13, px: 0.8 },
        "@media (max-width: 430px)": { "& .MuiButton-root": { px: 0.5, fontSize: 12.5 } },
        "& .MuiButton-contained": { marginInlineStart: "auto" },
      }}>{children}</Stack>}
    </Stack>
  );
}

export function WorkspaceActions({ actions, loading, expanded, setExpanded, wide = false }) {
  const { t } = useTranslation();
  const mobileOnly = { display: { xs: "none", sm: "flex" } };
  return (
    <Box component="section" aria-busy={loading}>
      <Typography component="h2" fontWeight={750} sx={{ mb: 1.25, fontSize: 18 }}>{t("signature.actions", "Quick actions")}</Typography>
      <Box sx={{ display: "grid", gap: 1.25, gridTemplateColumns: {
        xs: "repeat(2,minmax(0,1fr))", sm: "repeat(3,minmax(0,1fr))",
        md: wide ? "repeat(4,minmax(0,1fr))" : "repeat(2,minmax(0,1fr))",
        ...(wide && { xl: "repeat(5,minmax(0,1fr))" }),
      } }}>
        {loading ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} height={72} variant="rounded" />)
          : actions.map(({ label, icon, count, onClick, primary }, index) => (
            <ButtonBase key={label} onClick={onClick} sx={{
              ...(index >= 4 && !expanded ? mobileOnly : {}), minWidth: 0, minHeight: 56,
              justifyContent: "flex-start", gap: 1, p: 1, textAlign: "start", bgcolor: primary ? "primary.main" : "action.hover", borderRadius: 1,
              color: primary ? "primary.contrastText" : "text.primary", transition: "border-color 140ms, background-color 140ms",
              "&:hover": { bgcolor: primary ? "primary.dark" : "action.selected" },
              "& .MuiSvgIcon-root": { color: primary ? "inherit" : "#ac4313", fontSize: 20, flexShrink: 0 },
            }}>
              <Box sx={{ display: "grid", placeItems: "center", width: 30, height: 30, flexShrink: 0,
                borderRadius: 0.8, bgcolor: primary ? "rgba(255,255,255,.15)" : "#fff0e7" }}>{icon}</Box>
              <Box sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
                <Typography sx={{ fontSize: 14, lineHeight: 1.35, fontWeight: 650 }}>{label}</Typography>
                {count > 0 && <Typography color="primary" sx={{ fontSize: 13, fontWeight: 650 }}>
                  {count} {t("signature.pending", "pending")}
                </Typography>}
              </Box>
            </ButtonBase>
          ))}
      </Box>
      {!loading && !actions.length && <Alert severity="info">{t("signature.empty", "No shortcuts selected.")}</Alert>}
      {actions.length > 4 && <Button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
        endIcon={<ExpandMore sx={{ transform: expanded ? "rotate(180deg)" : "none" }} />}
        sx={{ display: { xs: "flex", sm: "none" }, minHeight: 44, mt: 0.5 }}>
        {expanded ? t("signature.less", "Show fewer") : t("signature.all", "Show more")}
      </Button>}
    </Box>
  );
}
