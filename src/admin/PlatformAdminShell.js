import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  AlertTitle,
  Box,
  Drawer,
  List,
  ListItemButton,
  ListItemText,
  Toolbar,
  AppBar,
  Typography,
  Button,
  ListItemIcon,
  IconButton,
  useMediaQuery,
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import LocalOfferOutlinedIcon from "@mui/icons-material/LocalOfferOutlined";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import platformAdminApi from "../api/platformAdminApi";
import HelpDialog from "../components/HelpDialog";
import { ADMIN_GUIDE_EN } from "../help/salesSystemGuide.en";

const drawerWidth = 240;

const navItems = [
  { label: "Search", to: "/admin/search" },
  { label: "Platform Health", to: "/admin/platform-health", adminOnly: true },
  { label: "Prediction Challenge", to: "/admin/prediction" },
  { label: "Tickets", to: "/admin/tickets" },
  { label: "Offers & Promotions", to: "/admin/offers-promotions", ownerOnly: true, icon: <LocalOfferOutlinedIcon fontSize="small" /> },
  { label: "Sales CRM", to: "/admin/sales/crm" },
  { label: "Sales Reps", to: "/admin/sales/reps" },
  { label: "Sales Deals", to: "/admin/sales/deals" },
  { label: "Commission Rules", to: "/admin/sales/commission-rules" },
  { label: "Sales Ledger", to: "/admin/sales/ledger" },
  { label: "Sales Payouts", to: "/admin/sales/payouts" },
  { label: "Team", to: "/admin/team" },
  { label: "Copilot Billing", to: "/admin/ai-commerce-copilot/monetization" },
  { label: "Audit Logs", to: "/admin/audit-logs" },
];

export default function PlatformAdminShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const [admin, setAdmin] = useState(null);
  const [transactionalEmailAlert, setTransactionalEmailAlert] = useState(null);
  const [emailHealth, setEmailHealth] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [healthIndicator, setHealthIndicator] = useState(null);
  const healthPage = location.pathname === "/admin/platform-health";
  const compact = useMediaQuery("(max-width:899px)") && healthPage;

  const loadTransactionalEmailHealth = useCallback(async () => {
    if (document.hidden) return;
    try {
      const { data } = await platformAdminApi.get("/operations/transactional-email-health");
      setEmailHealth(data);
      setTransactionalEmailAlert(data?.operational_alert || null);
    } catch {
      // Health visibility must never interrupt access to the command center.
      setEmailHealth(null);
      setTransactionalEmailAlert(null);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await platformAdminApi.get("/auth/me");
        setAdmin(data || null);
        loadTransactionalEmailHealth();
      } catch {
        localStorage.removeItem("platformAdminToken");
        navigate("/admin/login");
      }
    };
    load();
  }, [loadTransactionalEmailHealth, navigate]);

  useEffect(() => {
    if (!admin) return undefined;
    const refresh = () => loadTransactionalEmailHealth();
    const intervalId = window.setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refresh);
    };
  }, [admin, loadTransactionalEmailHealth]);

  useEffect(() => {
    const openHelp = () => setHelpOpen(true);
    window.addEventListener("admin:help", openHelp);
    return () => window.removeEventListener("admin:help", openHelp);
  }, []);

  const logout = () => {
    localStorage.removeItem("platformAdminToken");
    navigate("/admin/login");
  };

  return (
    <Box sx={{ display: "flex", ...(healthPage && { width: "100%", minWidth: 0 }) }}>
      <AppBar position="fixed" sx={{
        zIndex: (theme) => compact ? theme.zIndex.appBar : theme.zIndex.drawer + 1,
        ...(healthPage && { bgcolor: "#fff", color: "#183447", boxShadow: "0 1px 6px #203b5118" }),
      }}>
        <Toolbar>
          {compact && (
            <IconButton aria-label="Open navigation" onClick={() => setMenuOpen(true)}>
              <MenuIcon />
            </IconButton>
          )}
          <Typography variant="h6" sx={{ flexGrow: 1, ...(compact && { fontSize: "1rem" }) }}>
            {compact ? "Command Center" : "Platform Command Center"}
          </Typography>
          <Typography variant="body2" sx={{ mr: 2, ...(compact && { display: "none" }) }}>
            {admin?.email || ""}
          </Typography>
          <Button color="inherit" onClick={() => setHelpOpen(true)}>Help</Button>
          <Button color="inherit" onClick={logout}>Logout</Button>
        </Toolbar>
      </AppBar>
      <Drawer
        variant={compact ? "temporary" : "permanent"}
        open={!compact || menuOpen}
        onClose={() => setMenuOpen(false)}
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          [`& .MuiDrawer-paper`]: {
            width: drawerWidth, boxSizing: "border-box",
            ...(healthPage && { bgcolor: "#fff", backgroundImage: "none" }),
          },
        }}
      >
        {!compact && <Toolbar />}
        <List>
          {navItems
            .filter((item) => {
              if (item.ownerOnly) return admin?.role === "platform_owner";
              if (item.adminOnly && (!admin || admin.is_active === false)) return false;
              if (!item.adminOnly && item.to !== "/admin/team") return true;
              return admin?.role === "platform_owner" || admin?.role === "platform_admin";
            })
            .map((item) => (
            <ListItemButton
              key={item.to}
              selected={location.pathname === item.to}
              onClick={() => {
                setMenuOpen(false);
                navigate(item.to);
              }}
            >
              {item.icon ? <ListItemIcon sx={{ minWidth: 32, color: "warning.main" }}>{item.icon}</ListItemIcon> : null}
              <ListItemText primary={item.label} />
              {item.adminOnly && healthPage && healthIndicator && (
                <Box aria-label={healthIndicator} role="img" sx={{ width: 8, height: 8, borderRadius: "50%",
                  bgcolor: healthIndicator === "Critical" ? "#be2832" : "#ed6b2c" }} />
              )}
            </ListItemButton>
          ))}
        </List>
      </Drawer>
      <Box component="main" sx={{
        flexGrow: 1, p: compact ? 1.5 : 3,
        ...(healthPage && { minWidth: 0, bgcolor: "#f6f8fa", minHeight: "100vh" }),
      }}>
        <Toolbar />
        {transactionalEmailAlert && (
          <Alert
            severity={transactionalEmailAlert.severity === "critical" ? "error" : "warning"}
            action={(
              <Button color="inherit" size="small" onClick={loadTransactionalEmailHealth}>
                Refresh
              </Button>
            )}
            sx={{ mb: 2 }}
          >
            <AlertTitle>{transactionalEmailAlert.title}</AlertTitle>
            {transactionalEmailAlert.message}
            {transactionalEmailAlert.action ? ` ${transactionalEmailAlert.action}` : ""}
            {transactionalEmailAlert.latest_at ? ` Last detected ${new Date(transactionalEmailAlert.latest_at).toLocaleString()}.` : ""}
          </Alert>
        )}
        <Outlet context={{ admin, emailHealth, setHealthIndicator }} />
      </Box>
      <HelpDialog
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Schedulaa Sales System — Admin Guide"
        content={ADMIN_GUIDE_EN}
      />
    </Box>
  );
}
