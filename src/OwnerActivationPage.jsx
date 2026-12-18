import React, { useEffect, useMemo, useState } from "react";
import { Alert, Box, Button, Checkbox, CircularProgress, FormControlLabel, Link as MuiLink, Stack, Typography } from "@mui/material";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import PasswordField from "./PasswordField";
import AuthCardShell, { authButtonSx, authInputSx } from "./components/auth/AuthCardShell";
import api from "./utils/api";

const OwnerActivationPage = () => {
  const navigate = useNavigate();
  // The invitation secret is intentionally in the fragment. Browsers do not
  // send fragments to the server, avoiding access-log and link-scanner leaks.
  const token = useMemo(() => {
    if (typeof window === "undefined") return "";
    return (new URLSearchParams(window.location.hash.replace(/^#/, "")).get("token") || "").trim();
  }, []);
  const [activation, setActivation] = useState(null);
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    if (!token) {
      setError("This activation link is invalid or has expired.");
      setLoading(false);
      return () => { active = false; };
    }
    api.post("/owner-activation/status", { token }, { noAuth: true, noCompanyHeader: true })
      .then((response) => {
        if (active) setActivation(response.data || null);
      })
      .catch((requestError) => {
        if (active) setError(requestError?.response?.data?.message || "This activation link is invalid or has expired.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  const documentUrl = (key) => activation?.agreement?.documents?.find((document) => document.key === key)?.url;

  const submit = async (event) => {
    event.preventDefault();
    if (password !== passwordConfirm) {
      setError("Passwords do not match.");
      return;
    }
    if (!acceptedTerms) {
      setError("You must accept the current agreement to activate your account.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await api.post("/owner-activation/complete", {
        token,
        password,
        password_confirm: passwordConfirm,
        agreed_to_terms: true,
        terms_version: activation?.agreement?.version,
        marketing_consent: marketingConsent,
      }, { noAuth: true, noCompanyHeader: true });
      setSuccess("Your account is active. You can now sign in.");
      window.setTimeout(() => navigate("/login", { replace: true }), 1200);
    } catch (requestError) {
      setError(requestError?.response?.data?.message || "We could not activate this account. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardShell
      eyebrow="Business account activation"
      title="Activate your account"
      subtitle={activation?.business_name ? `Set a password for ${activation.business_name}.` : "Set a password to activate your business account."}
      heroTitle="Your Schedulaa workspace is ready."
      heroSubtitle="Choose a secure password and review the current agreement to finish activation."
    >
      {loading ? (
        <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="center"><CircularProgress size={22} /><Typography>Checking your invitation…</Typography></Stack>
      ) : (
        <Box component="form" onSubmit={submit} noValidate>
          <Stack spacing={2.25}>
            {error ? <Alert severity="error">{error}</Alert> : null}
            {success ? <Alert severity="success">{success}</Alert> : null}
            {activation ? (
              <>
                <Typography variant="body2" color="text.secondary">Welcome{activation.first_name ? `, ${activation.first_name}` : ""}. Your account will be the primary owner of this business.</Typography>
                <PasswordField label="Choose a password" value={password} onChange={(event) => setPassword(event.target.value)} sx={authInputSx} autoComplete="new-password" required />
                <PasswordField label="Confirm password" value={passwordConfirm} onChange={(event) => setPasswordConfirm(event.target.value)} sx={authInputSx} autoComplete="new-password" required />
                <FormControlLabel
                  sx={{ alignItems: "flex-start", m: 0 }}
                  control={<Checkbox checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} required />}
                  label={<Typography variant="body2" color="text.secondary">I confirm that I am authorized to create and manage this business account. I agree to the <MuiLink href={documentUrl("user_agreement")} target="_blank" rel="noopener noreferrer">User Agreement</MuiLink> and <MuiLink href={documentUrl("terms")} target="_blank" rel="noopener noreferrer">Terms of Service</MuiLink>, including the <MuiLink href={documentUrl("data_processing")} target="_blank" rel="noopener noreferrer">Data Processing Addendum</MuiLink> where applicable, and acknowledge the <MuiLink href={documentUrl("privacy")} target="_blank" rel="noopener noreferrer">Privacy Policy</MuiLink>.</Typography>}
                />
                <FormControlLabel
                  sx={{ alignItems: "flex-start", m: 0 }}
                  control={<Checkbox checked={marketingConsent} onChange={(event) => setMarketingConsent(event.target.checked)} />}
                  label={<Typography variant="body2" color="text.secondary">I&apos;d like to receive occasional product updates, helpful tips, and special offers from Schedulaa. I can unsubscribe at any time.</Typography>}
                />
                <Button type="submit" variant="contained" fullWidth disabled={submitting || !acceptedTerms} sx={authButtonSx}>{submitting ? "Activating…" : "Activate my account"}</Button>
              </>
            ) : null}
            <MuiLink component={RouterLink} to="/login" align="center">Back to sign in</MuiLink>
          </Stack>
        </Box>
      )}
    </AuthCardShell>
  );
};

export default OwnerActivationPage;
