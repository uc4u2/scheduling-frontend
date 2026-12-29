// src/App.js
import React, { useState, useMemo, createContext, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, useLocation, useParams, Navigate, matchPath, Outlet } from "react-router-dom";
import { ThemeProvider, CssBaseline, Box, Toolbar, Typography } from "@mui/material";
import { createTheme } from "@mui/material/styles";
import { SnackbarProvider } from "notistack";
import RouteTracker from "./analytics/RouteTracker";

// ðŸŽ¨ Themes
import {
  coolTheme, darkTheme, navyTheme, sunsetTheme,
  aquaTheme, forestTheme, roseTheme, slateTheme,
  goldTheme, skyTheme, lavenderTheme, mintTheme, coralTheme,
  crimsonTheme, charcoalTheme, coffeeTheme, sunflowerTheme, eggplantTheme,
  emeraldNightTheme,
  slateDuskTheme,
  tealTwilightTheme,
  cinderBlueTheme,
  amberSmokeTheme,
  plumMistTheme,
} from "./theme";

import { getTenantHostMode, normalizeDomain } from "./utils/tenant";
import api, { publicSite, API_BASE_URL } from "./utils/api";
import {
  buildPublishedWebsiteUrl,
  inferPagePathFromLocation,
  isPublicTenantGatewayEnabled,
  shouldUseNextJsPublicRenderer,
} from "./utils/publicWebsite";
import { getSupportWorkspaceContext } from "./utils/supportWorkspaceAccess";
import { normalizeClientOrderReturnPath } from "./utils/transactionalFrameBridge";

// Components
import WorkspaceShell from "./components/signature/WorkspaceShell";
import { SignatureBoundary } from "./components/signature/Signature";
import Footer from "./components/Footer";
import PublicLayout from "./layouts/PublicLayout";
import LandingLayout from "./layouts/LandingLayout";
import LandingPage from "./landing/pages/LandingPage";
import BillingUpgradeController from "./components/billing/BillingUpgradeController";
import { BillingBannerProvider } from "./components/billing/BillingBannerContext";
import BillingSuccessPage from "./pages/billing/BillingSuccessPage";
import BillingCancelPage from "./pages/billing/BillingCancelPage";
import SubscriptionPaymentInvitePage from "./pages/billing/SubscriptionPaymentInvitePage";
import UpgradeBridgePage from "./pages/UpgradeBridgePage";
import FeaturePage from "./landing/pages/FeaturePage";
import WorkforcePage from "./landing/pages/WorkforcePage";
import ZapierPage from "./landing/pages/ZapierPage";
import DocsPage from "./landing/pages/DocsPage";
import StatusPage from "./landing/pages/StatusPage";
import BlogPage from "./landing/pages/BlogPage";
import DemoPage from "./landing/pages/DemoPage";
import StaffingFormulasPage from "./landing/pages/resources/StaffingFormulasPage";
import PayrollComplianceWebinarPage from "./landing/pages/webinars/PayrollComplianceWebinarPage";
import AboutPage from "./landing/pages/AboutPage";
import ContactPage from "./landing/pages/ContactPage";
import FAQPage from "./landing/pages/FAQPage";
import WebsiteBuilderPage from "./landing/pages/WebsiteBuilderPage";
import PlatformPage from "./landing/pages/PlatformPage";
import PricingPage from "./landing/pages/PricingPage";
import BookingHubPage from "./landing/pages/booking/BookingHubPage";
import SalonBookingPage from "./landing/pages/booking/SalonBookingPage";
import SpaBookingPage from "./landing/pages/booking/SpaBookingPage";
import TutorBookingPage from "./landing/pages/booking/TutorBookingPage";
import DoctorBookingPage from "./landing/pages/booking/DoctorBookingPage";
import BlogCategoryPage from "./landing/pages/blog/BlogCategoryPage";
import ClientJourneyPage from "./landing/pages/blog/ClientJourneyPage";
import BlogPostPage from "./landing/pages/blog/BlogPostPage";
import MarketingHubPage from "./landing/pages/marketing/MarketingHubPage";
import MarketingCampaignsPage from "./landing/pages/marketing/MarketingCampaignsPage";
import MarketingAnalyticsPage from "./landing/pages/marketing/MarketingAnalyticsPage";
import MarketingClientsPage from "./landing/pages/marketing/MarketingClientsPage";
import ComparisonPage from "./landing/pages/compare/ComparisonPage";
import CompareHubPage from "./landing/pages/compare/CompareHubPage";
import AlternativesHubPage from "./landing/pages/compare/AlternativesHubPage";
import PlatformAdminLogin from "./admin/PlatformAdminLogin";
import PlatformAdminResetPassword from "./admin/PlatformAdminResetPassword";
import PlatformAdminShell from "./admin/PlatformAdminShell";
import PlatformHealthPage from "./admin/pages/PlatformHealthPage";
import SearchPage from "./admin/pages/SearchPage";
import Tenant360Page from "./admin/pages/Tenant360Page";
import SalesRepsPage from "./admin/pages/SalesRepsPage";
import SalesDealsPage from "./admin/pages/SalesDealsPage";
import SalesLedgerPage from "./admin/pages/SalesLedgerPage";
import AuditLogsPage from "./admin/pages/AuditLogsPage";
import SalesPayoutsPage from "./admin/pages/SalesPayoutsPage";
import SalesPayoutDetailPage from "./admin/pages/SalesPayoutDetailPage";
import SalesCommissionRulesPage from "./admin/pages/SalesCommissionRulesPage";
import AICommerceCopilotMonetizationPage from "./admin/pages/AICommerceCopilotMonetizationPage";
import AdminTeamPage from "./admin/pages/AdminTeamPage";
import AdminTicketsPage from "./admin/pages/AdminTicketsPage";
import AdminTicketDetailPage from "./admin/pages/AdminTicketDetailPage";
import SalesCRMPage from "./admin/pages/SalesCRMPage";
import PredictionAdminPage from "./admin/pages/PredictionAdminPage";
import OffersPromotionsPage from "./admin/pages/OffersPromotionsPage";
import SalesLogin from "./sales/SalesLogin";
import SalesForgotPassword from "./sales/SalesForgotPassword";
import SalesResetPassword from "./sales/SalesResetPassword";
import SalesShell from "./sales/SalesShell";
import SalesAgreementPage from "./sales/pages/SalesAgreementPage";
import SalesSummaryPage from "./sales/pages/SalesSummaryPage";
import SalesRepDealsPage from "./sales/pages/SalesDealsPage";
import SalesCustomersPage from "./sales/pages/SalesCustomersPage";
import SalesRepLedgerPage from "./sales/pages/SalesLedgerPage";
import SalesRepPayoutsPage from "./sales/pages/SalesPayoutsPage";
import SalesLeadQueuePage from "./sales/pages/SalesLeadQueuePage";
import SalesInboundWorkspacePage from "./sales/pages/SalesInboundWorkspacePage";
import SalesRepProfilePage from "./admin/pages/SalesRepProfilePage";
import AccountDeletionPage from "./landing/pages/legal/AccountDeletionPage";
import SecurityPage from "./landing/pages/legal/SecurityPage";
import SupportAccessConsentPage from "./landing/pages/legal/SupportAccessConsentPage";
import PayrollOverviewPage from "./landing/pages/payroll/PayrollOverviewPage";
import CanadaPayrollPage from "./landing/pages/payroll/CanadaPayrollPage";
import USPayrollPage from "./landing/pages/payroll/USPayrollPage";
import ROEToolPage from "./landing/pages/payroll/ROEToolPage";
import T4ToolPage from "./landing/pages/payroll/T4ToolPage";
import W2ToolPage from "./landing/pages/payroll/W2ToolPage";
import PayslipPortalPage from "./landing/pages/payroll/PayslipPortalPage";
import XeroCallback from "./pages/XeroCallback";
import Login from "./Login";
import Register from "./Register";
import OwnerActivationPage from "./OwnerActivationPage";
import ForgotPassword from "./ForgotPassword";
import ResetPassword from "./ResetPassword";
import RecruiterDashboard from "./RecruiterDashboard";
import RecruiterInvitationsPage from "./pages/recruiter/RecruiterInvitationsPage";
import RecruiterQuestionnairesPage from "./pages/recruiter/RecruiterQuestionnairesPage";
import RecruiterUpcomingMeetingsPage from "./pages/recruiter/RecruiterUpcomingMeetingsPage";
import RecruiterPublicLinkPage from "./pages/recruiter/PublicLinkPage";
import RecruiterMyTimePage from "./pages/recruiter/RecruiterMyTimePage";
import RecruiterHomePage from "./pages/recruiter/RecruiterHomePage";
import RecruiterMyTrainingPage from "./pages/recruiter/RecruiterMyTrainingPage";
import RecruiterCommunicationsPage from "./pages/recruiter/RecruiterCommunicationsPage";
import RecruiterMyCalendarPage from "./pages/recruiter/RecruiterMyCalendarPage";
import EmployeeAiAssistantPage from "./pages/recruiter/EmployeeAiAssistantPage";
import RecruiterFieldPhotosPage from "./pages/recruiter/RecruiterFieldPhotosPage";
import RecruiterCandidateSearchPage from "./pages/recruiter/RecruiterCandidateSearchPage";
import EmployeeWorkOrdersPage from "./pages/finance/employee/EmployeeWorkOrdersPage";
import EmployeeFieldReportsPage from "./pages/finance/employee/EmployeeFieldReportsPage";
import PublicEstimatePage from "./pages/finance/public/PublicEstimatePage";
import ManagerDashboard from "./ManagerDashboard";
import CandidateBooking from "./CandidateBooking";
import CancelBooking from "./CancelBooking";
import CalendarView from "./CalendarView";
import AnalyticsDashboard from "./AnalyticsDashboard";
import ManagerJobOpeningsPage from "./pages/manager/ManagerJobOpeningsPage";
import CandidateManagement from "./CandidateManagement";
import InterviewStages from "./InterviewStages";
import RecruiterCandidates from "./RecruiterCandidates";
import ChatBot from "./components/ui/ChatBot";
import RecruiterStats from "./RecruiterStats";
import AuditHistory from "./components/AuditHistory";
import MonthlyAttendanceCalendar from "./components/MonthlyAttendanceCalendar";
import AddRecruiter from "./AddRecruiter";
import EmployeeShiftView from "./pages/sections/EmployeeShiftView";
import OnboardingPage from "./pages/sections/management/OnboardingPage";
import AttendanceReportPage from "./pages/sections/management/AttendanceReportPage";
import CompanyProfile from "./pages/sections/CompanyProfile";
import PayrollRawPage from "./pages/sections/PayrollRawPage";
import PayrollAuditPage from "./pages/sections/PayrollAuditPage";
import RetirementPlanPage from "./pages/sections/RetirementPlanPage";
import Payroll from "./pages/sections/Payroll";
import EmployeeProfileForm from "./pages/Payroll/EmployeeProfileForm";
import PayrollDownloadPage from "./pages/sections/PayrollDownloadPage";
import EmployeePayslipPortal from "./pages/sections/EmployeePayslipPortal";
import DashboardShellGate from "./pages/client/DashboardShellGate";
import ClientDashboard from "./pages/ClientDashboard";
import PackageCheckoutReturn from "./pages/client/PackageCheckoutReturn";

// Website management
import WebsiteBuilder from "./pages/sections/management/WebsiteBuilder";
import WebsiteManager from "./pages/sections/management/WebsiteManager";
import AutoSiteBuilder from "./pages/sections/management/AutoSiteBuilder";
import LegacyWebsitePagesRedirect from "./pages/sections/management/LegacyWebsitePagesRedirect";
import WebsiteTemplates from "./pages/sections/management/WebsiteTemplates";
import InlineSiteEditor from "./pages/sections/management/InlineSiteEditor";
import ServiceManagement from "./pages/sections/management/ServiceManagement";
import EmployeeAvailabilityManagement from "./pages/sections/management/EmployeeAvailabilityManagement";
import StripeConnectReturn from "./pages/sections/management/StripeConnectReturn";
// UI Enhancements

// CLIENT PORTAL (canonical public page)
import CompanyPublic from "./pages/client/CompanyPublic";
import PublicClientAuth from "./pages/client/PublicClientAuth";
import TenantTransactionalShell from "./pages/client/TenantTransactionalShell";
import TenantLegacySiteFrame from "./pages/client/TenantLegacySiteFrame";
import ServiceList from "./pages/client/ServiceList";
import ServiceDetails from "./pages/client/ServiceDetails";
import EmployeeList from "./pages/client/EmployeeList";
import EmployeeProfile from "./pages/client/EmployeeProfile";
import EmployeeBooking from "./pages/client/EmployeeBooking";
import BookingConfirmation from "./pages/client/BookingConfirmation";
import ClientBookingHistory from "./pages/client/ClientBookingHistory";
import ClientPaymentMethods from "./pages/client/ClientPaymentMethods";
import ClientUpdateCardPage from "./pages/client/ClientUpdateCardPage";
import ClientPackages from "./pages/client/ClientPackages";
import ClientProfileSettings from "./pages/client/ClientProfileSettings";
import ClientReviews from "./pages/client/ClientReviews";
import ClientSupport from "./pages/client/ClientSupport";
import MeetWithArtistPage from "./pages/client/MeetWithArtistPage";
import ClientCancelBooking from "./pages/client/ClientCancelBooking";
import { ClientRescheduleGateway, ClientCancelGateway } from "./pages/client/ClientBookingGateways";
import CandidateIntakePage from "./pages/CandidateIntakePage";
import PublicJobsListPage from "./pages/public/PublicJobsListPage";
import PublicJobDetailPage from "./pages/public/PublicJobDetailPage";
import DocumentRequestUploadPage from "./pages/public/DocumentRequestUploadPage";
import ClientPhotoGalleryPage from "./pages/public/ClientPhotoGalleryPage";
import WorkOrderTrackingPage from "./pages/public/WorkOrderTrackingPage";
import EmailSdrUnsubscribeRedirectPage from "./pages/public/EmailSdrUnsubscribeRedirectPage";
import CandidateLoginCallbackPage from "./pages/candidate/CandidateLoginCallbackPage";
import CandidateDashboardPage from "./pages/candidate/CandidateDashboardPage";
import ClientRescheduleBooking from "./pages/client/ClientRescheduleBooking";
const Checkout = React.lazy(() => import("./pages/client/Checkout"));
import ProductList from "./pages/client/ProductList";
import ProductDetails from "./pages/client/ProductDetails";
import MyBasket from "./pages/client/MyBasket";
import PublicReview from "./pages/client/PublicReview";
import PublicAppointmentPayPage from "./pages/client/PublicAppointmentPayPage";
import PublicTip from "./pages/client/PublicTip";
import { useEmbedConfig } from "./embed";
import ManagerPaymentsView from "./pages/sections/management/ManagerPaymentsView";
import KioskPayPage from "./pages/kiosk/KioskPayPage";
import KioskSuccessPage from "./pages/kiosk/KioskSuccessPage";
import EnterpriseAnalytics from "./pages/sections/management/EnterpriseAnalytics";
import MarketingCouponBridge from "./pages/client/MarketingCouponBridge";
import LayoutTuningLab from "./pages/sections/management/LayoutTuningLab";
import DomainHelpPage from "./landing/pages/help/DomainHelpPage";
import EnterpriseRetirementHelp from "./pages/help/EnterpriseRetirementHelp";
import IndustryDirectoryPage from "./landing/pages/IndustryDirectoryPage";
import SupportConsentPage from "./pages/sections/management/SupportConsentPage";
import AiAssistantConsentPage from "./pages/sections/AiAssistantConsentPage";
import AiAssistantApprovalsPage from "./pages/sections/AiAssistantApprovalsPage";
import { buildMarketingUrl } from "./config/origins";
import { isMobileAppMode, isNativeRuntime } from "./utils/runtime";
import { capturePredictionReferralFromSearch } from "./utils/predictionReferral";

export const ThemeModeContext = createContext({
  themeName: "cool",
  setThemeName: () => {},
});

const APP_MARKETING_PRICING_URL = `${buildMarketingUrl("/en/pricing")}?from=app`;
const APP_MARKETING_TERMS_URL = buildMarketingUrl("/en/terms");
const APP_MARKETING_USER_AGREEMENT_URL = buildMarketingUrl("/en/user-agreement");
const APP_MARKETING_PRIVACY_URL = buildMarketingUrl("/en/privacy");
const APP_MARKETING_COOKIE_URL = buildMarketingUrl("/en/cookie");
const APP_MARKETING_ACCEPTABLE_USE_URL = buildMarketingUrl("/en/acceptable-use");
const APP_MARKETING_DATA_PROCESSING_URL = buildMarketingUrl("/en/data-processing");
const SHOW_LOCAL_PRICING_PREVIEW = process.env.NODE_ENV !== "production";

const ExternalRedirect = ({ to }) => {
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.location.href = to;
    }
  }, [to]);
  return null;
};

const CompanyMarketingUnsubscribeBridge = () => {
  const { token = "" } = useParams();
  const location = useLocation();

  useEffect(() => {
    const base = String(API_BASE_URL || "").replace(/\/$/, "");
    if (!base || !token) return;
    window.location.replace(`${base}/public/company-marketing/unsubscribe/${encodeURIComponent(token)}${location.search || ""}`);
  }, [location.search, token]);

  return <Typography sx={{ mt: 5, textAlign: "center" }}>Redirecting...</Typography>;
};

const themeMap = {
  cool: coolTheme, dark: darkTheme, navy: navyTheme, sunset: sunsetTheme,
  aqua: aquaTheme, forest: forestTheme, rose: roseTheme, slate: slateTheme,
  gold: goldTheme, sky: skyTheme, lavender: lavenderTheme, mint: mintTheme,
  coral: coralTheme, crimson: crimsonTheme, charcoal: charcoalTheme,
  coffee: coffeeTheme, sunflower: sunflowerTheme, eggplant: eggplantTheme,
  emeraldNight: emeraldNightTheme,
  slateDusk: slateDuskTheme,
  tealTwilight: tealTwilightTheme,
  cinderBlue: cinderBlueTheme,
  amberSmoke: amberSmokeTheme,
  plumMist: plumMistTheme,
};

const MARKETING_PATHS = [
  '/',
  '/features',
  '/platform',
  '/pricing',
  '/website-builder',
  '/workforce',
  '/booking',
  '/booking/salon',
  '/booking/spa',
  '/booking/tutor',
  '/booking/doctor',
  '/marketing',
  '/marketing/email-campaigns',
  '/marketing/analytics-dashboard',
  '/marketing/clients-360',
  '/zapier',
  '/payroll',
  '/payroll/canada',
  '/payroll/usa',
  '/payroll/tools/roe',
  '/payroll/tools/t4',
  '/payroll/tools/w2',
  '/payslips',
  '/compare/adp',
  '/compare/gusto',
  '/about',
  '/contact',
  '/account-deletion',
  '/demo',
  '/faq',
  '/docs',
  '/help/domains',
  '/blog',
  '/blog/category/automation',
  '/blog/category/payroll',
  '/status',
  '/terms',
  '/privacy',
  '/cookie',
  '/acceptable-use',
  '/data-processing',
  '/security',
  '/user-agreement',
  '/legal/support-access-consent',
  '/industries',
];

const RESERVED_SLUG_PREFIXES = new Set([
  'about',
  'acceptable-use',
  'activate-owner',
  'admin',
  'sales',
  'analytics',
  'apply',
  'book-slot',
  'calendar',
  'cancel-booking',
  'client',
  'contact',
  'faq',
  'cookie',
  'dashboard',
  'data-processing',
  'forgot-password',
  'login',
  'manage',
  'manager',
  'booking',
  'payroll',
  'payslips',
  'pricing',
  'website-builder',
  'privacy',
  'recruiter',
  'recruiter-stats',
  'register',
  'upgrade',
  'reset-password',
  'security',
  'settings',
  'employee',
  'terms',
]);

// simple contrast helper
function pickTextOnBg(hex = "#1976d2") {
  const x = hex.replace("#", "");
  const r = parseInt(x.substring(0, 2), 16);
  const g = parseInt(x.substring(2, 4), 16);
  const b = parseInt(x.substring(4, 6), 16);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.6 ? "#111" : "#fff";
}


// Blocks a page if the feature is disabled in the public website payload.
// If disabled, it redirects to "/:slug".
const FeatureGate = ({ feature, children }) => {
  const { slug } = useParams();
  const [allow, setAllow] = React.useState(null); // null = loading

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Public, no headers needed
        const res = await api.get(`/api/public/${encodeURIComponent(slug)}/website`, {
          withCredentials: true,
        });
        const data = res.data;
        const nav = data?.nav_overrides || data?.settings?.nav_overrides || {};
        const allowed =
          feature === "services"
            ? false
            : feature === "reviews"
              ? nav.show_reviews_tab !== false
              : true;
        if (!cancelled) setAllow(allowed);
      } catch {
        // If we fail to read settings, default to allowing (or set to false if you prefer to block on error)
        if (!cancelled) setAllow(true);
      }
    })();
    return () => { cancelled = true; };
  }, [slug, feature]);

  if (allow === null) return null; // or a spinner
  if (!allow) {
    if (feature === "services") {
      return <Navigate to={`/${slug}?page=services-classic`} replace />;
    }
    return <Navigate to={`/${slug}`} replace />;
  }
  return <>{children}</>;
};

const RequireAuthRoute = ({ children }) => {
  const location = useLocation();
  const hasToken = Boolean(localStorage.getItem("token"));
  const hasSupportContext = getSupportWorkspaceContext(
    location.pathname,
    location.search
  ).valid;
  if (!hasToken && !hasSupportContext) {
    const next = `${location.pathname}${location.search || ""}${location.hash || ""}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  return <>{children}</>;
};

const MobileAppGate = () => {
  if (isMobileAppMode()) return <Outlet />;
  return <Navigate to="/manager/dashboard" replace />;
};

const LegacyMobileAppRedirect = () => {
  const location = useLocation();
  const role = (localStorage.getItem("role") || "").toLowerCase();
  const isEmployee = role === "employee" || role === "recruiter";

  const redirectTarget = (() => {
    switch (location.pathname) {
      case "/app":
      case "/app/today":
        return isEmployee ? "/employee/my-time" : "/manager/dashboard";
      case "/app/calendar":
        return isEmployee
          ? "/employee/my-calendar"
          : "/manager/dashboard?view=master-calendar";
      case "/app/shifts":
        return isEmployee
          ? "/employee/my-time"
          : "/manager/dashboard?view=team";
      case "/app/bookings":
        return isEmployee
          ? "/employee/upcoming-meetings"
          : "/manager/dashboard?view=booking-checkout";
      case "/app/more":
        return isEmployee
          ? "/employee"
          : "/manager/dashboard?view=settings";
      default:
        return isEmployee ? "/employee/my-time" : "/manager/dashboard";
    }
  })();

  return <Navigate to={redirectTarget} replace />;
};

const CustomDomainSlugRedirect = () => {
  const { "*": splat } = useParams();
  const location = useLocation();
  const remainder = String(splat || "").replace(/^\/+/, "");
  const targetPath = remainder ? `/${remainder}` : "/";
  return <Navigate to={`${targetPath}${location.search || ""}`} replace />;
};

const LegacyReviewsRedirect = ({ slugOverride = "" }) => {
  const { slug: routeSlug } = useParams();
  const location = useLocation();
  const resolvedSlug = String(slugOverride || routeSlug || "").trim();
  const params = new URLSearchParams(location.search || "");
  params.set("page", "reviews");
  const nextSearch = params.toString();
  const basePath = resolvedSlug ? `/${resolvedSlug}` : "/";
  return <Navigate to={`${basePath}?${nextSearch}`} replace />;
};

// Thin tenant-scoped aliases for existing public client components. They keep
// Next public-site bridges out of the platform-wide login/dashboard routes.
const TenantScopedClientLogin = () => {
  const { slug } = useParams();
  return (
    <TenantTransactionalShell
      slugOverride={slug}
      activeKey="__login"
      pagePath=""
      legacyShell={(node, shellPayload) => (
        <TenantLegacySiteFrame slug={slug} activeKey="__login" shellPayload={shellPayload}>
          {node}
        </TenantLegacySiteFrame>
      )}
    >
      <PublicClientAuth slug={slug} />
    </TenantTransactionalShell>
  );
};

const TenantScopedClientAccount = ({ slugOverride = "" }) => {
  const { slug: routeSlug } = useParams();
  const location = useLocation();
  const slug = String(slugOverride || routeSlug || "").trim();
  const token = typeof localStorage !== "undefined" ? localStorage.getItem("token") : "";
  const role = typeof localStorage !== "undefined" ? localStorage.getItem("role") : "";
  const clientLoggedIn = Boolean(token && role === "client");
  const orderReturnTo = normalizeClientOrderReturnPath(
    `${location.pathname}${location.search || ""}`,
    slug,
  );
  return (
    <TenantTransactionalShell
      slugOverride={slug}
      activeKey="__mybookings"
      pagePath=""
      legacyShell={(node, shellPayload) => (
        <TenantLegacySiteFrame slug={slug} activeKey="__mybookings" shellPayload={shellPayload}>
          {node}
        </TenantLegacySiteFrame>
      )}
    >
      {clientLoggedIn ? <ClientDashboard tenantSlug={slug} /> : <PublicClientAuth slug={slug} returnTo={orderReturnTo} />}
    </TenantTransactionalShell>
  );
};

// Root login remains the platform entry by default. The Next public bridge
// opts into this existing client-only variant with ?client=1&site=<slug>.
const ClientAwareLoginRoute = ({ setToken }) => {
  const location = useLocation();
  const params = new URLSearchParams(location.search || "");
  const clientMode = params.get("client") === "1";
  const slug = String(params.get("site") || "").trim();
  if (clientMode && slug) {
    return (
      <TenantTransactionalShell
        slugOverride={slug}
        activeKey="__login"
        pagePath=""
        legacyShell={(node, shellPayload) => (
          <TenantLegacySiteFrame slug={slug} activeKey="__login" shellPayload={shellPayload}>
            {node}
          </TenantLegacySiteFrame>
        )}
      >
        <PublicClientAuth slug={slug} />
      </TenantTransactionalShell>
    );
  }

  // A tenant shell is appropriate only when the URL explicitly identifies a
  // tenant. The platform-wide /login route must never recover a previously
  // visited tenant from localStorage: staff and manager sign-in is Schedulaa
  // infrastructure, not part of a tenant's public website.
  if (!slug) {
    return <Login setToken={setToken} allowStoredSite={false} />;
  }

  return (
    <TenantTransactionalShell slugOverride={slug} activeKey="__login" pagePath="">
      <Login setToken={setToken} slugOverride={slug} allowStoredSite={false} />
    </TenantTransactionalShell>
  );
};

const AppContent = ({ token, setToken }) => {
  const nativeRuntime = isNativeRuntime();
  const hasToken = Boolean(localStorage.getItem("token"));
  const role = (localStorage.getItem("role") || "").toLowerCase();
  const normalizedHost = normalizeDomain(window.location.host);
  const hostMode = getTenantHostMode(window.location.host);
  const isCustomDomain = hostMode === "custom";
  const isAppHost = normalizedHost === "app.schedulaa.com";
  const [tenantSlug, setTenantSlug] = useState(null);
  const [tenantLoaded, setTenantLoaded] = useState(!isCustomDomain);
  const [chatbotConfig, setChatbotConfig] = useState(null);
  const [chatbotConfigLoaded, setChatbotConfigLoaded] = useState(false);
  const location = useLocation();
  const isMarketingRoute = MARKETING_PATHS.includes(location.pathname);
  const isApplyRoute = Boolean(matchPath({ path: "/apply/:token" }, location.pathname));
  const isPublicJobsRoute = Boolean(
    matchPath({ path: "/public/:companySlug/jobs" }, location.pathname) ||
      matchPath({ path: "/public/:companySlug/jobs/:jobSlug" }, location.pathname)
  );
  const isCandidatePortalRoute = Boolean(matchPath({ path: "/candidate/*" }, location.pathname));
  const isDocumentRequestRoute = Boolean(
    matchPath({ path: "/document-request/:token" }, location.pathname) ||
      matchPath({ path: "/client-document-request/:token" }, location.pathname) ||
      matchPath({ path: "/employee-document-request/:token" }, location.pathname)
  );
  const isMeetRoute = Boolean(matchPath({ path: "/:slug/meet/:token" }, location.pathname));
  const isKioskRoute = Boolean(matchPath({ path: "/kiosk/*" }, location.pathname));
  const isAuthRoute = Boolean(
    matchPath({ path: "/login" }, location.pathname) ||
      matchPath({ path: "/register" }, location.pathname) ||
      matchPath({ path: "/activate-owner" }, location.pathname) ||
      matchPath({ path: "/upgrade" }, location.pathname) ||
      matchPath({ path: "/reset-password" }, location.pathname) ||
      matchPath({ path: "/reset-password/*" }, location.pathname)
  );
  const isNoChromeRoute =
    isApplyRoute ||
    isPublicJobsRoute ||
    isCandidatePortalRoute ||
    isDocumentRequestRoute ||
    isMeetRoute ||
    isKioskRoute ||
    isAuthRoute;
  const slugMatch = matchPath({ path: '/:slug/*' }, location.pathname) || matchPath({ path: '/:slug' }, location.pathname);
  const slugCandidate = isMarketingRoute ? null : slugMatch?.params?.slug?.toLowerCase();
  const isCompanyRoute = Boolean(
    (isCustomDomain && tenantSlug) ||
    (slugCandidate && !RESERVED_SLUG_PREFIXES.has(slugCandidate))
  );
  const chatbotSlug = isCustomDomain
    ? tenantSlug
    : (slugCandidate && !RESERVED_SLUG_PREFIXES.has(slugCandidate) ? slugCandidate : null);
  const publicTenantSlug = isCustomDomain ? tenantSlug : chatbotSlug;
  const publicPagePath = useMemo(
    () =>
      inferPagePathFromLocation({
        pathname: location.pathname,
        search: location.search,
        slug: publicTenantSlug,
        isCustomDomain,
      }),
    [isCustomDomain, location.pathname, location.search, publicTenantSlug]
  );
  const publicRouteRoot = useMemo(() => {
    const normalized = String(publicPagePath || "").trim();
    return normalized ? normalized.split("/")[0].toLowerCase() : "";
  }, [publicPagePath]);
  const publicRendererBypassRoots = new Set([
    "book",
    "booking-confirmation",
    "cancel-booking",
    "appointment-cancel",
    "appointment-reschedule",
    "pay",
    "meet",
    "review",
    "tip",
    "checkout",
    "basket",
    "products",
    "jobs",
    "estimate",
    "login",
    "register",
    "forgot-password",
    "my-bookings",
  ]);
  // Embedded service entry routes are transactional legacy surfaces.  They
  // must reach ServiceDetails / EmployeeProfile so those components retain
  // ownership of the calendars and the subsequent /book handoff.  A normal
  // public services URL still resolves to the published Next renderer.
  const isEmbeddedLegacyServiceRoute =
    publicRouteRoot === "services" &&
    new URLSearchParams(location.search || "").get("embed") === "1";
  const requiresPublicRendererResolution =
    Boolean(publicTenantSlug) &&
    !isEmbeddedLegacyServiceRoute &&
    !publicRendererBypassRoots.has(publicRouteRoot);
  const [publicRendererReady, setPublicRendererReady] = useState(() => !requiresPublicRendererResolution);
  // Use robust embed config from embed context / storage
  const { isEmbed, primary, text } = useEmbedConfig();

  // Runtime MUI theme when embedded
  const effectiveTheme = useMemo(() => {
    if (!isEmbed) return null;
    const contrast = pickTextOnBg(primary);
    return createTheme({
      palette: {
        mode: text === "dark" ? "dark" : "light",
        primary: { main: primary, contrastText: contrast },
        secondary: { main: primary },
      },
      components: {
        MuiAppBar: { styleOverrides: { colorPrimary: { backgroundColor: primary } } },
        MuiButton: { styleOverrides: { root: { borderRadius: 10 } } },
        MuiDialogTitle: { styleOverrides: { root: { background: "transparent" } } },
      },
    });
  }, [isEmbed, primary, text]);

  useEffect(() => {
    const r = document.documentElement.style;
    r.setProperty("--sched-primary", primary);
    r.setProperty("--sched-text", text);
    if (isEmbed) document.body.classList.add("embed");
    return () => document.body.classList.remove("embed");
  }, [isEmbed, primary, text]);

  useEffect(() => {
    if (!isCustomDomain || tenantLoaded) {
      document.documentElement.classList.remove("company-boot");
    }
  }, [isCustomDomain, tenantLoaded]);

  useEffect(() => {
    if (!isCustomDomain) return;
    let alive = true;
    setTenantLoaded(false);
    fetch("/public/tenant", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!alive) return;
        setTenantSlug(data?.ok ? data.slug : null);
      })
      .catch(() => {
        if (!alive) return;
        setTenantSlug(null);
      })
      .finally(() => {
        if (alive) setTenantLoaded(true);
      });
    return () => { alive = false; };
  }, [isCustomDomain]);

  useEffect(() => {
    if ((!isCustomDomain && !chatbotSlug) || (isCustomDomain && !tenantLoaded)) {
      return;
    }
    let alive = true;
    setChatbotConfigLoaded(false);
    const request = isCustomDomain
      ? publicSite.getChatbotConfigByHost().catch(() => {
          if (!tenantSlug) throw new Error("tenant_slug_unavailable");
          return publicSite.getChatbotConfig(tenantSlug);
        })
      : publicSite.getChatbotConfig(chatbotSlug);
    request
      .then((res) => {
        if (!alive) return;
        setChatbotConfig(res || null);
      })
      .catch(() => {
        if (!alive) return;
        setChatbotConfig(null);
      })
      .finally(() => {
        if (alive) setChatbotConfigLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, [chatbotSlug, isCustomDomain, tenantLoaded, tenantSlug]);

  useEffect(() => {
    if (!requiresPublicRendererResolution) {
      setPublicRendererReady(true);
      return;
    }
    if (isCustomDomain && !tenantLoaded) {
      setPublicRendererReady(false);
      return;
    }
    let alive = true;
    setPublicRendererReady(false);
    const request = isCustomDomain
      ? publicSite.getWebsiteShellByHost().catch(() => {
          if (!publicTenantSlug) throw new Error("tenant_slug_unavailable");
          return publicSite.getWebsiteShell(publicTenantSlug);
        })
      : publicSite.getWebsiteShell(publicTenantSlug);

    request
      .then((payload) => {
        if (!alive) return;
        const websiteSetting = payload?.website_setting || {};
        const liveStatus = {
          company_slug:
            payload?.slug ||
            payload?.company?.slug ||
            publicTenantSlug,
          custom_domain:
            payload?.custom_domain ||
            websiteSetting?.custom_domain ||
            "",
          is_live:
            typeof websiteSetting?.is_live === "boolean"
              ? websiteSetting.is_live
              : true,
          published_renderer_engine:
            payload?.renderer_engine ||
            payload?.website_setting?.settings?.renderer_engine ||
            "legacy-react",
          published_visual_theme_key:
            payload?.visual_theme_key ||
            payload?.website_setting?.settings?.visual_theme_key ||
            null,
          published_visual_theme_version:
            payload?.visual_theme_version ||
            payload?.website_setting?.settings?.visual_theme_version ||
            null,
          public_url_contract: payload?.public_url_contract || null,
        };
        const targetUrl = buildPublishedWebsiteUrl({
          status: liveStatus,
          pagePath: publicPagePath,
          currentOrigin: window.location.origin,
          search: location.search || "",
        });
        if (
          shouldUseNextJsPublicRenderer(liveStatus) &&
          targetUrl &&
          (!isPublicTenantGatewayEnabled(liveStatus) || targetUrl.startsWith(window.location.origin))
        ) {
          const currentHref = `${window.location.origin}${window.location.pathname}${window.location.search || ""}`;
          if (targetUrl !== currentHref) {
            window.location.replace(targetUrl);
            return;
          }
        }
        setPublicRendererReady(true);
      })
      .catch(() => {
        if (!alive) return;
        setPublicRendererReady(true);
      });

    return () => {
      alive = false;
    };
  }, [
    isCustomDomain,
    location.search,
    publicPagePath,
    publicTenantSlug,
    requiresPublicRendererResolution,
    tenantLoaded,
  ]);

  const [chatbotSuppressedByOverlay, setChatbotSuppressedByOverlay] = useState(false);
  useEffect(() => {
    capturePredictionReferralFromSearch(location.search);
  }, [location.search]);
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const activeSources = new Set();
    const handleSuppression = (event) => {
      const source = String(event?.detail?.source || "global");
      if (event?.detail?.hidden) {
        activeSources.add(source);
      } else {
        activeSources.delete(source);
      }
      setChatbotSuppressedByOverlay(activeSources.size > 0);
    };
    window.addEventListener("schedulaa:chatbot-suppression", handleSuppression);
    return () => {
      window.removeEventListener("schedulaa:chatbot-suppression", handleSuppression);
    };
  }, []);

  if (isCustomDomain && !tenantLoaded) {
    return null;
  }

  if (requiresPublicRendererResolution && !publicRendererReady) {
    return (
      <Box sx={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Typography color="text.secondary">Loading website…</Typography>
      </Box>
    );
  }

  const marketingChatbot = MARKETING_PATHS.includes(location.pathname);
  const tenantChatbotReady = Boolean(
    chatbotSlug && chatbotConfigLoaded && chatbotConfig && chatbotConfig.enabled === true
  );
  const chatbotSuppressedByRoute = Boolean(
    matchPath({ path: "/booking-confirmation/:bookingId" }, location.pathname) ||
      matchPath({ path: "/:slug/booking-confirmation/:bookingId" }, location.pathname) ||
      matchPath({ path: "/client/booking-confirmation/:bookingId" }, location.pathname) ||
      matchPath({ path: "/pay/:appointmentId" }, location.pathname) ||
      matchPath({ path: "/:slug/pay/:appointmentId" }, location.pathname)
  );
  const showChatBot = !isEmbed && !nativeRuntime && (marketingChatbot || tenantChatbotReady);
  const showAppChrome = !isEmbed && !nativeRuntime && !isCompanyRoute && !isNoChromeRoute;
  const rootAppRedirect = (() => {
    if (!isAppHost) return "/";
    if (!token) return "/login";
    if (role === "employee" || role === "recruiter") return "/employee/my-time";
    if (role === "client") return "/dashboard";
    return "/manager/dashboard";
  })();
  const nativeRootRedirect = (() => {
    if (!hasToken) return "/login";
    if (role === "employee" || role === "recruiter") return "/employee/my-time";
    if (role === "client") return "/dashboard";
    return "/manager/dashboard";
  })();

  if (nativeRuntime && (location.pathname === "/" || MARKETING_PATHS.includes(location.pathname))) {
    return <Navigate to={nativeRootRedirect} replace />;
  }

  const content = (
    <SignatureBoundary token={token} location={location} api={api} eligible={showAppChrome && !isCustomDomain}>
    <BillingBannerProvider>
      <BillingUpgradeController />
      <WorkspaceShell token={token} setToken={setToken} showAppChrome={showAppChrome}>
        <Routes>
          <Route path="/public/company-marketing/unsubscribe/:token" element={<CompanyMarketingUnsubscribeBridge />} />
          <Route path="/admin/login" element={<PlatformAdminLogin />} />
          <Route path="/admin/reset-password" element={<PlatformAdminResetPassword />} />
          <Route path="/admin" element={<PlatformAdminShell />}>
            <Route path="search" element={<SearchPage />} />
            <Route path="platform-health" element={<PlatformHealthPage />} />
            <Route path="prediction" element={<PredictionAdminPage />} />
            <Route path="tenants/:companyId" element={<Tenant360Page />} />
            <Route path="sales/crm/campaigns/:campaignId" element={<SalesCRMPage />} />
            <Route path="sales/crm" element={<SalesCRMPage />} />
            <Route path="sales/reps" element={<SalesRepsPage />} />
            <Route path="sales/reps/:repId" element={<SalesRepProfilePage />} />
            <Route path="sales/deals" element={<SalesDealsPage />} />
            <Route path="sales/commission-rules" element={<SalesCommissionRulesPage />} />
            <Route path="sales/ledger" element={<SalesLedgerPage />} />
            <Route path="sales/payouts" element={<SalesPayoutsPage />} />
            <Route path="sales/payouts/:batchId" element={<SalesPayoutDetailPage />} />
            <Route path="team" element={<AdminTeamPage />} />
            <Route path="ai-commerce-copilot/monetization" element={<AICommerceCopilotMonetizationPage />} />
            <Route path="tickets" element={<AdminTicketsPage />} />
            <Route path="tickets/:id" element={<AdminTicketDetailPage />} />
            <Route path="offers-promotions" element={<OffersPromotionsPage />} />
            <Route path="audit-logs" element={<AuditLogsPage />} />
            <Route path="*" element={<SearchPage />} />
          </Route>
          <Route path="/sales/login" element={<SalesLogin />} />
          <Route path="/sales/forgot" element={<SalesForgotPassword />} />
          <Route path="/sales/reset" element={<SalesResetPassword />} />
          <Route path="/sales/agreement" element={<SalesAgreementPage />} />
          <Route path="/sales" element={<SalesShell />}>
            <Route path="summary" element={<SalesSummaryPage />} />
            <Route path="leads" element={<SalesLeadQueuePage />} />
            <Route path="inbound" element={<SalesInboundWorkspacePage />} />
            <Route path="deals" element={<SalesRepDealsPage />} />
            <Route path="customers" element={<SalesCustomersPage />} />
            <Route path="ledger" element={<SalesRepLedgerPage />} />
            <Route path="payouts" element={<SalesRepPayoutsPage />} />
            <Route path="*" element={<SalesSummaryPage />} />
          </Route>

          {isCustomDomain && tenantSlug && (
            <>
              <Route
                path="/login"
                element={
                  <TenantTransactionalShell
                    slugOverride={tenantSlug}
                    activeKey="__login"
                    pagePath=""
                    legacyShell={(node, shellPayload) => (
                      <TenantLegacySiteFrame slug={tenantSlug} activeKey="__login" shellPayload={shellPayload}>
                        {node}
                      </TenantLegacySiteFrame>
                    )}
                  >
                    <PublicClientAuth slug={tenantSlug} />
                  </TenantTransactionalShell>
                }
              />
              <Route
                path="/register"
                element={
                  <TenantTransactionalShell
                    slugOverride={tenantSlug}
                    activeKey="__login"
                    pagePath=""
                    legacyShell={(node, shellPayload) => (
                      <TenantLegacySiteFrame slug={tenantSlug} activeKey="__login" shellPayload={shellPayload}>
                        {node}
                      </TenantLegacySiteFrame>
                    )}
                  >
                    <PublicClientAuth slug={tenantSlug} />
                  </TenantTransactionalShell>
                }
              />
              <Route
                path="/forgot-password"
                element={
                  <TenantTransactionalShell
                    slugOverride={tenantSlug}
                    activeKey="__login"
                    pagePath=""
                    legacyShell={(node, shellPayload) => (
                      <TenantLegacySiteFrame slug={tenantSlug} activeKey="__login" shellPayload={shellPayload}>
                        {node}
                      </TenantLegacySiteFrame>
                    )}
                  >
                    <ForgotPassword slugOverride={tenantSlug} />
                  </TenantTransactionalShell>
                }
              />
              {/* Next public bridges use these tenant-scoped aliases. They
                  mount the existing client auth/account components, and are
                  required here too because localhost/custom-host mode would
                  otherwise send /:slug/* through the public-site fallback. */}
              <Route path="/:slug/login" element={<TenantScopedClientLogin />} />
              <Route path="/:slug/client/bookings" element={<TenantScopedClientAccount />} />
              <Route path="/my-bookings" element={<TenantScopedClientAccount slugOverride={tenantSlug} />} />
              <Route path="/" element={<CompanyPublic slugOverride={tenantSlug} />} />
              <Route path="/jobs" element={<PublicJobsListPage slugOverride={tenantSlug} />} />
              <Route path="/jobs/:jobSlug" element={<PublicJobDetailPage slugOverride={tenantSlug} />} />
              <Route path="/services" element={<ServiceList slugOverride={tenantSlug} />} />
              <Route path="/services/:serviceId" element={<TenantTransactionalShell slugOverride={tenantSlug} activeKey="__services" pagePath="services"><ServiceDetails slugOverride={tenantSlug} /></TenantTransactionalShell>} />
              <Route path="/services/:serviceId/employees" element={<EmployeeList slugOverride={tenantSlug} />} />
              <Route path="/services/:serviceId/employees/:employeeId" element={<TenantTransactionalShell slugOverride={tenantSlug} activeKey="__services" pagePath="services"><EmployeeProfile slugOverride={tenantSlug} /></TenantTransactionalShell>} />
              <Route path="/products" element={<ProductList slugOverride={tenantSlug} />} />
              <Route path="/products/:productId" element={<ProductDetails slugOverride={tenantSlug} />} />
              <Route path="/basket" element={<MyBasket slugOverride={tenantSlug} />} />
              <Route path="/checkout" element={<React.Suspense fallback={<div role="status" aria-live="polite">Preparing secure checkout…</div>}><Checkout slugOverride={tenantSlug} /></React.Suspense>} />
              <Route path="/checkout/return" element={<BookingConfirmation slugOverride={tenantSlug} />} />
              <Route path="/book/:employeeId/:serviceId" element={<EmployeeBooking slugOverride={tenantSlug} />} />
              <Route path="/book" element={<EmployeeBooking slugOverride={tenantSlug} />} />
              <Route path="/booking-confirmation/:bookingId" element={<BookingConfirmation slugOverride={tenantSlug} />} />
              <Route path="/cancel-booking/:bookingId" element={<ClientCancelBooking slugOverride={tenantSlug} />} />
              <Route path="/appointment-cancel/:bookingId" element={<ClientCancelBooking slugOverride={tenantSlug} />} />
              <Route path="/appointment-reschedule/:bookingId" element={<ClientRescheduleBooking slugOverride={tenantSlug} />} />
              <Route path="/pay/:appointmentId" element={<PublicAppointmentPayPage slugOverride={tenantSlug} />} />
              <Route path="/estimate/:token" element={<PublicEstimatePage />} />
              <Route path="/meet/:artistId" element={<MeetWithArtistPage slugOverride={tenantSlug} />} />
              <Route path="/reviews" element={<LegacyReviewsRedirect />} />
              <Route path="/review/:appointmentId" element={<PublicReview slugOverride={tenantSlug} />} />
              <Route path="/tip/:appointmentId" element={<PublicTip slugOverride={tenantSlug} />} />
              <Route path="/:slug/*" element={<CustomDomainSlugRedirect />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </>
          )}

          {/* Marketing site */}
          {!isCustomDomain && (
            <>
              <Route element={<LandingLayout />}>
              <Route
                path="/"
                element={
                  nativeRuntime ? (
                    <Navigate to={nativeRootRedirect} replace />
                  ) : isAppHost ? (
                    <Navigate to={rootAppRedirect} replace />
                  ) : (
                    <LandingPage />
                  )
                }
              />
            </Route>
              <Route element={<PublicLayout token={token} setToken={setToken} />}>
                <Route path="/email-sdr/unsubscribe/:token" element={<EmailSdrUnsubscribeRedirectPage />} />
                <Route path="/pricing" element={<ExternalRedirect to={APP_MARKETING_PRICING_URL} />} />
                {SHOW_LOCAL_PRICING_PREVIEW ? (
                  <Route path="/pricing-local" element={<PricingPage />} />
                ) : null}
                <Route path="/compare" element={<CompareHubPage />} />
                <Route path="/compare/:vendor" element={<ComparisonPage />} />
                <Route path="/alternatives" element={<AlternativesHubPage />} />
                <Route path="/alternatives/:vendor" element={<ComparisonPage pageType="alternatives" />} />
                <Route path="/payroll/gusto" element={<Navigate to="/compare/gusto" replace />} />
                <Route path="/payroll/adp" element={<Navigate to="/compare/adp" replace />} />
                <Route path="/features" element={<FeaturePage />} />
                <Route path="/platform" element={<PlatformPage />} />
                <Route path="/website-builder" element={<WebsiteBuilderPage />} />
                <Route path="/workforce" element={<WorkforcePage />} />
                <Route path="/booking" element={<BookingHubPage />} />
                <Route path="/booking/salon" element={<SalonBookingPage />} />
                <Route path="/booking/spa" element={<SpaBookingPage />} />
                <Route path="/booking/tutor" element={<TutorBookingPage />} />
                <Route path="/booking/doctor" element={<DoctorBookingPage />} />
                <Route path="/marketing" element={<MarketingHubPage />} />
                <Route path="/marketing/email-campaigns" element={<MarketingCampaignsPage />} />
                <Route path="/marketing/analytics-dashboard" element={<MarketingAnalyticsPage />} />
                <Route path="/marketing/clients-360" element={<MarketingClientsPage />} />
                <Route path="/zapier" element={<ZapierPage />} />
                <Route path="/industries" element={<IndustryDirectoryPage />} />
                <Route path="/payroll" element={<PayrollOverviewPage />} />
                <Route path="/payroll/canada" element={<CanadaPayrollPage />} />
                <Route path="/payroll/usa" element={<USPayrollPage />} />
                <Route path="/payroll/tools/roe" element={<ROEToolPage />} />
                <Route path="/payroll/tools/t4" element={<T4ToolPage />} />
                <Route path="/payroll/tools/w2" element={<W2ToolPage />} />
                <Route path="/payslips" element={<PayslipPortalPage />} />
                <Route path="/settings/zapier" element={<Navigate to="/manager/zapier" replace />} />
                <Route path="/xero/callback" element={<XeroCallback />} />
                <Route path="/docs" element={<DocsPage />} />
                <Route path="/resources/staffing-formulas" element={<StaffingFormulasPage />} />
                <Route path="/webinars/payroll-compliance" element={<PayrollComplianceWebinarPage />} />
                <Route path="/help/domains" element={<DomainHelpPage />} />
                <Route path="/help/enterprise-retirement" element={<EnterpriseRetirementHelp />} />
                <Route path="/blog" element={<BlogPage />} />
                <Route path="/blog/client-journey" element={<ClientJourneyPage />} />
                <Route path="/blog/category/:slug" element={<BlogCategoryPage />} />
                <Route path="/blog/:slug" element={<BlogPostPage />} />
                <Route path="/status" element={<StatusPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/account-deletion" element={<AccountDeletionPage />} />
                <Route path="/demo" element={<DemoPage />} />
                <Route path="/faq" element={<FAQPage />} />
                <Route path="/terms" element={<ExternalRedirect to={APP_MARKETING_TERMS_URL} />} />
                <Route path="/user-agreement" element={<ExternalRedirect to={APP_MARKETING_USER_AGREEMENT_URL} />} />
                <Route path="/privacy" element={<ExternalRedirect to={APP_MARKETING_PRIVACY_URL} />} />
                <Route path="/cookie" element={<ExternalRedirect to={APP_MARKETING_COOKIE_URL} />} />
                <Route path="/acceptable-use" element={<ExternalRedirect to={APP_MARKETING_ACCEPTABLE_USE_URL} />} />
                <Route path="/data-processing" element={<ExternalRedirect to={APP_MARKETING_DATA_PROCESSING_URL} />} />
                <Route path="/security" element={<SecurityPage />} />
                <Route path="/legal/support-access-consent" element={<SupportAccessConsentPage />} />
              </Route>
            </>
          )}
          {/* Auth */}
          <Route
            path="/login"
            element={<ClientAwareLoginRoute setToken={setToken} />}
          />
          <Route path="/packages/return" element={<PackageCheckoutReturn />} />
          <Route path="/signup" element={<Navigate to="/register" replace />} />
          <Route path="/activate-owner" element={<OwnerActivationPage />} />
          <Route
            path="/register"
            element={
              <TenantTransactionalShell activeKey="__login" pagePath="">
                <Register slugOverride={tenantSlug} />
              </TenantTransactionalShell>
            }
          />
          <Route path="/upgrade" element={<UpgradeBridgePage />} />
          <Route
            path="/forgot-password"
            element={
              <TenantTransactionalShell activeKey="__login" pagePath="">
                <ForgotPassword slugOverride={tenantSlug} />
              </TenantTransactionalShell>
            }
          />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/reset-password/:token" element={<ResetPassword />} />
          <Route path="/reset-password/temp" element={<ResetPassword />} />
          <Route path="/billing/success" element={<BillingSuccessPage />} />
          <Route path="/billing/cancel" element={<BillingCancelPage />} />
          <Route path="/billing/subscription-invite/:token" element={<SubscriptionPaymentInvitePage />} />
          <Route path="/billing/subscription-invite/:token/success" element={<SubscriptionPaymentInvitePage />} />
          <Route path="/apply/:token" element={<CandidateIntakePage />} />
          <Route path="/document-request/:token" element={<DocumentRequestUploadPage />} />
          <Route path="/client-document-request/:token" element={<DocumentRequestUploadPage />} />
          <Route path="/employee-document-request/:token" element={<DocumentRequestUploadPage />} />
          <Route path="/client-photos/:token" element={<ClientPhotoGalleryPage />} />
          <Route path="/track/:token" element={<WorkOrderTrackingPage />} />
          <Route path="/candidate/login/:token" element={<CandidateLoginCallbackPage />} />
          <Route path="/candidate/dashboard" element={<CandidateDashboardPage />} />
          {!isCustomDomain && (
            <>
              <Route path="/public/:companySlug/jobs" element={<PublicJobsListPage />} />
              <Route path="/public/:companySlug/jobs/:jobSlug" element={<PublicJobDetailPage />} />
              <Route path="/:slug/jobs" element={<PublicJobsListPage />} />
              <Route path="/:slug/jobs/:jobSlug" element={<PublicJobDetailPage />} />

              {/* Client Public Booking Flow - specific routes first */}
              <Route path="/:slug/services" element={<ServiceList />} />
              <Route path="/:slug/login" element={<TenantScopedClientLogin />} />
              <Route path="/:slug/client/bookings" element={<TenantScopedClientAccount />} />
              <Route path="/:slug/my-bookings" element={<TenantScopedClientAccount />} />
              <Route path="/:slug/services/:serviceId" element={<TenantTransactionalShell activeKey="__services" pagePath="services"><ServiceDetails /></TenantTransactionalShell>} />
              <Route path="/:slug/services/:serviceId/employees" element={<EmployeeList />} />
              <Route path="/:slug/services/:serviceId/employees/:employeeId" element={<TenantTransactionalShell activeKey="__services" pagePath="services"><EmployeeProfile /></TenantTransactionalShell>} />

              <Route path="/:slug/products" element={<ProductList />} />

              <Route path="/:slug/products/:productId" element={<ProductDetails />} />

              <Route path="/:slug/basket" element={<MyBasket />} />

              {/* Checkout */}
              <Route path="/:slug/checkout" element={<React.Suspense fallback={<div role="status" aria-live="polite">Preparing secure checkout…</div>}><Checkout /></React.Suspense>} />

              {/* Booking */}
              <Route path="/client/book/:slug/:serviceId/:employeeId" element={<EmployeeBooking />} />
              <Route path="/:slug/book/:employeeId/:serviceId" element={<EmployeeBooking />} />
              <Route path="/:slug/book" element={<EmployeeBooking />} />

              {/* Booking confirmation & cancel */}
              <Route path="/client/booking-confirmation/:bookingId" element={<BookingConfirmation />} />
              <Route path="/:slug/booking-confirmation/:bookingId" element={<BookingConfirmation />} />
              <Route path="/:slug/checkout/return" element={<BookingConfirmation />} />
              <Route path="/:slug/packages/return" element={<PackageCheckoutReturn />} />
              <Route path="/client/cancel-booking/:bookingId" element={<ClientCancelBooking />} />
              <Route path="/:slug/cancel-booking/:bookingId" element={<ClientCancelBooking />} />
              <Route path="/:slug/appointment-cancel/:bookingId" element={<ClientCancelBooking />} />
              <Route path="/:slug/appointment-reschedule/:bookingId" element={<ClientRescheduleBooking />} />
              <Route path="/:slug/pay/:appointmentId" element={<PublicAppointmentPayPage />} />
              <Route path="/:slug/meet/:artistId" element={<MeetWithArtistPage />} />
            </>
          )}
          <Route path="/estimate/:token" element={<PublicEstimatePage />} />
          <Route path="/book-slot/:recruiterId/:token" element={<CandidateBooking />} />
          <Route path="/settings/payments/stripe/return" element={<StripeConnectReturn />} />
<Route path="/settings/payments/stripe/refresh" element={<StripeConnectReturn />} />
          {/* Website templates (manager) */}
          <Route path="/manager/website/templates" element={<WebsiteTemplates />} />

          {/* Client portal */}
          <Route path="/dashboard" element={<DashboardShellGate />} />
          <Route
            path="/client/bookings"
            element={
              <TenantTransactionalShell activeKey="__mybookings" pagePath="">
                <ClientBookingHistory />
              </TenantTransactionalShell>
            }
          />
          <Route
            path="/client/payments"
            element={
              <TenantTransactionalShell activeKey="__mybookings" pagePath="">
                <ClientPaymentMethods />
              </TenantTransactionalShell>
            }
          />
          <Route path="/card-on-file/update/:token" element={<ClientUpdateCardPage />} />
          <Route
            path="/client/packages"
            element={
              <TenantTransactionalShell activeKey="__mybookings" pagePath="">
                <ClientPackages />
              </TenantTransactionalShell>
            }
          />
          <Route
            path="/client/profile"
            element={
              <TenantTransactionalShell activeKey="__mybookings" pagePath="">
                <ClientProfileSettings />
              </TenantTransactionalShell>
            }
          />
          <Route
            path="/client/reviews"
            element={
              <TenantTransactionalShell activeKey="__reviews" pagePath="reviews">
                <ClientReviews />
              </TenantTransactionalShell>
            }
          />
          <Route
            path="/client/support"
            element={
              <TenantTransactionalShell activeKey="__mybookings" pagePath="">
                <ClientSupport />
              </TenantTransactionalShell>
            }
          />

          {/* Manager / Recruiter */}
          <Route path="/manager/website/inline" element={<InlineSiteEditor />} /> {/* Inline editor */}
          <Route path="/manager/website_pages" element={<LegacyWebsitePagesRedirect />} />
          <Route path="/manager/website-pages" element={<LegacyWebsitePagesRedirect />} />
          <Route path="/manage/website/builder" element={<AutoSiteBuilder />} />
          <Route path="/recruiter/invitations" element={<RecruiterInvitationsPage token={token} />} />
          <Route path="/employee/invitations" element={<RecruiterInvitationsPage token={token} />} />
          <Route path="/recruiter/questionnaires" element={<RecruiterQuestionnairesPage token={token} />} />
          <Route path="/employee/questionnaires" element={<RecruiterQuestionnairesPage token={token} />} />
          <Route path="/recruiter/upcoming-meetings" element={<RecruiterUpcomingMeetingsPage token={token} />} />
          <Route path="/employee/upcoming-meetings" element={<RecruiterUpcomingMeetingsPage token={token} />} />
          <Route path="/recruiter/public-link" element={<RecruiterPublicLinkPage token={token} />} />
          <Route path="/employee/public-link" element={<RecruiterPublicLinkPage token={token} />} />
          <Route path="/recruiter/candidate-search" element={<RecruiterCandidateSearchPage token={token} />} />
          <Route path="/employee/candidate-search" element={<RecruiterCandidateSearchPage token={token} />} />
        <Route path="/recruiter/my-time" element={<RecruiterMyTimePage token={token} />} />
        <Route path="/employee/my-time" element={<RecruiterMyTimePage token={token} />} />
        <Route path="/recruiter/home" element={<RecruiterHomePage token={token} />} />
        <Route path="/employee/home" element={<RecruiterHomePage token={token} />} />
        <Route path="/recruiter/my-training" element={<RecruiterMyTrainingPage token={token} />} />
        <Route path="/employee/my-training" element={<RecruiterMyTrainingPage token={token} />} />
        <Route path="/recruiter/communications" element={<RecruiterCommunicationsPage token={token} />} />
        <Route path="/employee/communications" element={<RecruiterCommunicationsPage token={token} />} />
        <Route path="/recruiter/my-calendar" element={<RecruiterMyCalendarPage token={token} />} />
        <Route path="/employee/my-calendar" element={<RecruiterMyCalendarPage token={token} />} />
        <Route path="/employee/ai-assistant" element={<RequireAuthRoute><EmployeeAiAssistantPage /></RequireAuthRoute>} />
        <Route path="/employee/ai-assistant-approvals" element={<RequireAuthRoute><AiAssistantApprovalsPage employeeOnly /></RequireAuthRoute>} />
        <Route path="/recruiter/ai-assistant" element={<RequireAuthRoute><EmployeeAiAssistantPage /></RequireAuthRoute>} />
        <Route path="/recruiter/field-photos" element={<RecruiterFieldPhotosPage token={token} />} />
        <Route path="/employee/field-photos" element={<RecruiterFieldPhotosPage token={token} />} />
        <Route path="/recruiter/work-orders" element={<EmployeeWorkOrdersPage token={token} />} />
        <Route path="/employee/work-orders" element={<EmployeeWorkOrdersPage token={token} />} />
        <Route path="/recruiter/field-reports" element={<EmployeeFieldReportsPage token={token} />} />
        <Route path="/employee/field-reports" element={<EmployeeFieldReportsPage token={token} />} />
        <Route path="/recruiter/my-shifts" element={<Navigate to="/recruiter/my-time" replace />} />
        <Route path="/employee/my-shifts" element={<Navigate to="/employee/my-time" replace />} />
        <Route
          path="/recruiter"
          element={
            <RequireAuthRoute>
              <Navigate to="/recruiter/my-time" replace />
            </RequireAuthRoute>
          }
        />
        <Route
          path="/employee"
          element={
            <RequireAuthRoute>
              <Navigate to="/employee/my-time" replace />
            </RequireAuthRoute>
          }
        />
        <Route
          path="/recruiter/*"
          element={
            <RequireAuthRoute>
              <RecruiterDashboard token={token} />
            </RequireAuthRoute>
          }
        />
        <Route
          path="/employee/*"
          element={
            <RequireAuthRoute>
              <RecruiterDashboard token={token} />
            </RequireAuthRoute>
          }
        />
          <Route path="/recruiter/candidates/:email" element={<RecruiterCandidates token={token} />} />
          <Route path="/employee/candidates/:email" element={<RecruiterCandidates token={token} />} />
          <Route path="/recruiter/candidates" element={<RecruiterCandidates token={token} />} />
          <Route path="/employee/candidates" element={<RecruiterCandidates token={token} />} />
          <Route path="/recruiter-stats/:recruiterId" element={<RecruiterStats token={token} />} />
          <Route
            path="/manager/dashboard"
            element={
              <RequireAuthRoute>
                <ManagerDashboard token={token} />
              </RequireAuthRoute>
            }
          />
          <Route
            path="/manager"
            element={
              <RequireAuthRoute>
                <Navigate to="/manager/dashboard" replace />
              </RequireAuthRoute>
            }
          />
          <Route
            path="/manager/:view"
            element={
              <RequireAuthRoute>
                <ManagerDashboard token={token} />
              </RequireAuthRoute>
            }
          />
          <Route
            path="/manager/dispatch"
            element={
              <RequireAuthRoute>
                <Navigate to="/manager/dashboard?view=dispatch-tracking" replace />
              </RequireAuthRoute>
            }
          />
          <Route path="/manager/support-consent" element={<SupportConsentPage />} />
          <Route path="/manager/ai-assistant-consent" element={<AiAssistantConsentPage />} />
          <Route path="/manager/ai-assistant-approvals" element={<AiAssistantApprovalsPage />} />
          <Route path="/manager/onboarding" element={<OnboardingPage />} />
          <Route
            path="/manager/attendance-summaries"
            element={<AttendanceReportPage />}
          />
          <Route path="/manager/candidates" element={<CandidateManagement token={token} />} />
          <Route path="/manager/job-openings" element={<ManagerJobOpeningsPage token={token} />} />
          <Route path="/manager/candidates-management" element={<CandidateManagement />} />
          <Route path="/manager/interview-stages" element={<InterviewStages />} />
          <Route path="/manager/add-member" element={<ManagerDashboard token={token} />} />
          <Route path="/manager/add-recruiter" element={<AddRecruiter />} />
          <Route path="/manager/payroll" element={<ManagerDashboard token={token} />} />
          <Route path="/manager/payroll/retirement" element={<RetirementPlanPage token={token} />} />
          <Route path="/manager/employee-profiles" element={<ManagerDashboard token={token} />} />
          <Route path="/manager/service-management" element={<ServiceManagement />} />
          <Route path="/manager/employee-availability" element={<EmployeeAvailabilityManagement />} />
          <Route path="/manager/audit-history" element={<AuditHistory />} />
          <Route path="/manager/attendance-calendar" element={<MonthlyAttendanceCalendar />} />
          <Route path="/manager/employee-shift-view" element={<EmployeeShiftView />} />
          <Route path="/manager/payments" element={<ManagerPaymentsView token={token} />} />
          <Route path="/manager/analytics" element={<EnterpriseAnalytics />} />
          <Route
            path="/manager/clients/:clientId"
            element={
              <RequireAuthRoute>
                <ManagerDashboard token={token} />
              </RequireAuthRoute>
            }
          />

          {/* Kiosk checkout */}
          <Route path="/kiosk/pay/:token" element={<KioskPayPage />} />
          <Route path="/kiosk/success" element={<KioskSuccessPage />} />

          {/* Legacy public reviews page (/:slug/reviews) redirects to canonical */}
          <Route path="/:slug/reviews" element={<LegacyReviewsRedirect />} />

          {/* Website manager/editor (manager) */}
          <Route path="/manager/website" element={<WebsiteManager />} />
          <Route path="/manager/website/editor" element={<WebsiteBuilder />} />

          {/* Marketing landing shortcuts to services */}
          <Route path="/:slug/vip" element={<MarketingCouponBridge to="?page=services-classic" />} />
          <Route path="/:slug/anniversary" element={<MarketingCouponBridge to="?page=services-classic" />} />

          {/* Admin / Payroll */}
          <Route path="/admin/CompanyProfile" element={<CompanyProfile />} />
          <Route path="/payroll/download/:id" element={<PayrollDownloadPage />} />
          <Route path="/payroll/portal" element={<EmployeePayslipPortal token={token} />} />
          <Route path="/manager/payroll/raw" element={<PayrollRawPage />} />
          <Route path="/manager/payroll/audit" element={<PayrollAuditPage />} />

          {/* Legacy mobile shell compatibility redirects (/app/*) */}
          <Route
            path="/app"
            element={
              <RequireAuthRoute>
                <MobileAppGate />
              </RequireAuthRoute>
            }
          >
            <Route index element={<LegacyMobileAppRedirect />} />
            <Route path="today" element={<LegacyMobileAppRedirect />} />
            <Route path="calendar" element={<LegacyMobileAppRedirect />} />
            <Route path="shifts" element={<LegacyMobileAppRedirect />} />
            <Route path="bookings" element={<LegacyMobileAppRedirect />} />
            <Route path="more" element={<LegacyMobileAppRedirect />} />
          </Route>

          {/* Misc */}
          <Route path="/calendar" element={<CalendarView />} />
          <Route path="/analytics" element={<AnalyticsDashboard token={token} />} />          <Route path="/cancel-booking" element={<CancelBooking />} />
          <Route path="/cancel-booking/:token" element={<CancelBooking />} />
          {!isCustomDomain && (
            <>
              <Route path="/:slug/review/:appointmentId" element={<PublicReview />} />
              <Route path="/:slug/tip/:appointmentId" element={<PublicTip />} />
              <Route path="/:slug/appointment-reschedule/:bookingId" element={<ClientRescheduleBooking />} />
              <Route path="/:slug/booking-confirmation/:bookingId" element={<BookingConfirmation />} />
            </>
          )}
          <Route path="/manage/website/layout-lab" element={<LayoutTuningLab />} />

          {/* Canonical public page LAST so specific /:slug/... routes win */}
          <Route path="/client/reschedule" element={<ClientRescheduleGateway />} />
          <Route path="/client/cancel" element={<ClientCancelGateway />} />
          {!isCustomDomain && <Route path="/:slug" element={<CompanyPublic />} />}

          {/* 404 */}
          <Route path="*" element={<Typography sx={{ mt: 5, textAlign: "center" }}>Page Not Found</Typography>} />
        </Routes>
      </WorkspaceShell>

      {showAppChrome && <Footer />}
      {!isEmbed && showChatBot && !chatbotSuppressedByOverlay && !chatbotSuppressedByRoute && (
        <ChatBot
          token={token}
          companySlug={chatbotSlug}
          config={chatbotSlug ? chatbotConfig : null}
        />
      )}
    </BillingBannerProvider>
    </SignatureBoundary>
  );

  return effectiveTheme ? (
    <ThemeProvider theme={effectiveTheme}>
      <CssBaseline />
      {content}
    </ThemeProvider>
  ) : (
    <>{content}</>
  );
};

const App = () => {
  const [token, setToken] = useState(localStorage.getItem("token") || "");
  const [themeName, setThemeName] = useState(() => localStorage.getItem("theme") || "cool");

  const tenantHostMode = useMemo(() => getTenantHostMode(), []);
  // TODO: custom domain routing (swap route tree when tenantHostMode === "custom")

  useEffect(() => {
    localStorage.setItem("theme", themeName);
  }, [themeName]);

  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    if (isNativeRuntime()) {
      document.body.dataset.runtime = "native";
    } else {
      delete document.body.dataset.runtime;
    }
    return () => {
      delete document.body.dataset.runtime;
    };
  }, []);

  useEffect(() => {
    if (!isNativeRuntime() || typeof document === "undefined") return undefined;

    const hydrateAuth = () => {
      const latestToken = localStorage.getItem("token") || "";
      setToken((prev) => (prev === latestToken ? prev : latestToken));
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        hydrateAuth();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", hydrateAuth);

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", hydrateAuth);
    };
  }, []);

  const baseTheme = useMemo(() => {
    if (tenantHostMode === "custom") {
      return coolTheme;
    }
    return themeMap[themeName] || coolTheme;
  }, [themeName, tenantHostMode]);

  return (
    <ThemeModeContext.Provider value={{ themeName, setThemeName }}>
      <ThemeProvider theme={baseTheme}>
        <CssBaseline />
        <Router>
          <RouteTracker />
          <SnackbarProvider maxSnack={3} anchorOrigin={{ vertical: "bottom", horizontal: "right" }}>
            <AppContent token={token} setToken={setToken} />
          </SnackbarProvider>
        </Router>
      </ThemeProvider>
    </ThemeModeContext.Provider>
  );
};

export default App;
