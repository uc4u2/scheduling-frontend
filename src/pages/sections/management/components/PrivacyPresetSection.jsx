import { useState } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
  Link,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import BalanceOutlinedIcon from "@mui/icons-material/BalanceOutlined";
import BarChartOutlinedIcon from "@mui/icons-material/BarChartOutlined";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import ShareOutlinedIcon from "@mui/icons-material/ShareOutlined";
import TuneOutlinedIcon from "@mui/icons-material/TuneOutlined";
import { useTranslation } from "react-i18next";
import {
  MARKETING_PROVIDER_CARDS,
  PRIVACY_PRESET_CARDS,
  marketingProviderStatus,
  marketingReceiptLabel,
  presetChangeSummary,
  privacyPresetDraft,
  validAdsConversionId,
  validAdsConversionLabel,
  validGa4MeasurementId,
  validMetaPixelId,
} from "./privacyCookiesCopy";

const PRESET_ICONS = {
  maximum_privacy: LockOutlinedIcon,
  balanced: BalanceOutlinedIcon,
  marketing_enabled: CampaignOutlinedIcon,
  custom: TuneOutlinedIcon,
};

const PROVIDER_ICONS = {
  ga4: BarChartOutlinedIcon,
  google_ads: CampaignOutlinedIcon,
  meta: ShareOutlinedIcon,
};

const PROVIDER_HELP = {
  ga4: {
    does: "Google Analytics counts page views on this website after a visitor allows third-party analytics.",
    where: "In Google Analytics, open Admin, then Data streams, then your web stream. Copy the measurement ID. It looks like G-ABC1234.",
    href: "https://support.google.com/analytics/answer/9304153",
    label: "Where to find a measurement ID",
  },
  google_ads: {
    does: "Google Ads can count a confirmed booking and one eligible payment. A Book click is not a conversion. Schedulaa does not buy ads.",
    where: "In Google Ads, open Goals, then Conversions, then the conversion action. Copy the conversion ID (AW-123456) and the conversion label.",
    href: "https://support.google.com/google-ads/answer/7548399",
    label: "Where to find a conversion ID",
  },
  meta: {
    does: "One Meta pixel can count a page view, a scheduled visit, and one purchase for Facebook and Instagram. A deposit and the remaining balance are one purchase.",
    where: "In Meta Events Manager, open Data sources and copy the pixel ID. It is a number. Do not paste a script.",
    href: "https://developers.facebook.com/docs/meta-pixel/get-started",
    label: "Where to find a pixel ID",
  },
};

function Tip({ label, text }) {
  return (
    <Tooltip title={text} enterTouchDelay={0} leaveTouchDelay={5000}>
      <Box component="button" type="button" aria-label={label} sx={{ border: 0, bgcolor: "transparent", p: 0, lineHeight: 0, color: "text.secondary", cursor: "help" }}>
        <InfoOutlinedIcon sx={{ fontSize: 16 }} />
      </Box>
    </Tooltip>
  );
}

function privacySectionStatus({ consent, publishedConsent, restricted, rolloutEnabled }) {
  if (restricted) return "Restricted";
  if (!consent || !Object.prototype.hasOwnProperty.call(consent, "preset")) return "Not configured";
  const published = Boolean(publishedConsent && publishedConsent.enabled);
  if (published && rolloutEnabled) return "Active";
  if (published) return "Published";
  return "Draft";
}

export default function PrivacyPresetSection({
  consent,
  publishedConsent = null,
  rolloutEnabled = false,
  providerRollout = { ga4: false, googleAds: false, meta: false },
  restricted = false,
  onApply,
  onPreview,
  saving = false,
}) {
  const { t } = useTranslation();
  const tt = (key, fallback) => t(key, { defaultValue: fallback });
  const [pendingPreset, setPendingPreset] = useState("");
  const [activeProvider, setActiveProvider] = useState("");
  const [ga4Id, setGa4Id] = useState(consent?.ga4_measurement_id || "");
  const [adsId, setAdsId] = useState(consent?.ads_conversion_id || "");
  const [adsLabel, setAdsLabel] = useState(consent?.ads_conversion_label || "");
  const [pixelId, setPixelId] = useState(consent?.meta_pixel_id || "");
  const [ga4On, setGa4On] = useState(Boolean(consent?.ga4_enabled));
  const [adsOn, setAdsOn] = useState(Boolean(consent?.ads_enabled));
  const [metaOn, setMetaOn] = useState(Boolean(consent?.meta_enabled));
  const summary = presetChangeSummary(pendingPreset);
  const selectedPreset = Object.prototype.hasOwnProperty.call(consent || {}, "preset") ? consent.preset : "";
  const sectionStatus = privacySectionStatus({ consent, publishedConsent, restricted, rolloutEnabled });

  function applyPreset() {
    if (!pendingPreset || (restricted && pendingPreset === "marketing_enabled")) return;
    const draft = privacyPresetDraft(pendingPreset, consent || {});
    onApply?.({ privacy_consent: draft, website_analytics: pendingPreset === "maximum_privacy" ? { schema_version: 1, enabled: false } : undefined });
    setPendingPreset("");
  }

  function saveProvider(provider) {
    const draft = privacyPresetDraft("custom", {
      ...(consent || {}),
      preset: "custom",
      ga4_measurement_id: ga4Id.trim(),
      ga4_enabled: provider === "ga4" ? ga4On : Boolean(consent?.ga4_enabled),
      ads_conversion_id: adsId.trim(),
      ads_conversion_label: adsLabel.trim(),
      ads_enabled: provider === "google_ads" ? adsOn : Boolean(consent?.ads_enabled),
      meta_pixel_id: pixelId.trim(),
      meta_enabled: provider === "meta" ? metaOn : Boolean(consent?.meta_enabled),
    });
    onApply?.({ privacy_consent: draft });
  }

  const providerState = {
    ga4: { id: ga4Id.trim() || consent?.ga4_measurement_id || "", valid: validGa4MeasurementId(ga4Id || consent?.ga4_measurement_id), enabled: ga4On, publishedId: publishedConsent?.ga4_measurement_id || "", publishedEnabled: Boolean(publishedConsent?.ga4_enabled), providerRollout: providerRollout.ga4 === true },
    google_ads: { id: (adsId.trim() && adsLabel.trim()) ? adsId.trim() : (consent?.ads_conversion_id || ""), valid: validAdsConversionId(adsId || consent?.ads_conversion_id) && validAdsConversionLabel(adsLabel || consent?.ads_conversion_label), enabled: adsOn, publishedId: publishedConsent?.ads_conversion_id || "", publishedEnabled: Boolean(publishedConsent?.ads_enabled), providerRollout: providerRollout.googleAds === true },
    meta: { id: pixelId.trim() || consent?.meta_pixel_id || "", valid: validMetaPixelId(pixelId || consent?.meta_pixel_id), enabled: metaOn, publishedId: publishedConsent?.meta_pixel_id || "", publishedEnabled: Boolean(publishedConsent?.meta_enabled), providerRollout: providerRollout.meta === true },
  };

  return (
    <Box id="privacy-presets">
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
          {tt("management.website.privacy.presetsTitle", "Privacy presets")}
        </Typography>
        <Tip label={tt("management.website.privacy.presetsTipLabel", "About privacy presets")} text={tt("management.website.privacy.presetsTip", "A preset changes the draft only. It does not publish the website or start a tracker.")} />
        <Chip size="small" label={tt(`management.website.privacy.status.${sectionStatus}`, sectionStatus)} data-privacy-section-status={sectionStatus} />
      </Stack>
      {restricted ? (
        <Typography variant="body2" sx={{ mb: 1.5 }} data-privacy-restricted="true">
          {tt("management.website.privacy.restricted", "Third-party marketing is unavailable for this business. Medspa, healthcare, psychotherapy, dental, and physiotherapy stay restricted. Ordinary beauty and known home services do not. Maximum Privacy remains available, and booking still works. This is a Schedulaa safeguard, not a provider's own policy.")}
        </Typography>
      ) : null}
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
        {PRIVACY_PRESET_CARDS.map((card) => {
          const Icon = PRESET_ICONS[card.id];
          const selected = selectedPreset === card.id;
          return (
            <Card
              key={card.id}
              variant="outlined"
              data-privacy-preset={card.id}
              data-privacy-selected={selected ? "true" : "false"}
              sx={{ borderWidth: selected ? 2 : 1, borderColor: selected ? "primary.main" : "divider" }}
            >
              <CardContent>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Icon fontSize="small" />
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, flex: 1 }}>{tt(`management.website.privacy.preset.${card.id}.title`, card.title)}</Typography>
                  {selected ? <CheckCircleOutlineIcon color="primary" fontSize="small" data-privacy-check={card.id} /> : null}
                  <Tip label={tt(`management.website.privacy.preset.${card.id}.tipLabel`, card.title)} text={tt(`management.website.privacy.preset.${card.id}.tooltip`, card.tooltip)} />
                </Stack>
                <Typography variant="body2" sx={{ mt: 1 }}>{tt(`management.website.privacy.preset.${card.id}.body`, card.body)}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>{tt(`management.website.privacy.preset.${card.id}.recommended`, card.recommended)}</Typography>
                <Button
                  sx={{ mt: 1.5 }}
                  variant={selected ? "contained" : "outlined"}
                  disabled={saving || (restricted && card.id === "marketing_enabled")}
                  onClick={() => setPendingPreset(card.id)}
                >
                  {tt("management.website.privacy.reviewPreset", "Review")}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </Box>

      <Typography variant="subtitle1" sx={{ fontWeight: 700, mt: 3, mb: 1.5 }} id="marketing-integrations">
        {tt("management.website.privacy.marketingTitle", "Marketing integrations")}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        {tt("management.website.privacy.marketingIntro", "Schedulaa does not buy ads. A valid ID is checked here. Google or Meta still has to show the event in their own account.")}
      </Typography>
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr 1fr" } }}>
        {MARKETING_PROVIDER_CARDS.map((card) => {
          const Icon = PROVIDER_ICONS[card.id];
          const state = providerState[card.id];
          const status = marketingProviderStatus({
            restricted,
            draftId: state.id,
            draftEnabled: state.enabled && state.valid,
            publishedEnabled: state.publishedEnabled,
            providerRollout: state.providerRollout,
            privacyRollout: rolloutEnabled,
            invalid: Boolean(state.id) && !state.valid,
          });
          const receipt = marketingReceiptLabel(status);
          const help = PROVIDER_HELP[card.id];
          return (
            <Card key={card.id} variant="outlined" data-marketing-provider={card.id} data-marketing-status={status}>
              <CardContent>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Icon fontSize="small" />
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{tt(`management.website.privacy.provider.${card.id}.title`, card.title)}</Typography>
                </Stack>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{tt(`management.website.privacy.provider.${card.id}.body`, card.body)}</Typography>
                <Typography variant="body2" sx={{ mt: 1 }} data-marketing-status-label={card.id}>{status}</Typography>
                {receipt ? <Typography variant="caption" color="text.secondary">{receipt}</Typography> : null}
                <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
                  <Button size="small" variant="outlined" disabled={restricted} onClick={() => setActiveProvider(card.id)}>
                    {status === "Not configured" ? tt("management.website.privacy.setup", "Set up") : tt("management.website.privacy.manage", "Manage")}
                  </Button>
                  <Button size="small" component={Link} href={help.href} target="_blank" rel="noreferrer">
                    {tt("management.website.privacy.learnMore", "Learn more")}
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          );
        })}
      </Box>

      <Drawer
        anchor="right"
        open={Boolean(activeProvider)}
        onClose={() => setActiveProvider("")}
        ModalProps={{ sx: { zIndex: (theme) => theme.zIndex.modal + 1 } }}
        PaperProps={{ sx: { width: { xs: "100%", sm: 420 }, p: 2 } }}
      >
        {activeProvider ? (
          <Stack spacing={2} data-marketing-wizard={activeProvider}>
            <Typography variant="h6">{MARKETING_PROVIDER_CARDS.find((card) => card.id === activeProvider)?.title}</Typography>
            <Typography variant="body2"><strong>1.</strong> {PROVIDER_HELP[activeProvider].does}</Typography>
            <Typography variant="body2"><strong>2.</strong> {PROVIDER_HELP[activeProvider].where}</Typography>
            <Link href={PROVIDER_HELP[activeProvider].href} target="_blank" rel="noreferrer">{PROVIDER_HELP[activeProvider].label}</Link>
            <Typography variant="body2"><strong>3.</strong> {tt("management.website.privacy.wizard.enter", "Enter the ID. Schedulaa checks the shape only. Do not paste a password or a script.")}</Typography>
            {activeProvider === "ga4" ? (
              <TextField label="Measurement ID" value={ga4Id} onChange={(event) => setGa4Id(event.target.value.toUpperCase())} error={Boolean(ga4Id) && !validGa4MeasurementId(ga4Id)} helperText={ga4Id && !validGa4MeasurementId(ga4Id) ? "Use an ID such as G-ABC1234." : "Format check only. This is not provider verification."} inputProps={{ "aria-label": "GA4 measurement ID" }} />
            ) : null}
            {activeProvider === "google_ads" ? (
              <>
                <TextField label="Conversion ID" value={adsId} onChange={(event) => setAdsId(event.target.value.toUpperCase())} error={Boolean(adsId) && !validAdsConversionId(adsId)} helperText="Example: AW-123456789." inputProps={{ "aria-label": "Google Ads conversion ID" }} />
                <TextField label="Conversion label" value={adsLabel} onChange={(event) => setAdsLabel(event.target.value)} error={Boolean(adsLabel) && !validAdsConversionLabel(adsLabel)} inputProps={{ "aria-label": "Google Ads conversion label" }} />
              </>
            ) : null}
            {activeProvider === "meta" ? (
              <TextField label="Pixel ID" value={pixelId} onChange={(event) => setPixelId(event.target.value.replace(/\D/g, ""))} error={Boolean(pixelId) && !validMetaPixelId(pixelId)} helperText="Digits only. Advanced matching is not used." inputProps={{ "aria-label": "Meta pixel ID" }} />
            ) : null}
            <Typography variant="body2"><strong>4.</strong> {tt("management.website.privacy.wizard.review", "A visitor must allow the matching category. An older choice does not cover this. A restricted business cannot turn this on.")}</Typography>
            {activeProvider === "ga4" ? (
              <Stack direction="row" spacing={1} alignItems="center">
                <Switch checked={ga4On} onChange={(event) => setGa4On(event.target.checked)} disabled={restricted || !validGa4MeasurementId(ga4Id)} inputProps={{ "aria-label": "Enable GA4 in the draft" }} />
                <Typography variant="body2">Enable in the draft</Typography>
              </Stack>
            ) : null}
            {activeProvider === "google_ads" ? (
              <Stack direction="row" spacing={1} alignItems="center">
                <Switch checked={adsOn} onChange={(event) => setAdsOn(event.target.checked)} disabled={restricted || !validAdsConversionId(adsId) || !validAdsConversionLabel(adsLabel)} inputProps={{ "aria-label": "Enable Google Ads in the draft" }} />
                <Typography variant="body2">Enable in the draft</Typography>
              </Stack>
            ) : null}
            {activeProvider === "meta" ? (
              <Stack direction="row" spacing={1} alignItems="center">
                <Switch checked={metaOn} onChange={(event) => setMetaOn(event.target.checked)} disabled={restricted || !validMetaPixelId(pixelId)} inputProps={{ "aria-label": "Enable Meta in the draft" }} />
                <Typography variant="body2">Enable in the draft</Typography>
              </Stack>
            ) : null}
            <Typography variant="body2"><strong>5.</strong> {tt("management.website.privacy.wizard.save", "Save draft keeps this unpublished. Publish the website later. Tracking still waits for the platform switch and the visitor.")}</Typography>
            <Typography variant="caption" color="text.secondary">{tt("management.website.privacy.wizard.checked", "Checked here: ID shape and draft save. Still needed from the provider: an event in that account. This screen does not say verified.")}</Typography>
            <Button variant="contained" disabled={saving || restricted} onClick={() => saveProvider(activeProvider)}>{tt("management.website.privacy.saveDraft", "Save draft")}</Button>
          </Stack>
        ) : null}
      </Drawer>

      <Dialog
        open={Boolean(pendingPreset)}
        onClose={() => setPendingPreset("")}
        aria-labelledby="privacy-preset-summary-title"
        sx={{ zIndex: (theme) => theme.zIndex.modal + 1 }}
      >
        <DialogTitle id="privacy-preset-summary-title">{tt("management.website.privacy.reviewTitle", "Review this draft change")}</DialogTitle>
        <DialogContent>
          <Stack spacing={1.25} sx={{ pt: 0.5 }}>
            {summary.map((line) => <Typography key={line} variant="body2">{line}</Typography>)}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, flexWrap: "wrap", gap: 1 }}>
          <Button onClick={() => setPendingPreset("")}>{tt("management.website.privacy.cancel", "Cancel")}</Button>
          <Button onClick={onPreview}>{tt("management.website.privacy.preview", "Preview")}</Button>
          <Button variant="contained" onClick={applyPreset} disabled={saving}>{tt("management.website.privacy.applyDraft", "Apply to draft")}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
