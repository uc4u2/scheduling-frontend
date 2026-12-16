import { useEffect, useMemo, useState } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Divider,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import ArticleOutlinedIcon from "@mui/icons-material/ArticleOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import OndemandVideoOutlinedIcon from "@mui/icons-material/OndemandVideoOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import PlayCircleOutlineIcon from "@mui/icons-material/PlayCircleOutline";
import PolicyOutlinedIcon from "@mui/icons-material/PolicyOutlined";
import ShieldOutlinedIcon from "@mui/icons-material/ShieldOutlined";
import { useTranslation } from "react-i18next";
import { wb } from "../../../../utils/api";
import {
  NEXTJS_THEME_PREVIEW_CONFIG_ERROR,
  buildNextJsPreviewUrl,
  hasConfiguredNextJsThemeBaseUrl,
} from "../websiteCatalogUi";
import PrivacyCookiesHelpDrawer from "./PrivacyCookiesHelpDrawer";
import PrivacyPresetSection from "./PrivacyPresetSection";
import {
  policyPageChoices,
  privacyActivationFromStored,
  privacyConsentDraftPayload,
  privacyManagerPresentation,
  privacyOverviewStatusLabel,
} from "./privacyCookiesCopy";

const sectionSx = {
  mb: 3,
  border: "1px solid",
  borderColor: "divider",
  borderRadius: 2,
  overflow: "hidden",
  boxShadow: "0 10px 28px rgba(15, 23, 42, 0.06)",
};

const urlFieldSx = {
  "& .MuiInputLabel-root": {
    backgroundColor: "background.paper",
    px: 0.5,
  },
  "& .MuiOutlinedInput-root": {
    minHeight: 56,
  },
  "& .MuiOutlinedInput-input": {
    boxSizing: "border-box",
    minHeight: 56,
    padding: "18px 14px 10px",
  },
};

const SERVICE_ICONS = {
  google_maps: PlaceOutlinedIcon,
  youtube: OndemandVideoOutlinedIcon,
  vimeo: PlayCircleOutlineIcon,
  external_media_protection: ShieldOutlinedIcon,
  privacy_policy: PolicyOutlinedIcon,
  cookie_policy: ArticleOutlinedIcon,
};

function readStoredConsent(settings) {
  return settings?.privacy_consent || settings?.settings?.privacy_consent || null;
}

export default function PrivacyCookiesSettingsCard({
  companyId,
  settings,
  pages = [],
  publicSiteUrl = "",
  onSaved,
  defaultExpanded = false,
  initialHelpOpen = false,
  initialAdvancedOpen = false,
  bannerPreviewUrl = "",
}) {
  const { t } = useTranslation();
  const tt = (key, defaultValue) => t(key, { defaultValue });
  const controls = settings?.privacy_controls || {};
  const configured = Boolean(controls.configured || readStoredConsent(settings));
  const draftConsent = readStoredConsent(settings);
  const publishedConsent = settings?.published_settings?.privacy_consent || null;
  const publishedConfigured = Boolean(controls.published_configured || publishedConsent);
  const rolloutEnabled = controls.rollout_enabled === true;
  const storedSplit = Boolean(draftConsent) && Boolean(draftConsent.enabled) !== Boolean(draftConsent.require_external_content_consent);
  const [protectExternal, setProtectExternal] = useState(false);
  const [policyVersion, setPolicyVersion] = useState("1");
  const [privacyUrl, setPrivacyUrl] = useState("");
  const [cookieUrl, setCookieUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [helpOpen, setHelpOpen] = useState(initialHelpOpen);
  const [advancedOpen, setAdvancedOpen] = useState(initialAdvancedOpen);
  const [confirmReconsent, setConfirmReconsent] = useState(false);
  const [versionNote, setVersionNote] = useState("");

  useEffect(() => {
    const stored = readStoredConsent(settings);
    setProtectExternal(privacyActivationFromStored(stored));
    setPolicyVersion(String(stored?.policy_version || 1));
    setPrivacyUrl(stored?.privacy_policy_url || "");
    setCookieUrl(stored?.cookie_policy_url || "");
    setConfirmReconsent(false);
    setVersionNote("");
  }, [settings]);

  const presentation = privacyManagerPresentation({
    rolloutEnabled,
    configured,
    draftConsent,
    publishedConsent,
    publishedConfigured,
  });
  const pageChoices = useMemo(() => policyPageChoices(pages, publicSiteUrl), [pages, publicSiteUrl]);
  const overview = controls.overview || { rows: [], published_pages: [], draft_pages: [] };
  const rows = Array.isArray(overview.rows) ? overview.rows : [];

  async function savePrivacy() {
    if (!companyId) return;
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const payload = privacyConsentDraftPayload({
        policyVersion,
        enabled: protectExternal,
        privacyUrl,
        cookieUrl,
      });
      const response = await wb.saveSettings(companyId, payload, { publish: false, draftOnly: true });
      if (onSaved) onSaved(response);
      setMessage(tt("management.website.privacy.saved", "Privacy settings saved as a draft. Publish the website before visitors see them."));
    } catch (caught) {
      const apiMessage = caught?.response?.data?.message;
      setError(apiMessage || tt("management.website.privacy.saveError", "Privacy settings were not saved."));
    } finally {
      setSaving(false);
    }
  }

  async function openPreview(reset) {
    setError("");
    if (!companyId) return;
    if (!hasConfiguredNextJsThemeBaseUrl()) {
      setError(NEXTJS_THEME_PREVIEW_CONFIG_ERROR);
      return;
    }
    try {
      const response = await wb.createPreviewSession(companyId, {});
      const token = response?.data?.token || response?.token || "";
      if (!token) throw new Error("Preview session did not return a token.");
      const url = buildNextJsPreviewUrl({ token });
      window.open(reset ? `${url}#reset-privacy-preview` : url, "_blank", "noopener,noreferrer");
    } catch (caught) {
      setError(caught?.response?.data?.message || caught?.message || tt("management.website.privacy.previewError", "Preview could not be opened."));
    }
  }

  function confirmVersionChange() {
    const next = Math.max(1, Number(policyVersion) || 1) + 1;
    setPolicyVersion(String(next));
    setConfirmReconsent(false);
    setVersionNote(tt(
      "management.website.privacy.versionPending",
      "The policy version will change when you save this draft. Visitors are asked again after you publish.",
    ));
  }

  return (
    <Accordion id="privacy-cookies" defaultExpanded={defaultExpanded} disableGutters elevation={0} sx={sectionSx}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />} aria-controls="privacy-cookies-content" id="privacy-cookies-header">
        <Box sx={{ display: "flex", alignItems: "flex-start", width: "100%", gap: 1, pr: 1 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              {tt("management.website.privacy.title", "Privacy & Cookies")}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {tt("management.website.privacy.description", "Manage visitor privacy, cookies, website analytics and marketing integrations.")}
            </Typography>
          </Box>
          <Button
            size="small"
            startIcon={<HelpOutlineIcon />}
            aria-label={tt("management.website.privacy.helpButton", "Help")}
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              setHelpOpen(true);
            }}
          >
            {tt("management.website.privacy.helpButton", "Help")}
          </Button>
        </Box>
      </AccordionSummary>
      <AccordionDetails id="privacy-cookies-content" sx={{ px: { xs: 2, sm: 3 }, py: { xs: 2, sm: 2.5 } }}>
        <Stack spacing={3} divider={<Divider flexItem />}>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>
              {tt("management.website.privacy.protectionTitle", "Privacy protection")}
            </Typography>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }} data-privacy-status={presentation.primary}>
              {presentation.primary}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {tt("management.website.privacy.comparison", "Draft")}: {presentation.draftLabel}
              {" · "}
              {tt("management.website.privacy.published", "Published")}: {presentation.publishedLabel}
            </Typography>
            {presentation.rolloutNote ? (
              <Typography variant="body2" sx={{ mt: 1 }}>{presentation.rolloutNote}</Typography>
            ) : null}
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 2 }}>
              <Switch
                checked={protectExternal}
                color="primary"
                onChange={(event) => setProtectExternal(event.target.checked)}
                inputProps={{ "aria-label": tt("management.website.privacy.enable", "Enable privacy controls") }}
              />
              <Typography variant="body2">{tt("management.website.privacy.enable", "Enable privacy controls")}</Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1, maxWidth: 640 }}>
              {tt("management.website.privacy.benefit", "Visitors are asked before maps and videos from other services load. Booking, sign-in, and checkout stay available.")}
            </Typography>
            {protectExternal ? (
              <Typography variant="body2" sx={{ mt: 1 }}>
                {tt("management.website.privacy.externalIncluded", "External media protection is included automatically.")}
              </Typography>
            ) : null}
            {storedSplit ? (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {tt("management.website.privacy.splitState", "Saved settings do not block external media until privacy controls are turned on and saved.")}
              </Typography>
            ) : null}
          </Box>

          <PrivacyPresetSection
            consent={draftConsent}
            publishedConsent={publishedConsent}
            rolloutEnabled={rolloutEnabled}
            restricted={settings?.privacy_controls?.third_party_restricted === true}
            providerRollout={settings?.privacy_controls?.provider_rollout || { ga4: false, googleAds: false, meta: false }}
            onApply={async (payload) => {
              if (!companyId) return;
              const body = { ...payload };
              if (!body.website_analytics) delete body.website_analytics;
              setSaving(true);
              setError("");
              setMessage("");
              try {
                const response = await wb.saveSettings(companyId, body, { publish: false, draftOnly: true });
                if (onSaved) onSaved(response);
                setMessage(tt("management.website.privacy.saved", "Privacy settings saved as a draft. Publish the website before visitors see them."));
              } catch (caught) {
                setError(caught?.response?.data?.message || tt("management.website.privacy.saveError", "Privacy settings were not saved."));
              } finally {
                setSaving(false);
              }
            }}
            onPreview={() => openPreview(false)}
            saving={saving}
          />

          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>
              {tt("management.website.privacy.policiesTitle", "Privacy policies")}
            </Typography>
            <Stack spacing={2}>
              <PolicyLinkField
                label={tt("management.website.privacy.privacyUrl", "Privacy policy URL")}
                value={privacyUrl}
                onChange={setPrivacyUrl}
                pages={pageChoices}
                helper={tt("management.website.privacy.urlHelp", "Choose a published page when this website has an https address, or paste a public https URL.")}
              />
              <PolicyLinkField
                label={tt("management.website.privacy.cookieUrl", "Cookie policy URL")}
                value={cookieUrl}
                onChange={setCookieUrl}
                pages={pageChoices}
                helper={tt("management.website.privacy.cookieHelp", "Optional. Use a published page or a public https URL.")}
              />
            </Stack>
          </Box>

          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              {tt("management.website.privacy.overviewTitle", "Website privacy overview")}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 1.5 }}>
              {rows.some((row) => ["google_maps", "youtube", "vimeo"].includes(row.id) && row.status !== "Not detected")
                ? tt("management.website.privacy.overviewIntro", "Maps and videos stored on this website. Draft and published pages are listed separately.")
                : tt("management.website.privacy.overviewEmpty", "No Google Maps, YouTube, or Vimeo content is stored on this website.")}
            </Typography>
            <OverviewTable rows={rows} />
            <Typography variant="body2" sx={{ mt: 1.5 }} data-privacy-analytics-status>
              Website analytics: {settings?.website_analytics_controls?.status || "Not configured"}
            </Typography>
          </Box>

          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              {tt("management.website.privacy.appearanceTitle", "Banner appearance and preview")}
            </Typography>
            {bannerPreviewUrl ? (
              <Box sx={{ mt: 1.5, height: 340, overflow: "hidden", position: "relative", borderRadius: 2, border: "1px solid", borderColor: "divider" }}>
                <Box
                  component="iframe"
                  title={tt("management.website.privacy.previewFrame", "Privacy notice preview")}
                  src={bannerPreviewUrl}
                  sx={{ position: "absolute", right: 0, bottom: 0, width: "140%", height: 820, border: 0, pointerEvents: "none" }}
                />
              </Box>
            ) : null}
            <Stack spacing={0.5} sx={{ mt: 1.5 }}>
              <Typography variant="body2">{tt("management.website.privacy.appearanceFact", "Appearance: Matches website theme")}</Typography>
              <Typography variant="body2">{tt("management.website.privacy.positionFact", "Position: Automatic")}</Typography>
              <Typography variant="body2">{tt("management.website.privacy.memoryFact", "Remember choices: 180 days")}</Typography>
            </Stack>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1.5 }}>
              <Button variant="outlined" onClick={() => openPreview(false)} disabled={!companyId}>
                {tt("management.website.privacy.preview", "Preview website")}
              </Button>
              <Button variant="text" onClick={() => openPreview(true)} disabled={!companyId}>
                {tt("management.website.privacy.resetPreview", "Reset preview preferences")}
              </Button>
            </Stack>
          </Box>

          <Box>
            <Button
              variant="text"
              onClick={() => setAdvancedOpen((open) => !open)}
              aria-expanded={advancedOpen}
              aria-controls="privacy-advanced"
              sx={{ px: 0, fontWeight: 700 }}
            >
              {tt("management.website.privacy.advancedTitle", "Advanced settings")}
            </Button>
            {advancedOpen ? (
              <Box id="privacy-advanced" sx={{ mt: 1.5, maxWidth: 640 }}>
                <Typography variant="body2" color="text.secondary">
                  {tt("management.website.privacy.policyVersion", "Policy version")}
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 700, mt: 0.5 }} data-privacy-policy-version={policyVersion}>
                  {policyVersion}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  {tt("management.website.privacy.policyVersionHelp", "Visitors who already made a choice are asked again after you publish a new policy version. Other privacy edits keep this version.")}
                </Typography>
                {versionNote ? <Alert severity="info" sx={{ mt: 1.5 }}>{versionNote}</Alert> : null}
                {confirmReconsent ? (
                  <Alert severity="warning" sx={{ mt: 1.5 }}>
                    <Typography variant="body2">
                      {tt(
                        "management.website.privacy.versionExplain",
                        `This changes the policy version from ${policyVersion} to ${Math.max(1, Number(policyVersion) || 1) + 1}. Visitors will be asked again after you publish. The version does not change until you confirm.`,
                      )}
                    </Typography>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1.5 }}>
                      <Button variant="contained" color="warning" onClick={confirmVersionChange}>
                        {tt("management.website.privacy.confirmVersion", "Change policy version")}
                      </Button>
                      <Button variant="text" onClick={() => setConfirmReconsent(false)}>
                        {tt("management.website.privacy.keepVersion", "Keep current version")}
                      </Button>
                    </Stack>
                  </Alert>
                ) : (
                  <Button variant="outlined" sx={{ mt: 1.5 }} onClick={() => setConfirmReconsent(true)}>
                    {tt("management.website.privacy.requestAgain", "Request consent again")}
                  </Button>
                )}
              </Box>
            ) : null}
          </Box>
        </Stack>

        {message ? <Alert severity="success" sx={{ mt: 2 }}>{message}</Alert> : null}
        {error ? <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert> : null}
        <Box sx={{ mt: 2.5 }}>
          <Button variant="contained" onClick={savePrivacy} disabled={saving || !companyId}>
            {saving ? tt("management.website.privacy.saving", "Saving…") : tt("management.website.privacy.save", "Save draft")}
          </Button>
        </Box>
        <PrivacyCookiesHelpDrawer open={helpOpen} onClose={() => setHelpOpen(false)} />
      </AccordionDetails>
    </Accordion>
  );
}

function PolicyLinkField({ label, value, onChange, pages, helper }) {
  const selected = pages.some((page) => page.url === value) ? value : "";
  return (
    <Stack spacing={1.25}>
      {pages.length > 0 ? (
        <TextField
          select
          fullWidth
          label={`Published page for ${label}`}
          value={selected}
          onChange={(event) => onChange(event.target.value)}
          InputLabelProps={{ shrink: true }}
          SelectProps={{ displayEmpty: true }}
          sx={urlFieldSx}
        >
          <MenuItem value="">Enter an https URL</MenuItem>
          {pages.map((page) => (
            <MenuItem key={page.url} value={page.url}>{page.label}</MenuItem>
          ))}
        </TextField>
      ) : null}
      <TextField
        fullWidth
        label={label}
        value={value}
        placeholder="https://"
        onChange={(event) => onChange(event.target.value)}
        helperText={helper}
        InputLabelProps={{ shrink: true }}
        sx={urlFieldSx}
      />
    </Stack>
  );
}

function OverviewTable({ rows }) {
  return (
    <Box sx={{ overflowX: "hidden" }} data-privacy-overview>
      <Box sx={{ display: { xs: "none", sm: "grid" }, gridTemplateColumns: "minmax(0,1.2fr) minmax(0,1fr) minmax(0,0.9fr)", gap: 1, pb: 0.5 }}>
        <Typography variant="caption" color="text.secondary">Service</Typography>
        <Typography variant="caption" color="text.secondary">Pages</Typography>
        <Typography variant="caption" color="text.secondary">Status</Typography>
      </Box>
      {rows.map((row) => {
        const Icon = SERVICE_ICONS[row.id] || ShieldOutlinedIcon;
        const status = privacyOverviewStatusLabel(row);
        return (
          <Box
            key={row.id}
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "minmax(0,1.2fr) minmax(0,1fr) minmax(0,0.9fr)" },
              gap: { xs: 0.25, sm: 1 },
              alignItems: "start",
              py: 1.25,
              borderTop: "1px solid",
              borderColor: "divider",
            }}
          >
            <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
              <Icon fontSize="small" color="action" aria-hidden />
              <Typography variant="body2" sx={{ fontWeight: 600 }}>{row.service}</Typography>
            </Stack>
            <PageList row={row} />
            <Typography variant="body2" color={statusColor(status)}>{status}</Typography>
          </Box>
        );
      })}
    </Box>
  );
}

function PageList({ row }) {
  const [open, setOpen] = useState(false);
  const published = Array.isArray(row.published_pages) ? row.published_pages : [];
  const draft = Array.isArray(row.draft_pages) ? row.draft_pages : [];
  const total = published.length + draft.length;
  if (total === 0) {
    let label = "—";
    if (row.in_settings) label = "Website settings";
    else if (row.id === "external_media_protection" || String(row.id).endsWith("policy")) label = "Website";
    return <Typography variant="body2" color="text.secondary">{label}</Typography>;
  }
  if (total === 1) {
    const only = published[0] || draft[0];
    const prefix = published.length === 0 ? "Draft: " : "";
    return <Typography variant="body2">{prefix}{only.title || only.path}</Typography>;
  }
  return (
    <Box>
      <Button size="small" sx={{ px: 0, minWidth: 0 }} onClick={() => setOpen((current) => !current)} aria-expanded={open}>
        {open ? "Hide pages" : `${total} pages`}
      </Button>
      {open ? (
        <Stack spacing={0.25} sx={{ mt: 0.5 }}>
          {published.map((page) => (
            <Typography key={`p-${page.path}-${page.title}`} variant="body2">Published: {page.title || page.path}</Typography>
          ))}
          {draft.map((page) => (
            <Typography key={`d-${page.path}-${page.title}`} variant="body2">Draft: {page.title || page.path}</Typography>
          ))}
        </Stack>
      ) : null}
    </Box>
  );
}

function statusColor(status) {
  if (status === "Active") return "success.main";
  if (status === "Pending activation" || status === "Unpublished changes" || status === "Draft saved") return "warning.main";
  return "text.secondary";
}
