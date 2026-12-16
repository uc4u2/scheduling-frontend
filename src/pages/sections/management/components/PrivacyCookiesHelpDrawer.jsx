import {
  Box,
  Button,
  Divider,
  Drawer,
  Link,
  Stack,
  Typography,
  useMediaQuery,
} from "@mui/material";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import { useTranslation } from "react-i18next";
import { PRIVACY_HELP_SECTIONS } from "./privacyCookiesCopy";

export default function PrivacyCookiesHelpDrawer({ open, onClose }) {
  const { t } = useTranslation();
  const isSmall = useMediaQuery("(max-width:900px)");
  const tt = (key, defaultValue) => t(key, { defaultValue });
  const sections = PRIVACY_HELP_SECTIONS.map((section, index) => ({
    title: tt(`management.website.privacy.help.${index}.title`, section.title),
    body: section.body.map((line, lineIndex) => tt(`management.website.privacy.help.${index}.body.${lineIndex}`, line)),
    steps: section.steps || [],
    links: section.links || [],
  }));

  return (
    <Drawer
      anchor={isSmall ? "bottom" : "right"}
      open={open}
      onClose={onClose}
      ModalProps={{ sx: { zIndex: (theme) => theme.zIndex.modal + 1 } }}
      PaperProps={{ sx: { bgcolor: "background.paper" } }}
    >
      <Box sx={{ width: isSmall ? "100%" : 460, maxHeight: "100vh", overflowY: "auto", p: { xs: 2.5, sm: 3.5 }, pb: 4, bgcolor: "background.paper" }} role="dialog" aria-labelledby="privacy-cookies-help-title">
        <Stack direction="row" spacing={1} alignItems="center">
          <HelpOutlineIcon color="action" />
          <Typography id="privacy-cookies-help-title" variant="h6" sx={{ fontWeight: 700 }}>
            {tt("management.website.privacy.helpTitle", "Privacy & Cookies help")}
          </Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
          {tt("management.website.privacy.helpIntro", "How visitor choices work, and what these settings do not decide.")}
        </Typography>
        <Divider sx={{ my: 2.5 }} />
        <Stack spacing={3}>
          {sections.map((section) => (
            <Box key={section.title}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
                {section.title}
              </Typography>
              {section.steps.length ? (
                <Stack component="ol" spacing={0.5} sx={{ pl: 2.5, mb: 1 }}>
                  {section.steps.map((step) => (
                    <Typography key={step} component="li" variant="body2">{step}</Typography>
                  ))}
                </Stack>
              ) : null}
              <Stack spacing={1}>
                {section.body.map((line) => (
                  <Typography key={line} variant="body2" color="text.secondary">
                    {line}
                  </Typography>
                ))}
                {section.links.map((link) => (
                  <Link key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">{link.label}</Link>
                ))}
              </Stack>
            </Box>
          ))}
          <Link href="mailto:support@schedulaa.com">support@schedulaa.com</Link>
        </Stack>
        <Button sx={{ mt: 3 }} variant="outlined" onClick={onClose}>
          {tt("management.website.privacy.helpClose", "Close")}
        </Button>
      </Box>
    </Drawer>
  );
}
