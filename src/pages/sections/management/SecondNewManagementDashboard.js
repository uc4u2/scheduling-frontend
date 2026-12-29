import { useSignature } from "../../../components/signature/Signature";
// src/pages/sections/management/SecondNewManagementDashboard.js

import React, { useMemo, useState, useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";

import {

  Box,

  Container,

  Tabs,

  Tab,

  Paper,

  Stack,

  Button,

  Alert,

  Typography,

  Divider,

  Dialog,

  DialogTitle,

  DialogContent,

  DialogActions,

  IconButton,

  useMediaQuery,

} from "@mui/material";

import { useTheme } from "@mui/material/styles";

import { Link as RouterLink, useLocation } from "react-router-dom";
import { getSupportCommercePanels } from "../../../utils/supportWorkspaceAccess";



/* Icons */

import DesignServicesIcon from "@mui/icons-material/DesignServices";

import AssignmentIndIcon from "@mui/icons-material/AssignmentInd";

import LocalOfferIcon from "@mui/icons-material/LocalOffer";

import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";

import EventAvailableIcon from "@mui/icons-material/EventAvailable";

import Inventory2Icon from "@mui/icons-material/Inventory2";

import ShoppingBagIcon from "@mui/icons-material/ShoppingBag";

import AccessTimeIcon from "@mui/icons-material/AccessTime";

import ViewWeekIcon from "@mui/icons-material/ViewWeek";

import BookOnlineIcon from "@mui/icons-material/BookOnline";

import ListAltIcon from "@mui/icons-material/ListAlt";

import PaymentsIcon from "@mui/icons-material/Payments";

import InsightsIcon from "@mui/icons-material/Insights";

import CampaignIcon from "@mui/icons-material/Campaign";

import CloseIcon from "@mui/icons-material/Close";
import OpenInFullIcon from "@mui/icons-material/OpenInFull";
import CloseFullscreenIcon from "@mui/icons-material/CloseFullscreen";
import LocalShippingIcon from "@mui/icons-material/LocalShipping";
import AutoAwesomeMosaicIcon from "@mui/icons-material/AutoAwesomeMosaic";



/* Manager tools */

import ServiceManagement from "./ServiceManagement";

import ProductManagement from "./ProductManagement";
import ManagerProductOrdersView from "./ManagerProductOrdersView";
import EasyPostShippingSettingsPanel from "./EasyPostShippingSettingsPanel";
import DigitalProductsWorkspace from "./DigitalProductsWorkspace";


import ServiceAssignment from "./ServiceAssignment";

import CouponManagement from "./CouponManagement";

import AddonManagement from "./AddonManagement";

import ResourceManagement from "./ResourceManagement";

import EmployeeAvailabilityManagement from "./EmployeeAvailabilityManagement";

import ShiftTemplateManager from "./ShiftTemplateManager";



/* Calendars & booking panels */

import AllEmployeeSlotsCalendar from "../ManagerSlots";

import ClientBookingView from "./ClientBookingView";

import ManagerBookings from "./ManagerBookings";
import MarketingCampaignsTab from "./MarketingCampaignsTab";

/* Payments (enterprise-grade view) */
import ManagerPaymentsView from "./ManagerPaymentsView";
import ManagerManualPayments from "./ManagerManualPayments";



/* Enterprise Analytics (embedded in modal) */

import EnterpriseAnalytics from "./EnterpriseAnalytics";

import useStripeConnectStatus from "../../../hooks/useStripeConnectStatus";

import { stripeConnect } from "../../../utils/api";



/**

 * Modal-launch dashboard:

 *  - Tabs act as launchers; content opens inside a dialog

 *  - Analytics opens the EnterpriseAnalytics suite in the same dialog

 */

const SecondNewManagementDashboard = ({
  token,
  supportMode = false,
  supportCapabilities = [],
}) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const location = useLocation();

  const fullScreen = useMediaQuery(theme.breakpoints.down("md"));
  const isCompactTabs = useMediaQuery(theme.breakpoints.down("md"));
  const isSmallScreen = useMediaQuery(theme.breakpoints.down("sm"));



  // top bar highlight (pure UX) — no tab selected initially

  const [tabIndex, setTabIndex] = useState(false);



  // which modal is open: number (panel index) or "analytics"

  const [openIndex, setOpenIndex] = useState(null);
  const [dialogFullscreen, setDialogFullscreen] = useState(false);



  // remember which modals have been opened (for lazy mount)

  const [mounted, setMounted] = useState({});



  // Enterprise Analytics initial tab (keep but default to 0)

  const {

    status: connectStatus,

    loading: connectLoading,

    needsOnboarding,

    refresh: refreshConnect,

  } = useStripeConnectStatus({ auto: !supportMode });

  const [connectAction, setConnectAction] = useState(null);

  const [connectError, setConnectError] = useState("");

  const runConnectAction = useCallback(

    async (action) => {

      setConnectAction(action);

      setConnectError("");

      try {

        let response;

        if (action === "start") {

          response = await stripeConnect.startOnboarding();

        } else if (action === "refresh") {

          response = await stripeConnect.refreshOnboardingLink();

        } else {

          response = await stripeConnect.dashboardLogin();

        }

        const link =

          response?.url ||

          response?.onboarding_url ||

          response?.refresh_url ||

          response?.account_link ||

          response?.account_link_url ||

          response?.login_url;

        if (link && typeof window !== "undefined") {

          const target = action === "dashboard" ? "_blank" : "_self";

          if (target === "_self") {

            window.location.href = link;

          } else {

            window.open(link, target);

          }

        } else {

          setConnectError(t("manager.advanced.stripe.errors.noLink"));

        }

        await refreshConnect();



} catch (err) {

  const fallbackMessage = t("manager.advanced.stripe.errors.generic");

  const message =

    err?.displayMessage ||

    err?.response?.data?.error ||

    err?.message ||

    fallbackMessage;



  setConnectError(message);

} finally {



        setConnectAction(null);

      }

    },

    [refreshConnect]

  );

  const handleStartOnboarding = useCallback(

    () => runConnectAction("start"),

    [runConnectAction]

  );

  const handleRefreshLink = useCallback(

    () => runConnectAction("refresh"),

    [runConnectAction]

  );

  const handleDashboardLogin = useCallback(

    () => runConnectAction("dashboard"),

    [runConnectAction]

  );

  const connectContext = useMemo(

    () => ({

      status: connectStatus,

      loading: connectLoading,

      needsOnboarding,

      refresh: refreshConnect,

      startOnboarding: handleStartOnboarding,

      refreshLink: handleRefreshLink,

      openDashboard: handleDashboardLogin,

      action: connectAction,

    }),

    [

      connectStatus,

      connectLoading,

      needsOnboarding,

      refreshConnect,

      handleStartOnboarding,

      handleRefreshLink,

      handleDashboardLogin,

      connectAction,

    ]

  );

  const chargesEnabled = Boolean(connectStatus?.charges_enabled);

  const payoutsEnabled = Boolean(connectStatus?.payouts_enabled);

  const connectBannerSeverity = chargesEnabled ? "success" : "warning";

  const connectActionPending = Boolean(connectAction);

  const requirementsDue = Array.isArray(connectStatus?.requirements_due)

    ? connectStatus.requirements_due.length

    : 0;

const payoutsStatusKey = payoutsEnabled ? "enabled" : "pending";



const connectSummary = chargesEnabled

  ? t("manager.advanced.stripe.summaryCharges", {

      status: t(`manager.advanced.stripe.payouts.${payoutsStatusKey}`),

    })

  : t("manager.advanced.stripe.summaryDisabled");

  const primaryActionKey = needsOnboarding ? "start" : "dashboard";

  const primaryConnectAction = needsOnboarding ? handleStartOnboarding : handleDashboardLogin;

const openingLabel = t("manager.advanced.stripe.actions.opening");



const primaryActionLabel =

  connectAction === primaryActionKey

    ? openingLabel

    : needsOnboarding

      ? t("manager.advanced.stripe.actions.finishSetup")

      : t("manager.advanced.stripe.actions.openDashboard");



const refreshLabel =

  connectAction === "refresh"

    ? t("manager.advanced.stripe.actions.refreshing")

    : t("manager.advanced.stripe.actions.resume");



const startLinkLabel =

  connectAction === "start"

    ? openingLabel

    : t("manager.advanced.stripe.actions.newLink");





  const disablePrimary = connectActionPending && connectAction !== primaryActionKey;

  const disableRefresh = connectActionPending && connectAction !== "refresh";

  const disableStartLink = connectActionPending && connectAction !== "start";



const openAnalytics = useCallback(() => {

  setOpenIndex("analytics");
  setDialogFullscreen(false);

}, []);



const panels = useMemo(

  () => {
    const items = [

    {
      key: "services",

      label: t("manager.advanced.panels.services"),

      icon: <DesignServicesIcon />,

      element: <ServiceManagement token={token} supportMode={supportMode} />,

    },

    {
      key: "products",

      label: t("manager.advanced.panels.products"),

      icon: <ShoppingBagIcon />,

      element: (
        <ProductManagement
          token={token}
          supportMode={supportMode}
          canManageShipping={supportCapabilities.includes("shipping_manage")}
        />
      ),

    },

    {
      key: "product-orders",

      label: t("manager.advanced.panels.productOrders"),

      icon: <Inventory2Icon />,

      element: <ManagerProductOrdersView token={token} connect={connectContext} />,

    },
    {
      key: "digital-products",

      label: t("manager.advanced.panels.digitalProducts", "Digital Products"),

      icon: <AutoAwesomeMosaicIcon />,

      element: <DigitalProductsWorkspace token={token} supportMode={supportMode} />,

    },
    {
      key: "easypost-shipping",

      label: t("manager.advanced.panels.deliveryShipping", "Delivery & Shipping"),

      icon: <LocalShippingIcon />,

      element: <EasyPostShippingSettingsPanel token={token} compact />,

    },

    {
      key: "assign-services",

      label: t("manager.advanced.panels.assignServices"),

      icon: <AssignmentIndIcon />,

      element: <ServiceAssignment token={token} />,

    },

    {
      key: "promotions",

      label: t("manager.advanced.panels.promotions"),

      icon: <LocalOfferIcon />,

      element: <CouponManagement token={token} />,

    },

    {
      key: "campaigns",

      label: t("manager.advanced.panels.campaigns"),

      icon: <CampaignIcon />,

      element: <MarketingCampaignsTab />,

    },

    {
      key: "addons",

      label: t("manager.advanced.panels.addons"),

      icon: <AddCircleOutlineIcon />,

      element: <AddonManagement token={token} />,

    },

    {
      key: "slots",

      label: t("manager.advanced.panels.slots"),

      icon: <EventAvailableIcon />,

      element: <AllEmployeeSlotsCalendar token={token} expanded={fullScreen || dialogFullscreen}
        onExpand={fullScreen ? undefined : () => setDialogFullscreen(value => !value)} />,
      hideDefaultActions: true,
      dialogScroll: "body",

    },

    {
      key: "resources",

      label: t("manager.advanced.panels.resources"),

      icon: <Inventory2Icon />,

      element: <ResourceManagement token={token} />,

    },

    {
      key: "employee-availability",

      label: t("manager.advanced.panels.employeeAvailability"),

      icon: <AccessTimeIcon />,

      element: <EmployeeAvailabilityManagement token={token} />,

    },

    {
      key: "shift-templates",

      label: t("manager.advanced.panels.shiftTemplates"),

      icon: <ViewWeekIcon />,

      element: <ShiftTemplateManager token={token} />,

    },

    {
      key: "client-bookings",

      label: t("manager.advanced.panels.clientBookings"),

      icon: <BookOnlineIcon />,

      element: <ClientBookingView />,
      hideDefaultActions: true,
      dialogMaxWidth: "lg",
      dialogScroll: "body",

    },

    {
      key: "manager-bookings",

      label: t("manager.advanced.panels.managerBookings"),

      icon: <ListAltIcon />,

      element: <ManagerBookings connect={connectContext} />,

    },

    {
      key: "manual-payments",

      label: "Manual Payments / Invoices",

      icon: <PaymentsIcon />,

      element: <ManagerManualPayments />,

    },

    {
      key: "payments",

      label: t("manager.advanced.panels.payments"),

      icon: <PaymentsIcon />,

      element: <ManagerPaymentsView token={token} connect={connectContext} />,

    },

    {

      label: t("manager.advanced.panels.analytics"),

      icon: <InsightsIcon />,

      element: (

        <Paper

          variant="outlined"

          sx={{

            p: 3,

            borderRadius: 1,

            background:

              "linear-gradient(135deg, rgba(0,0,0,0.02) 0%, rgba(0,0,0,0.04) 100%)",

          }}

        >

          <Typography variant="h6" fontWeight={700}>

            {t("manager.advanced.analyticsCard.title")}

          </Typography>

          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>

            {t("manager.advanced.analyticsCard.description")}

          </Typography>



          <Stack direction="row" spacing={1.5} sx={{ mt: 2, flexWrap: "wrap" }}>

            <Button

              variant="contained"

              startIcon={<InsightsIcon />}

              onClick={openAnalytics}

            >

              {t("manager.advanced.analyticsCard.launch")}

            </Button>



            <Button variant="outlined" component={RouterLink} to="/manager/analytics">

              {t("manager.advanced.analyticsCard.openFullPage")}

            </Button>

          </Stack>

        </Paper>

      ),

    },

    ];
    if (!supportMode) return items;
    const allowedPanels = new Set(getSupportCommercePanels(supportCapabilities));
    return items.filter((panel) => allowedPanels.has(panel.key));
  },

  [token, connectContext, openAnalytics, supportCapabilities, supportMode, t, fullScreen, dialogFullscreen]

);




  const handleOpen = (idx) => {

    setTabIndex(idx);

    setOpenIndex(idx);

    setMounted((m) => ({ ...m, [idx]: true }));

  };

  useEffect(() => {
    const search = new URLSearchParams(location.search);
    const requestedPanel = search.get("panel") || "";
    if (!requestedPanel) return;
    const idx = panels.findIndex((panel) => panel.key === requestedPanel);
    if (idx < 0) return;
    setTabIndex(idx);
    setOpenIndex(idx);
    setMounted((m) => ({ ...m, [idx]: true }));
  }, [location.search, panels]);



  const handleClose = () => {
    setOpenIndex(null);
    setDialogFullscreen(false);
  };



  // derive dialog header icon/label

  const dialogIcon =

    openIndex === "analytics"

      ? <InsightsIcon />

      : openIndex !== null && typeof openIndex === "number"

      ? panels[openIndex]?.icon

      : null;



  const dialogLabel =

    openIndex === "analytics"

      ? t("manager.advanced.dialog.analyticsTitle")

      : openIndex !== null && typeof openIndex === "number"

      ? panels[openIndex]?.label

      : "";

  const activePanel =
    openIndex !== null && typeof openIndex === "number" ? panels[openIndex] : null;
  const hideDialogActions =
    openIndex !== null &&
    typeof openIndex === "number" &&
    Boolean(panels[openIndex]?.hideDefaultActions);


  const analyticsImmersive =

    dialogFullscreen && !fullScreen;
  const analyticsOpen = openIndex === "analytics";
  const slotsOpen = activePanel?.key === "slots";
  const { active: signature } = useSignature();
  const bookingPanel = signature && ["slots", "employee-availability", "client-bookings", "manager-bookings", "payments"].includes(activePanel?.key);
  const immersiveBodyScroll =
    activePanel?.dialogScroll === "body" && (fullScreen || analyticsImmersive);
  const dialogScrollMode = immersiveBodyScroll
    ? "paper"
    : activePanel?.dialogScroll || "paper";

  const primaryTabCount = 10;
  const overflowPanels = !isCompactTabs ? panels.slice(primaryTabCount) : [];



  return (

    <Container maxWidth="xl" sx={{ py: 3 }}>

      {/* Header */}

      <Paper

        elevation={0}

        sx={{

          p: 3,

          mb: 2,

          borderRadius: 1,

          background:

            "linear-gradient(135deg, rgba(25,118,210,0.1) 0%, rgba(25,118,210,0.04) 100%)",

          border: "1px solid",

          borderColor: "divider",

        }}

      >

        <Stack

          direction={{ xs: "column", md: "row" }}

          spacing={2}

          alignItems={{ xs: "flex-start", md: "center" }}

          justifyContent="space-between"

        >

          <Box>

            <Typography variant="h4" fontWeight={800}>

              {t("manager.advanced.heading")}

            </Typography>

            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>

              {supportMode
                ? "Manage only the services, products, and delivery settings approved for this support session."
                : "Configure services, staff, and schedules. Review bookings, handle charges & refunds, and open analytics in place."}

            </Typography>

          </Box>



          {/* Quick actions */}

          {!supportMode && <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            flexWrap="wrap"
            sx={{ width: { xs: "100%", md: "auto" } }}
          >

            <Button

              variant="contained"

              startIcon={<PaymentsIcon />}

              component={RouterLink}

              to="/manager/payments"

              fullWidth={isSmallScreen}

            >

              {t("manager.advanced.quickActions.payments")}

            </Button>

            <Button

              variant="outlined"

              startIcon={<InsightsIcon />}

              onClick={openAnalytics}

              fullWidth={isSmallScreen}

            >

              {t("manager.advanced.quickActions.analytics")}

            </Button>

          </Stack>}

        </Stack>

      </Paper>



      {/* Stripe Connect status */}

      {!supportMode && (connectLoading ? (

        <Alert severity="info" sx={{ mb: 2 }}>

          {t("manager.advanced.stripe.loading")}

        </Alert>

      ) : (

        <Alert severity={connectBannerSeverity} sx={{ mb: 2 }}>

          <Stack

            direction={{ xs: "column", md: "row" }}

            spacing={2}

            alignItems={{ xs: "flex-start", md: "center" }}

            justifyContent="space-between"

          >

            <Box>

              <Typography variant="subtitle1" fontWeight={700}>

                {t("manager.advanced.stripe.title")}

              </Typography>

              <Typography variant="body2" color="text.secondary">

                {connectSummary}

              </Typography>

              {needsOnboarding && requirementsDue > 0 ? (

                <Typography variant="caption" color="text.secondary">

                  {t("manager.advanced.stripe.requirements", { count: requirementsDue })}

                </Typography>

              ) : null}

            </Box>

            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1}
              flexWrap="wrap"
            >

              <Button

                variant="contained"

                onClick={primaryConnectAction}

                disabled={disablePrimary}
                fullWidth={isSmallScreen}

              >

                {primaryActionLabel}

              </Button>

              <Button

                variant="outlined"

                onClick={handleRefreshLink}

                disabled={disableRefresh}
                fullWidth={isSmallScreen}

              >

                {refreshLabel}

              </Button>

              {!needsOnboarding ? (

                <Button

                  variant="text"

                  onClick={handleStartOnboarding}

                  disabled={disableStartLink}
                  fullWidth={isSmallScreen}

                >

                  {startLinkLabel}

                </Button>

              ) : null}

            </Stack>

          </Stack>

        </Alert>

      ))}

      {!supportMode && connectError ? (

        <Alert severity="error" sx={{ mb: 2 }}>

          {connectError}

        </Alert>

      ) : null}



      {/* Modal-launch Tabs */}

      <Paper

        elevation={0}

        sx={{

          borderRadius: 1,

          border: "1px solid",

          borderColor: "divider",

          p: 1,

        }}

      >

        {isCompactTabs ? (

          <Stack spacing={1} sx={{ p: { xs: 1, sm: 2 } }}>

            {panels.map((p, idx) => (

              <Button

                key={p.label}

                variant="outlined"

                startIcon={p.icon}

                onClick={() => handleOpen(idx)}

                fullWidth

                sx={{ justifyContent: "flex-start" }}

              >

                {p.label}

              </Button>

            ))}

          </Stack>

        ) : (

          <Tabs

            value={tabIndex}

            onChange={(_, idx) => handleOpen(idx)}

            variant="scrollable"

            scrollButtons="auto"

            allowScrollButtonsMobile

            sx={{

              ".MuiTab-root": { textTransform: "none", minHeight: 48 },

              ".MuiTabs-indicator": { height: 3 },

            }}

          >

            {panels.slice(0, primaryTabCount).map((p, idx) => (

              <Tab

                key={idx}

                icon={p.icon}

                iconPosition="start"

                label={p.label}

              />

            ))}

          </Tabs>

        )}



        <Divider sx={{ mt: 1 }} />



        <Box sx={{ p: { xs: 1, sm: 2, md: 2.5 } }}>
          {overflowPanels.length > 0 ? (
            <Stack
              direction="row"
              spacing={1}
              useFlexGap
              flexWrap="wrap"
              alignItems="center"
            >
              {overflowPanels.map((panel, idx) => (
                <Button
                  key={panel.label}
                  variant="text"
                  startIcon={panel.icon}
                  onClick={() => handleOpen(primaryTabCount + idx)}
                  sx={{
                    justifyContent: "flex-start",
                    textTransform: "none",
                    fontWeight: 600,
                    color: "text.secondary",
                    borderRadius: 1,
                    px: 1.25,
                    minHeight: 40,
                  }}
                >
                  {panel.label}
                </Button>
              ))}
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary">
              {t("manager.advanced.tabsHint")}
            </Typography>
          )}
        </Box>

      </Paper>



      {/* Shared modal */}

      <Dialog

        open={openIndex !== null}

        onClose={handleClose}

        fullScreen={fullScreen || analyticsImmersive}
        scroll={dialogScrollMode}

        fullWidth

        maxWidth={slotsOpen ? false : activePanel?.dialogMaxWidth || "xl"}

        PaperProps={{

          sx: {

            borderRadius: fullScreen || analyticsImmersive ? 0 : 2,

            overflow: immersiveBodyScroll ? "auto" : "hidden",
            overflowY: immersiveBodyScroll ? "auto" : undefined,
            width: analyticsImmersive ? "100vw" : slotsOpen && !fullScreen ? "calc(100vw - 32px)" : undefined,
            maxWidth: analyticsImmersive ? "100vw" : slotsOpen ? "100vw" : undefined,
            ...(slotsOpen && !fullScreen && !analyticsImmersive ? { m: 2 } : {}),
            height: analyticsOpen ? (analyticsImmersive ? "100vh" : "calc(100vh - 48px)") : undefined,
            maxHeight: analyticsOpen ? (analyticsImmersive ? "100vh" : "calc(100vh - 48px)") : undefined,
            display: analyticsOpen ? "flex" : undefined,
            flexDirection: analyticsOpen ? "column" : undefined,
            alignSelf: activePanel?.dialogScroll === "body" ? "flex-start" : undefined,
            overscrollBehavior: immersiveBodyScroll ? "contain" : undefined,

          },

        }}

      >

        <DialogTitle

          sx={{

            py: analyticsImmersive || (isSmallScreen && activePanel?.key === "slots") ? 1 : 1.5,

            pr: bookingPanel ? 9 : 14,
            ...(bookingPanel && { borderTop: "3px solid #ef8136", pl: 2,
              "& .analytics-dialog-controls": { opacity: 1 },
            }),

            position: "sticky",

            top: 0,

            zIndex: 2,

            bgcolor: "background.paper",

            borderBottom: "1px solid",

            borderColor: "divider",
            "& .analytics-dialog-controls": {
              opacity: bookingPanel ? 1 : { xs: 1, md: 0.15 },
              transform: "translateY(-2px)",
              transition: "opacity 160ms ease, transform 160ms ease",
            },
            "& .analytics-dialog-control-label": {
              maxWidth: { xs: 120, md: 0 },
              opacity: { xs: 1, md: 0 },
              overflow: "hidden",
              whiteSpace: "nowrap",
              transition: "max-width 160ms ease, opacity 160ms ease",
            },
            "&:hover .analytics-dialog-controls": {
              opacity: 1,
              transform: "translateY(0)",
            },
            "&:hover .analytics-dialog-control-label": {
              maxWidth: 120,
              opacity: 1,
            },

          }}

        >

          <Stack direction="row" alignItems="center" spacing={1.5}>

            {dialogIcon}

            <Typography variant="h6" fontWeight={700}>

              {dialogLabel}

            </Typography>

          </Stack>

          <Stack

            className="analytics-dialog-controls"

            direction="row"

            spacing={0.5}

            sx={{

              position: "absolute",

              right: 8,

              top: 8,

              alignItems: "center",

              bgcolor: "rgba(255,255,255,0.88)",

              backdropFilter: "blur(10px)",

              border: "1px solid",

              borderColor: "divider",

              borderRadius: 1,

              p: 0.5,

              boxShadow: "0 10px 26px rgba(15, 23, 42, 0.10)",

            }}

          >

            {openIndex !== null && !fullScreen ? (
              <>
                <IconButton

                  aria-label={analyticsImmersive ? "Exit full page" : "Open full page"}

                  onClick={() => setDialogFullscreen((prev) => !prev)}

                  size="small"

                  sx={{ color: "text.secondary" }}

                >

                  {analyticsImmersive ? <CloseFullscreenIcon fontSize="small" /> : <OpenInFullIcon fontSize="small" />}

                </IconButton>

                <Typography
                  className="analytics-dialog-control-label"
                  variant="caption"
                  sx={{ color: "text.secondary", fontWeight: 600, mr: 0.25 }}
                >
                  {analyticsImmersive ? "Windowed" : "Full page"}
                </Typography>
              </>

            ) : null}

            <IconButton

              aria-label="close"

              onClick={handleClose}

              size="small"

              sx={{ color: "text.secondary" }}

            >

              <CloseIcon fontSize="small" />

            </IconButton>

          </Stack>

        </DialogTitle>



        <DialogContent

          dividers

          sx={{

            p: slotsOpen ? { xs: 0.5, sm: 1 } : { xs: 1.5, sm: 2.5, md: 3 },
            ...(bookingPanel && { pb: "max(12px, env(safe-area-inset-bottom))", minWidth: 0 }),

            maxHeight:
              analyticsOpen
                ? "none"
                :
              activePanel?.dialogScroll === "body"
                ? "none"
                : analyticsImmersive
                ? "calc(100vh - 72px)"
                : "calc(100vh - 160px)",

            overflow:
              activePanel?.dialogScroll === "body" && !immersiveBodyScroll
                ? "visible"
                : "auto",
            display: "flex",
            flexDirection: "column",
            flex: analyticsOpen ? "1 1 auto" : undefined,
            minHeight: analyticsOpen ? 0 : undefined,
            overscrollBehavior: analyticsOpen ? "contain" : undefined,

            bgcolor: hideDialogActions ? "background.paper" : "background.default",
            "&::-webkit-scrollbar": {
              width: 10,
            },
            "&::-webkit-scrollbar-thumb": {
              backgroundColor: "rgba(15, 23, 42, 0.16)",
              borderRadius: 1,
              border: "2px solid transparent",
              backgroundClip: "padding-box",
            },

          }}

        >

          {openIndex === "analytics" ? (

            <Box sx={{ minHeight: 0, width: "100%" }}>
              <EnterpriseAnalytics defaultTab={0} />
            </Box>

          ) : openIndex !== null && typeof openIndex === "number" && mounted[openIndex] ? (

            panels[openIndex].element

          ) : null}

        </DialogContent>



        <DialogActions

          sx={{

            px: { xs: 1.5, sm: 2.5, md: 3 },

            py: 1.5,

            borderTop: "1px solid",

            borderColor: "divider",

            bgcolor: "background.paper",
            display: analyticsImmersive || hideDialogActions ? "none" : "flex",

          }}

        >

          <Button onClick={handleClose} variant="outlined">

            {t("manager.advanced.dialog.close")}

          </Button>

        </DialogActions>

      </Dialog>

    </Container>

  );

};



export default SecondNewManagementDashboard;
